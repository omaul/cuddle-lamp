#include <metal_stdlib>
using namespace metal;

struct Glass {
    float4 pigment;
    float4 glow;
    float4 rotation; // Повороты вокруг Y, X, Z и высота свечения.
    float4 cloud;    // Рассеяние, яркость, колебание и время движения.
    float pixelWidth;
};

struct Surface {
    float4 position [[position]];
    float2 plane;
    float3 ember [[flat]];
    float3 plume [[flat]];
    float3 wisp [[flat]];
};

float2 rotatePlane(float2 point, float angle) {
    float sine = sin(angle), cosine = cos(angle);
    return float2(cosine * point.x - sine * point.y, sine * point.x + cosine * point.y);
}

float3 turnCloud(float3 point, float4 rotation) {
    point.y += rotation.w;
    point.xy = rotatePlane(point.xy, rotation.z);
    point.xz = rotatePlane(point.xz, -rotation.x);
    point.yz = rotatePlane(point.yz, rotation.y);
    return point;
}

vertex Surface glassVertex(uint index [[vertex_id]], constant Glass &glass [[buffer(0)]]) {
    const float2 corners[] = {float2(-1, -1), float2(3, -1), float2(-1, 3)};
    float t = glass.cloud.w;
    float stir = glass.cloud.z;
    // У каждого сгустка своя траектория в глубине шара. Положение одинаково для всех пикселей кадра.
    float3 ember = float3(-0.15 + 0.21 * sin(0.39*t), -0.50 + 0.13 * cos(0.58*t + stir), 0.20);
    float3 plume = float3(0.18 + 0.16 * sin(0.45*t + 1.4), -0.04 + 0.48 * sin(0.48*t) + 0.13*stir,
                          -0.08 + 0.17 * sin(0.36*t));
    float3 wisp = float3(-0.25 + 0.17 * cos(0.32*t + 2.3), 0.19 + 0.33 * sin(0.39*t + 1.7) - 0.12*stir,
                          -0.20 + 0.18 * cos(0.31*t));
    return {float4(corners[index], 0, 1), corners[index], turnCloud(ember, glass.rotation),
            turnCloud(plume, glass.rotation), turnCloud(wisp, glass.rotation)};
}

// Плотность вытянутого светящегося облака вдоль луча. Дальние участки тусклее ближних.
float cloudDensity(float3 origin, float3 ray, float3 center, float3 axis, float width, float lengthScale) {
    float3 delta = origin - center;
    float3 direction = normalize(axis);
    float stretch = width / lengthScale - 1.0;
    float3 scaledRay = ray + direction * dot(ray, direction) * stretch;
    float3 scaledDelta = delta + direction * dot(delta, direction) * stretch;
    float depth = max(0.0, -dot(scaledDelta, scaledRay) / dot(scaledRay, scaledRay));
    float3 offset = scaledDelta + depth * scaledRay;
    return exp(-dot(offset, offset) / (width * width)) * exp(-0.42 * depth);
}

fragment float4 glassFragment(Surface surface [[stage_in]], constant Glass &glass [[buffer(0)]]) {
    float2 plane = surface.plane;
    float depthSquared = 1 - dot(plane, plane);
    float coverage = saturate(0.5 + depthSquared / max(fwidth(depthSquared), glass.pixelWidth));
    if (coverage == 0) return 0;

    float3 normal = float3(plane, sqrt(saturate(depthSquared)));
    float3 ray = refract(float3(0, 0, -1), normal, 1.0 / 1.20);

    float spread = 0.16 + 0.075 * glass.cloud.x;
    float ember = cloudDensity(normal, ray, surface.ember, float3(0.22, 1, 0), spread * 1.35, 0.38);
    float plume = cloudDensity(normal, ray, surface.plume, float3(-0.25, 1, 0.12), spread, 0.31);
    float wisp = cloudDensity(normal, ray, surface.wisp, float3(0.16, 1, 0.24), spread * 0.86, 0.23);
    float density = ember + plume + wisp;
    // Общий порог плотности образует перемычку, когда две капли сближаются.
    float wax = smoothstep(0.16, 0.58, density);
    float diffuse = saturate(0.5 + 0.5 * dot(normal, normalize(float3(-0.56, 0.69, 0.46))));
    float3 body = mix(glass.pigment.rgb, glass.glow.rgb * glass.glow.rgb, 0.50);
    float lampPower = 0.55 + 0.62 * glass.cloud.y;
    float3 color = body * lampPower * (0.16 + 0.67 * diffuse + 0.26 * normal.z);
    float2 baseOffset = (plane - float2(0, -0.60)) * float2(1.05, 1.8);
    float baseGlow = exp(-3.2 * dot(baseOffset, baseOffset));
    // У края луч проходит больше матового стекла. Даже яркие капли растворяются в цвете оболочки.
    float transmission = smoothstep(0.16, 0.80, normal.z);
    color += glass.glow.rgb * (0.12 * baseGlow + 0.12 * density) * lampPower * transmission;
    float3 hotWax = mix(glass.glow.rgb, float3(1, 0.96, 0.82), 0.19);
    color = mix(color, hotWax, (0.38 + 0.22 * glass.cloud.y) * wax * transmission);
    // Окружение отражается на наружной поверхности независимо от движения капель.
    float3 reflected = reflect(float3(0, 0, -1), normal);
    float3 window = normalize(float3(-0.65, 0.74, 0.14));
    float3 tangent = normalize(cross(float3(0, 0, 1), window));
    float3 across = cross(window, tangent);
    float2 windowUV = float2(dot(reflected, tangent) / 0.36, dot(reflected, across) / 0.16);
    float windowDistance = dot(windowUV, windowUV);
    float windowLight = smoothstep(0.50, 0.90, dot(reflected, window))
                      * (0.47 * exp(-windowDistance) + 0.25 * exp(-0.23 * windowDistance));
    float pinLight = 0.87 * pow(saturate(dot(reflected, normalize(float3(-0.83, 0.46, 0.32)))), 850.0);
    float rim = pow(1 - normal.z, 2.3);
    float bounce = saturate(dot(normal, normalize(float3(0.76, -0.53, -0.15))));
    color += mix(glass.glow.rgb, float3(0.92, 0.94, 1), 0.34) * 0.18 * rim * bounce;
    color = mix(color, float3(1, 0.98, 0.94), saturate(windowLight + pinLight));

    // Мелкое неподвижное зерно придаёт поверхности фактуру травлёного стекла.
    float grain = fract(52.9829189 * fract(dot(floor(surface.position.xy), float2(0.06711056, 0.00583715)))) - 0.5;
    color += grain * 0.027;
    return float4(saturate(color) * coverage, coverage);
}
