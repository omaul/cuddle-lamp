// Собирается на устройстве вместе с MaterialFrame.h и MaterialShading.h, см. MetalCanvas.mm.

constexpr metal::sampler tiled(metal::filter::linear, metal::address::repeat);
constexpr metal::sampler smooth(metal::filter::linear, metal::address::clamp_to_edge);

namespace lamp { namespace material {

static float noise(Grain grain, float x, float y) {
    const float2 point(x, y), cell = floor(point), t = point - cell;
    return grain.sample(tiled, (cell + t*t*(3 - 2*t) + .5f) / 256, level(0)).r;
}

} } // namespace lamp::material

using namespace metal;
using namespace lamp::material;

// Зерно той же величины, что точка холста. Заодно оно скрывает ступеньки в тёмных переходах.
static float4 paint(Grain grain, float4 position, float light, float strength, constant Color *palette) {
    const float step = clamp(light, 0.f, 1.f) * (paletteStops - 1);
    const int stop = min(int(step), paletteStops - 2);
    const Color a = palette[stop], b = palette[stop + 1];
    const float3 color = mix(float3(a.r, a.g, a.b), float3(b.r, b.g, b.b), step - stop);
    return float4((color + strength * grain.read(uint2(position.xy) & 255).r) / 255, 1);
}

struct Point {
    float4 position [[position]];
    float2 canvas;
    // В долях короткой стороны.
    float2 glass;
};

vertex Point canvasVertex(uint index [[vertex_id]], constant float2 &size [[buffer(0)]]) {
    const float2 canvas(index == 1 ? 2 : 0, index == 2 ? 2 : 0);
    return {float4(canvas.x*2 - 1, 1 - canvas.y*2, 0, 1), canvas, canvas * size / min(size.x, size.y)};
}

constant int variant [[function_constant(0)]];

fragment float4 materialFragment(Point point [[stage_in]], constant Frame &frame [[buffer(0)]],
                                 Grain grain [[texture(0)]], texture2d<float> trace [[texture(1)]]) {
    const Sample s{(point.canvas.x - frame.left) / frame.width, (point.canvas.y - frame.top) / frame.height,
                   frame.time, getMatte(point.glass.x, point.glass.y), trace.sample(smooth, point.canvas).r};
    return paint(grain, point.position, getLight(grain, Kind(variant), s, true, frame), frame.grain, frame.palette);
}

fragment float4 thermalFragment(Point point [[stage_in]], constant ThermalFrame &frame [[buffer(0)]],
                                Grain grain [[texture(0)]], texture2d<float> heat [[texture(1)]]) {
    const float light = (.11f + heat.sample(smooth, point.canvas).r) * getMatte(point.glass.x, point.glass.y)
                      * frame.exposure;
    return paint(grain, point.position, light / (1 + light), frame.grain, frame.palette);
}
