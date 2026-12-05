#import <MetalKit/MetalKit.h>
#import <React/RCTViewComponentView.h>
#import <react/renderer/components/CuddleLampSpecs/ComponentDescriptors.h>

using namespace facebook::react;

namespace {
struct GlassUniforms {
    simd_float4 pigment, glow, rotation, cloud;
    float pixelWidth;
};

simd_float4 unpackRGB(int rgb) {
    return simd_make_float4((rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255, 255) / 255.f;
}

id<MTLRenderPipelineState> glassPipeline(id<MTLDevice> device) {
    static id<MTLRenderPipelineState> pipeline;
    static dispatch_once_t once;
    dispatch_once(&once, ^{
        NSError *error = nil;
        NSURL *url = [NSBundle.mainBundle URLForResource:@"MoodGlass" withExtension:@"metal"];
        NSString *source = url ? [NSString stringWithContentsOfURL:url encoding:NSUTF8StringEncoding error:&error] : nil;
        id<MTLLibrary> library = source ? [device newLibraryWithSource:source options:nil error:&error] : nil;
        if (library) {
            MTLRenderPipelineDescriptor *descriptor = [MTLRenderPipelineDescriptor new];
            descriptor.vertexFunction = [library newFunctionWithName:@"glassVertex"];
            descriptor.fragmentFunction = [library newFunctionWithName:@"glassFragment"];
            descriptor.colorAttachments[0].pixelFormat = MTLPixelFormatBGRA8Unorm;
            pipeline = [device newRenderPipelineStateWithDescriptor:descriptor error:&error];
        }
        if (!pipeline) NSLog(@"Не удалось подготовить стекло шара: %@", error);
    });
    return pipeline;
}
}

@interface MoodGlassComponentView : RCTViewComponentView <MTKViewDelegate>
@end

@implementation MoodGlassComponentView {
    MTKView *_surface;
    id<MTLRenderPipelineState> _pipeline;
    id<MTLCommandQueue> _queue;
    GlassUniforms _glass;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider {
    return concreteComponentDescriptorProvider<MoodGlassViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame {
    if ((self = [super initWithFrame:frame])) {
        _props = MoodGlassViewShadowNode::defaultSharedProps();
        id<MTLDevice> device = MTLCreateSystemDefaultDevice();
        _pipeline = device ? glassPipeline(device) : nil;
        if (_pipeline) {
            _queue = [device newCommandQueue];
            _surface = [[MTKView alloc] initWithFrame:self.bounds device:device];
            _surface.opaque = NO;
            _surface.layer.opaque = NO;
            _surface.clearColor = MTLClearColorMake(0, 0, 0, 0);
            _surface.paused = YES;
            _surface.enableSetNeedsDisplay = YES;
            _surface.userInteractionEnabled = NO;
            _surface.delegate = self;
            self.contentView = _surface;
        }
    }
    return self;
}

- (void)updateEventEmitter:(const EventEmitter::Shared &)eventEmitter {
    [super updateEventEmitter:eventEmitter];
    if (!_queue && eventEmitter) {
        std::static_pointer_cast<const MoodGlassViewEventEmitter>(eventEmitter)->onUnavailable({});
    }
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps {
    const auto &mood = static_cast<const MoodGlassViewProps &>(*props);
    _glass.pigment = unpackRGB(mood.pigmentRGB);
    _glass.glow = unpackRGB(mood.glowRGB);
    _glass.rotation = simd_make_float4(mood.yaw, mood.pitch, mood.roll, mood.elevation);
    _glass.cloud = simd_make_float4(mood.cloudSpread, mood.energy, mood.stir, mood.flowTime);
    [super updateProps:props oldProps:oldProps];
    [_surface setNeedsDisplay];
}

- (void)mtkView:(MTKView *)view drawableSizeWillChange:(CGSize)size {
    [view setNeedsDisplay];
}

- (void)drawInMTKView:(MTKView *)view {
    if (!view.window || view.drawableSize.width < 1) return;
    MTLRenderPassDescriptor *pass = view.currentRenderPassDescriptor;
    id<CAMetalDrawable> drawable = view.currentDrawable;
    if (!pass || !drawable) return;
    _glass.pixelWidth = 2.f / view.drawableSize.width;
    id<MTLCommandBuffer> commands = [_queue commandBuffer];
    id<MTLRenderCommandEncoder> encoder = [commands renderCommandEncoderWithDescriptor:pass];
    [encoder setRenderPipelineState:_pipeline];
    [encoder setVertexBytes:&_glass length:sizeof(_glass) atIndex:0];
    [encoder setFragmentBytes:&_glass length:sizeof(_glass) atIndex:0];
    [encoder drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];
    [encoder endEncoding];
    [commands presentDrawable:drawable];
    [commands commit];
}

@end
