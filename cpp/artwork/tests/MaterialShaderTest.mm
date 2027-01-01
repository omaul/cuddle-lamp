// Сверяет картинку видеочипа с процессорной. Запускается на Mac из корня проекта:
// c++ -std=c++20 -O2 -fobjc-arc cpp/artwork/tests/MaterialShaderTest.mm cpp/artwork/MaterialField.cpp -framework Metal -framework Foundation -o /tmp/shader-test && /tmp/shader-test
#include "../MaterialField.h"

#import <Metal/Metal.h>

#include <cassert>
#include <cstdio>

using namespace lamp::material;

namespace {
constexpr lamp::material::Size size{113, 244};

struct Chip {
    id<MTLDevice> device = MTLCreateSystemDefaultDevice();
    id<MTLCommandQueue> queue = [device newCommandQueue];
    id<MTLLibrary> library;
    id<MTLTexture> noise;

    Chip() {
        // Порядок частей тот же, что в MetalCanvas.mm.
        NSMutableString *source = [NSMutableString stringWithString:@"#include <metal_stdlib>\n"];
        for (NSString *path in @[@"cpp/artwork/MaterialFrame.h", @"cpp/artwork/MaterialShading.h",
                                 @"ios/CuddleLamp/Materials.metal"]) {
            NSString *part = [NSString stringWithContentsOfFile:path encoding:NSUTF8StringEncoding error:nil];
            assert(part);
            [source appendFormat:@"#line 1 \"%@\"\n%@\n", path.lastPathComponent, part];
        }
        MTLCompileOptions *options = [MTLCompileOptions new];
        options.languageVersion = MTLLanguageVersion3_0;
        NSError *error;
        library = [device newLibraryWithSource:source options:options error:&error];
        if (!library) printf("%s\n", error.localizedDescription.UTF8String);
        assert(library);

        std::vector<float> values(256 * 256);
        uint32_t seed = 7949;
        for (auto &value : values) {
            seed = seed * 1664525u + 1013904223u;
            value = (seed >> 8) / 8388608.f - 1;
        }
        noise = texture(values.data(), 256, 256);
    }

    id<MTLTexture> texture(const float *values, int width, int height) {
        auto *descriptor = [MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatR16Float
                                                                              width:width height:height mipmapped:NO];
        id<MTLTexture> result = [device newTextureWithDescriptor:descriptor];
        std::vector<_Float16> half(values, values + width * height);
        [result replaceRegion:MTLRegionMake2D(0, 0, width, height) mipmapLevel:0
                    withBytes:half.data() bytesPerRow:width * sizeof(_Float16)];
        return result;
    }

    std::vector<uint8_t> draw(const Field &field) {
        Frame frame = field.getFrame();
        frame.grain = 0;
        const int variant = int(frame.kind);
        NSError *error;
        MTLFunctionConstantValues *constants = [MTLFunctionConstantValues new];
        [constants setConstantValue:&variant type:MTLDataTypeInt atIndex:0];
        MTLRenderPipelineDescriptor *descriptor = [MTLRenderPipelineDescriptor new];
        descriptor.vertexFunction = [library newFunctionWithName:@"canvasVertex"];
        descriptor.fragmentFunction = [library newFunctionWithName:@"materialFragment" constantValues:constants error:&error];
        descriptor.colorAttachments[0].pixelFormat = MTLPixelFormatRGBA8Unorm;
        id<MTLRenderPipelineState> pipeline = [device newRenderPipelineStateWithDescriptor:descriptor error:&error];
        assert(pipeline);

        auto *targetDescriptor = [MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatRGBA8Unorm
                                                                 width:size.width height:size.height mipmapped:NO];
        targetDescriptor.usage = MTLTextureUsageRenderTarget;
        id<MTLTexture> target = [device newTextureWithDescriptor:targetDescriptor];
        MTLRenderPassDescriptor *pass = [MTLRenderPassDescriptor renderPassDescriptor];
        pass.colorAttachments[0].texture = target;
        pass.colorAttachments[0].storeAction = MTLStoreActionStore;
        id<MTLCommandBuffer> commands = [queue commandBuffer];
        id<MTLRenderCommandEncoder> encoder = [commands renderCommandEncoderWithDescriptor:pass];
        const float canvas[] = {float(size.width), float(size.height)}, zero = 0;
        [encoder setRenderPipelineState:pipeline];
        [encoder setVertexBytes:canvas length:sizeof canvas atIndex:0];
        [encoder setFragmentBytes:&frame length:sizeof frame atIndex:0];
        [encoder setFragmentTexture:noise atIndex:0];
        [encoder setFragmentTexture:field.trace() ? texture(field.trace(), size.width, size.height) : texture(&zero, 1, 1)
                            atIndex:1];
        [encoder drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];
        [encoder endEncoding];
        [commands commit];
        [commands waitUntilCompleted];
        assert(!commands.error);
        std::vector<uint8_t> pixels(size.width * size.height * 4);
        [target getBytes:pixels.data() bytesPerRow:size.width * 4
              fromRegion:MTLRegionMake2D(0, 0, size.width, size.height) mipmapLevel:0];
        return pixels;
    }
};
} // namespace

int main() {
    @autoreleasepool {
        Chip chip;
        assert([chip.library.functionNames containsObject:@"thermalFragment"]);
        for (auto scene : {"surf", "brook", "pink-noise", "sparse-notes", "groove"}) {
            for (bool card : {false, true}) {
                Field field;
                field.configure(scene, true, true, card, card ? Area{} : Area{0, .05f, 1, .6f},
                                {.rms = .08f, .strike = 3, .midi = 66, .beat = .25f, .bpm = 70, .drive = .5f});
                field.setPattern(4, {{0, .9f, .05f, .36f}, {1, 0, .55f, .36f}, {3.64f, .17f, .17f, .9f}});
                field.resize(size);
                field.touch(1, .3f, .4f, true);
                for (int i = 0; i < 40; ++i) field.advance(1.f/30);
                assert(field.trace());

                std::vector<uint8_t> expected(size.width * size.height * 4);
                field.draw(size, expected.data(), size.width * 4);
                const auto actual = chip.draw(field);
                // У процессора в растре есть зерно, а у розового шума ещё и другие крапинки.
                const bool isPink = field.getFrame().kind == Kind::Pink;
                double error = 0;
                int peak = 0;
                for (size_t i = 0; i < actual.size(); ++i) {
                    const int difference = std::abs(actual[i] - expected[i]);
                    error += difference;
                    peak = std::max(peak, difference);
                }
                error /= size.width * size.height * 3;
                printf("%s%s: среднее отличие %.1f, наибольшее %d\n", scene, card ? " (карточка)" : "", error, peak);
                assert(error < (isPink ? 10 : 3) && peak < (isPink ? 60 : 12));
            }
        }
    }
}
