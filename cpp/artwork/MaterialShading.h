#pragma once

// Рисунок материалов. Формулы одни на все платформы: на Apple их выполняет видеочип, на Android — процессор.
// Поэтому здесь только то, что понимают и C++, и Metal. Файл подключается после MaterialFrame.h,
// а noise() каждая сторона определяет сама: в C++ это таблица, в Metal — текстура.

#ifdef __METAL_VERSION__
#define LAMP_UNIFORM constant
#else
#define LAMP_UNIFORM const
#endif

namespace lamp { namespace material {

#ifdef __METAL_VERSION__
using Grain = metal::texture2d<float>;
using namespace metal;
#else
struct Grain {};
using std::abs, std::cos, std::exp, std::sin, std::sqrt;
static inline float saturate(float x) { return std::clamp(x, 0.f, 1.f); }
static inline float mix(float a, float b, float t) { return a + (b - a) * t; }
#endif

static float noise(Grain grain, float x, float y);

static inline float ease(float x) { return x * x * (3 - 2 * x); }
static inline float glow(float distance, float width) {
    const float r = distance / width;
    return abs(r) < 3 ? exp(-r * r) : 0;
}

static inline float cloud(Grain grain, float x, float y) {
    return .57f * noise(grain, x, y) + .28f * noise(grain, 1.69f*x - 1.17f*y, 1.17f*x + 1.69f*y)
         + .11f * noise(grain, 4.05f*x, 4.05f*y) + .04f * noise(grain, 8.13f*x, 8.13f*y);
}

// Неоднородная толщина матового стекла. Координаты в долях короткой стороны.
static inline float getMatte(float x, float y) {
    const float bend = 5*y + 1.8f*sin(3.8f*x - 1.4f*y);
    return .95f + .18f*sin(bend+4.2f*x) + .11f*cos(2.6f*bend-3.3f*x)
         + .045f*sin(6*bend+x);
}

struct Sample {
    float x, y, t, matte, trace;
};

static inline float surf(Grain grain, Sample s, float tide) {
    const float x = s.x, y = s.y, t = s.t, matte = s.matte, trace = s.trace;
    // С нарастанием звука гребень идёт вверх по экрану. Пена и блики следуют за ним.
    const float waterY = y + .287f*(tide-.04f) - .058f*sin(x*5 + .42f*t);
    const float swell = cloud(grain, x*2.65f - t*.062f, waterY*3.1f + t*.052f);
    const float small = cloud(grain, 11*x + t*.093f, 12*waterY - t*.055f);
    const float foam = cloud(grain, 34*x - t*.126f, 24*waterY + t*.25f);
    const float d = waterY - .54f - .24f*(x-.5f) + .083f*swell + .025f*small + .015f*foam - .09f*trace;
    const float edge = d + .008f*noise(grain, 47*x, 36*waterY + t*.36f);
    const float lace = glow(edge+.005f, .024f)*(.8f+.34f*foam) + .52f*glow(edge+.055f+.063f*small, .017f);
    const float shelf = glow(d+.19f+.07f*swell, .066f) + .58f*glow(d+.35f+.07f*small, .038f);
    return .132f + .07f*matte + .066f*swell + (.12f+.053f*swell)*saturate(-d*8)
        + glow(d+.068f, .167f)*(.27f+.11f*small+.101f*foam) + .39f*lace + .145f*shelf
        + .148f*glow(d-.023f, .066f) + .074f*glow(d-.135f+.028f*swell, .026f) + .14f*trace;
}

static inline float brook(Grain grain, Sample s) {
    const float x = s.x, y = s.y, t = s.t, matte = s.matte, trace = s.trace;
    const float across = x + .69f*(y-.5f), along = y - .09f*t;
    const float eddy = cloud(grain, 3.2f*across+2, along*2.2f);
    const float bed = cloud(grain, 5.3f*x+1.75f*y, y*3.9f+.026f*t);
    const float split = .19f*glow(y-.4f, .225f);
    const float u = across + .11f*sin(y*5.2f+.22f*t) + .132f*eddy + .19f*trace;
    const float curl = cloud(grain, u*11, along*4.3f) + .2f*noise(grain, 32*u, along*12);
    const float left = u-.405f + split*.69f + .083f*curl, right = u-.56f - split*.86f + .045f*bed;
    const float stream = glow(left, .17f) + .83f*glow(right, .164f);
    const float caustic = glow(left+.05f*curl, .026f) + .84f*glow(right+.048f*curl, .025f)
                        + .58f*glow(left+.10f+.048f*eddy, .016f);
    const float strand = glow(u-.505f+.056f*curl+.11f*bed, .021f) + .52f*glow(right-.127f+.06f*curl, .012f);
    return .076f + .086f*matte + .105f*bed + .058f*eddy + stream*(.272f+.108f*curl+.087f*bed)
         + caustic*(.257f+.14f*curl) + strand*(.22f+.076f*eddy) + .16f*trace;
}

static inline float pink(Grain grain, Sample s, bool detailed) {
    const float x = s.x, y = s.y, t = s.t, matte = s.matte, trace = s.trace;
    const float vapor = cloud(grain, 2.3f*x+.12f*sin(t*.083f), 1.9f*y-t*.022f+1.2f);
    const float haze = cloud(grain, 3.6f*x+.36f*vapor-t*.031f, 3.24f*y+.18f*vapor+.018f*t);
    // В подробной картинке клетки мелкого шума видны как квадраты. Там вместо них мягкие складки,
    // а крапинки даёт зерно.
    const float flecks = detailed
        ? .6f*noise(grain, 13.6f*x-10.2f*y+1.2f*vapor, 10.2f*x+13.6f*y+1.2f*haze) + .4f*noise(grain, 41*x+2*haze, 39*y)
        : cloud(grain, 24*x+t*.003f, 24*y-t*.005f);
    const float specks = detailed ? 0 : noise(grain, x*91+t*.021f, y*92);
    const float spread = y + .47f*x - .69f + .17f*vapor + .056f*haze + .086f*sin(t*.14f);
    return .176f + .134f*matte + .17f*vapor + .112f*haze + .047f*flecks + .043f*specks
         + (.353f+.06f*haze)*glow(spread, .229f) + .151f*glow(spread+.067f, .089f)
         - .28f*trace + .09f*glow(trace-.52f, .18f);
}

static inline float notes(Grain grain, Sample s, LAMP_UNIFORM Frame &frame) {
    const float x = s.x, y = s.y, t = s.t, matte = s.matte, trace = s.trace;
    const float fog = cloud(grain, x*2.6f+7+.036f*t, y*3.3f-.043f*t);
    const float cotton = cloud(grain, x*7.7f-t*.046f, y*8.75f+.051f*t);
    float light = .068f + .086f*matte + .076f*fog + .026f*cotton + .089f*glow(y-.48f+.16f*x+.18f*fog, .245f);
    for (int i = 0; i < maxRipples; ++i) {
        const Ripple p = frame.ripples[i];
        if (p.level == 0) continue;
        const float dx = (x-p.x)*frame.ratio, dy = y-p.y;
        const float r = sqrt(dx*dx+dy*dy);
        const float band = r-p.radius + .021f*fog + .011f*cotton;
        const float glint = glow(band, .012f)*(.63f+.44f*cotton+.27f*dx/(r+.01f));
        light += p.level*(.95f*glow(r,.027f) + .63f*glow(r,.091f) + .31f*glow(r,.179f)
               + .36f*glint + .218f*glow(band,.045f) + .085f*glow(band+.041f,.008f));
    }
    return light + trace*.59f + .1f*glow(trace-.35f, .13f);
}

// Удар раздвигает складки света. Щелчок оставляет короткую тонкую кромку.
// Удар виден по смене холодного оттенка на тёплый, поэтому сама вспышка неяркая.
static inline float groove(Grain grain, Sample s, LAMP_UNIFORM Frame &frame) {
    const float x = s.x, y = s.y, t = s.t, matte = s.matte, trace = s.trace;
    const float fog = cloud(grain, x*2.8f-.06f*t, y*3.2f+.045f*t);
    const float silk = cloud(grain, x*7.1f+.11f*t, y*8.3f-.035f*t);
    const float u = x-.5f, v = y-.46f+.42f*u+.044f*sin(7*u+t*.32f);
    const float r = sqrt(.066f*u*u + 1.56f*v*v);
    const float fold = r + .108f*fog + .03f*silk - .079f*trace;
    float light = .097f + .092f*matte + .11f*fog + .05f*silk + .30f*glow(fold,.35f)
                + .14f*glow(fold-.26f,.076f) + .067f*glow(fold-.4f,.03f) + .22f*trace;
    for (int i = 0; i < frame.pulseCount; ++i) {
        const Pulse p = frame.pulses[i];
        const float edge = fold-p.radius;
        light += p.body*(.32f*glow(edge,.121f) + .14f*glow(edge+.085f,.22f))
               + (.12f*p.body + .39f*p.click)*glow(edge-.045f+.011f*silk, .018f);
    }
    return light;
}

// Главный рисунок находится над управлением. За пределами этой зоны фон продолжается до краёв.
static inline float getLight(Grain grain, Kind kind, Sample s, bool detailed, LAMP_UNIFORM Frame &frame) {
    float light = 0;
    switch (kind) {
        case Kind::Surf: light = surf(grain, s, frame.tide); break;
        case Kind::Brook: light = brook(grain, s); break;
        case Kind::Pink: light = pink(grain, s, detailed); break;
        case Kind::Notes: light = notes(grain, s, frame); break;
        case Kind::Groove: light = groove(grain, s, frame); break;
    }
    // На карточке подпись лежит на самом рисунке, в плеере — сразу под ним.
    const float shade = frame.isCard ? ease(saturate((s.y-.55f)/.36f)) : ease(saturate((s.y-.81f)/.28f));
    return light * (1 - .38f*shade);
}

} } // namespace lamp::material
