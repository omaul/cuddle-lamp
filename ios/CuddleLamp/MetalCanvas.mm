#import "MetalCanvas.h"

#import <Metal/Metal.h>
#import <QuartzCore/QuartzCore.h>

#include <algorithm>
#include <array>
#include <vector>

// Столько кадров может одновременно готовиться и показываться.
static constexpr NSUInteger framesInFlight = 3;
static constexpr int noiseSide = 256;
static NSNotificationName const shadersReady = @"LampShadersReady";

/// Общие для всех холстов устройство, шейдеры и текстура шума.
@interface MetalShaders : NSObject
@property (class, readonly) MetalShaders *shared;
@property (readonly) id<MTLDevice> device;
@property (readonly) id<MTLCommandQueue> commands;
@property (readonly) id<MTLTexture> noise;
/// nil, пока шейдер собирается в фоне. Готовность объявляет shadersReady.
- (id<MTLRenderPipelineState>)pipelineForShader:(NSString *)shader variant:(int)variant;
- (id<MTLTexture>)makeFieldWithColumns:(NSUInteger)columns rows:(NSUInteger)rows;
@end

@implementation MetalShaders {
    dispatch_queue_t _compiler;
    id<MTLLibrary> _library;
    // Только с главного потока. NSNull — шейдер уже собирается.
    NSMutableDictionary<NSString *, id> *_pipelines;
}

+ (MetalShaders *)shared {
    static MetalShaders *shared;
    static dispatch_once_t once;
    dispatch_once(&once, ^{ shared = [MetalShaders new]; });
    return shared;
}

- (instancetype)init {
    if ((self = [super init])) {
        _device = MTLCreateSystemDefaultDevice();
        _commands = [_device newCommandQueue];
        _pipelines = [NSMutableDictionary dictionary];
        _compiler = dispatch_queue_create("lamp.shaders",
            dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL, QOS_CLASS_USER_INITIATED, 0));
        _noise = [self makeFieldWithColumns:noiseSide rows:noiseSide];
        // Случайные числа те же, что в MaterialField.cpp, поэтому узор на Apple и Android одинаковый.
        std::vector<_Float16> values(noiseSide * noiseSide);
        uint32_t seed = 7949;
        for (auto &value : values) {
            seed = seed * 1664525u + 1013904223u;
            value = (seed >> 8) / 8388608.f - 1;
        }
        [_noise replaceRegion:MTLRegionMake2D(0, 0, noiseSide, noiseSide) mipmapLevel:0
                    withBytes:values.data() bytesPerRow:noiseSide * sizeof(_Float16)];
    }
    return self;
}

- (id<MTLTexture>)makeFieldWithColumns:(NSUInteger)columns rows:(NSUInteger)rows {
    auto *descriptor = [MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatR16Float
                                                                          width:columns height:rows mipmapped:NO];
    return [_device newTextureWithDescriptor:descriptor];
}

/// Вызывается только в очереди _compiler.
- (id<MTLLibrary>)library {
    if (_library) return _library;
    NSMutableString *source = [NSMutableString stringWithString:@"#include <metal_stdlib>\n"];
    for (NSString *name in @[@"MaterialFrame.h", @"MaterialShading.h", @"Materials.metal"]) {
        NSURL *url = [NSBundle.mainBundle URLForResource:name withExtension:nil];
        NSString *part = url ? [NSString stringWithContentsOfURL:url encoding:NSUTF8StringEncoding error:nil] : nil;
        NSAssert(part, @"В приложении нет %@", name);
        [source appendFormat:@"#line 1 \"%@\"\n%@\n", name, part ?: @""];
    }
    MTLCompileOptions *options = [MTLCompileOptions new];
    options.languageVersion = MTLLanguageVersion3_0;
    NSError *error;
    _library = [_device newLibraryWithSource:source options:options error:&error];
    NSAssert(_library, @"%@", error);
    return _library;
}

- (id<MTLRenderPipelineState>)pipelineForShader:(NSString *)shader variant:(int)variant {
    NSString *key = [NSString stringWithFormat:@"%@-%d", shader, variant];
    id known = _pipelines[key];
    if (known) return known == NSNull.null ? nil : known;
    _pipelines[key] = NSNull.null;
    dispatch_async(_compiler, ^{
        id<MTLLibrary> library = [self library];
        NSError *error;
        MTLFunctionConstantValues *constants = [MTLFunctionConstantValues new];
        [constants setConstantValue:&variant type:MTLDataTypeInt atIndex:0];
        MTLRenderPipelineDescriptor *descriptor = [MTLRenderPipelineDescriptor new];
        descriptor.vertexFunction = [library newFunctionWithName:@"canvasVertex"];
        descriptor.fragmentFunction = [library newFunctionWithName:shader constantValues:constants error:&error];
        descriptor.colorAttachments[0].pixelFormat = MTLPixelFormatBGRA8Unorm;
        id<MTLRenderPipelineState> pipeline = descriptor.fragmentFunction
            ? [self.device newRenderPipelineStateWithDescriptor:descriptor error:&error] : nil;
        NSAssert(pipeline, @"%@", error);
        if (!pipeline) return;
        dispatch_async(dispatch_get_main_queue(), ^{
            self->_pipelines[key] = pipeline;
            [NSNotificationCenter.defaultCenter postNotificationName:shadersReady object:nil];
        });
    });
    return nil;
}

@end

@implementation MetalCanvas {
    std::array<id<MTLTexture>, framesInFlight> _fields;
    id<MTLTexture> _emptyField;
    NSUInteger _frame;
    std::vector<_Float16> _values;
    BOOL _missedFrame;
}

+ (Class)layerClass {
    return CAMetalLayer.class;
}

- (instancetype)initWithFrame:(CGRect)frame {
    if ((self = [super initWithFrame:frame])) {
        self.opaque = YES;
        self.contentMode = UIViewContentModeRedraw;
        CAMetalLayer *layer = (CAMetalLayer *)self.layer;
        layer.device = MetalShaders.shared.device;
        layer.pixelFormat = MTLPixelFormatBGRA8Unorm;
        layer.maximumDrawableCount = framesInFlight;
        CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
        layer.colorspace = space;
        CGColorSpaceRelease(space);
        NSNotificationCenter *center = NSNotificationCenter.defaultCenter;
        [center addObserver:self selector:@selector(drawMissedFrame) name:shadersReady object:nil];
        [center addObserver:self selector:@selector(drawMissedFrame)
                       name:UIApplicationWillEnterForegroundNotification object:nil];
    }
    return self;
}

- (void)didMoveToWindow {
    [super didMoveToWindow];
    if (self.window) [self setNeedsDisplay];
}

- (void)drawMissedFrame {
    if (_missedFrame) [self setNeedsDisplay];
}

- (void)setNeedsDisplay {
    [self.layer setNeedsDisplay];
}

- (void)displayLayer:(CALayer *)layer {
    const CGSize size = self.bounds.size;
    if (!self.window || size.width <= 0 || size.height <= 0) return;
    [self drawFrame];
}

- (void)drawFrame {}

- (void)drawShader:(NSString *)shader
           variant:(int)variant
              size:(CGSize)size
             frame:(const void *)frame
            length:(NSUInteger)length
             field:(const float *)field
           columns:(int)columns
              rows:(int)rows {
    MetalShaders *shaders = MetalShaders.shared;
    // В фоне система не даёт приложению видеочип.
    const BOOL isBackground = UIApplication.sharedApplication.applicationState == UIApplicationStateBackground;
    id<MTLRenderPipelineState> pipeline = [shaders pipelineForShader:shader variant:variant];
    _missedFrame = isBackground || !pipeline;
    if (_missedFrame) return;

    CAMetalLayer *layer = (CAMetalLayer *)self.layer;
    size = CGSizeMake(MAX(1, round(size.width)), MAX(1, round(size.height)));
    if (!CGSizeEqualToSize(layer.drawableSize, size)) layer.drawableSize = size;
    id<CAMetalDrawable> drawable = [layer nextDrawable];
    if (!drawable) {
        _missedFrame = YES;
        return;
    }

    MTLRenderPassDescriptor *pass = [MTLRenderPassDescriptor renderPassDescriptor];
    pass.colorAttachments[0].texture = drawable.texture;
    pass.colorAttachments[0].loadAction = MTLLoadActionDontCare;
    pass.colorAttachments[0].storeAction = MTLStoreActionStore;
    id<MTLCommandBuffer> commands = [shaders.commands commandBuffer];
    id<MTLRenderCommandEncoder> encoder = [commands renderCommandEncoderWithDescriptor:pass];
    const float canvas[] = {float(size.width), float(size.height)};
    [encoder setRenderPipelineState:pipeline];
    [encoder setVertexBytes:canvas length:sizeof canvas atIndex:0];
    [encoder setFragmentBytes:frame length:length atIndex:0];
    [encoder setFragmentTexture:shaders.noise atIndex:0];
    [encoder setFragmentTexture:field ? [self uploadField:field columns:columns rows:rows] : [self emptyField] atIndex:1];
    [encoder drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];
    [encoder endEncoding];
    [commands presentDrawable:drawable];
    [commands commit];
}

- (id<MTLTexture>)emptyField {
    if (!_emptyField) {
        _emptyField = [MetalShaders.shared makeFieldWithColumns:1 rows:1];
        const _Float16 zero = 0;
        [_emptyField replaceRegion:MTLRegionMake2D(0, 0, 1, 1) mipmapLevel:0 withBytes:&zero bytesPerRow:sizeof zero];
    }
    return _emptyField;
}

// nextDrawable не отдаёт холст, пока заняты все три, поэтому самая старая текстура уже свободна.
- (id<MTLTexture>)uploadField:(const float *)field columns:(int)columns rows:(int)rows {
    id<MTLTexture> __strong &texture = _fields[_frame++ % framesInFlight];
    if (texture.width != columns || texture.height != rows) {
        texture = [MetalShaders.shared makeFieldWithColumns:columns rows:rows];
    }
    _values.assign(field, field + columns * rows);
    [texture replaceRegion:MTLRegionMake2D(0, 0, columns, rows) mipmapLevel:0
                 withBytes:_values.data() bytesPerRow:columns * sizeof(_Float16)];
    return texture;
}

@end
