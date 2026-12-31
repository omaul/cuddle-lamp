#include "MaterialField.h"

#include <algorithm>
#include <cmath>
#include <utility>

namespace lamp::material {
namespace {

// Скорость течения и распространения волн. Время нот и фаза ритма остаются звуковыми.
constexpr float motionSpeed = .75f;

float saturate(float x) { return std::clamp(x, 0.f, 1.f); }
float mix(float a, float b, float t) { return a + (b - a) * t; }
float ease(float x) { return x * x * (3 - 2 * x); }
float square(float x) { return x * x; }
float glow(float distance, float width) {
    const float r = distance / width;
    return std::abs(r) < 3 ? std::exp(-r * r) : 0;
}

// Одинаковое стекло в карточке и на весь экран. Случайные числа не меняются от кадра к кадру.
const auto grain = [] {
    std::array<float, 256 * 256> table;
    uint32_t seed = 7949;
    for (auto &value : table) {
        seed = seed * 1664525u + 1013904223u;
        value = (seed >> 8) / 8388608.f - 1;
    }
    return table;
}();

float noise(float x, float y) {
    const int i = std::floor(x), j = std::floor(y);
    const int l = i & 255, r = (i + 1) & 255, top = (j & 255) * 256, bottom = ((j + 1) & 255) * 256;
    const float u = ease(x - i), v = ease(y - j);
    return mix(mix(grain[top + l], grain[top + r], u), mix(grain[bottom + l], grain[bottom + r], u), v);
}

float cloud(float x, float y) {
    return .57f * noise(x, y) + .28f * noise(1.69f*x - 1.17f*y, 1.17f*x + 1.69f*y)
         + .11f * noise(4.05f*x, 4.05f*y) + .04f * noise(8.13f*x, 8.13f*y);
}

using Color = std::array<float, 3>;
using Palette = std::array<Color, 256>;

Palette palette(std::array<int, 6> stops) {
    Palette colors;
    for (int i = 0; i < 256; ++i) {
        const int stop = std::min(4, i / 51);
        for (int c = 0; c < 3; ++c) {
            const int shift = 16 - c * 8;
            colors[i][c] = mix((stops[stop] >> shift) & 255, (stops[stop+1] >> shift) & 255, i / 51.f - stop);
        }
    }
    return colors;
}

const Palette surfColors = palette({0x0e141f, 0x122c46, 0x1f516c, 0x538e9f, 0x99cdc9, 0xeee8d2});
const Palette brookColors = palette({0x0e1618, 0x112a2c, 0x1e4946, 0x347971, 0x82b3a0, 0xe6e2b9});
const Palette pinkColors = palette({0x1b1019, 0x402034, 0x713349, 0xa95361, 0xe39189, 0xffdec0});
const Palette noteColors = palette({0x0e0e1b, 0x1d1b32, 0x353055, 0x665584, 0xb597b2, 0xffe8c7});
const Palette grooveColors = palette({0x180f1d, 0x321926, 0x713034, 0xb95236, 0xf39951, 0xffe4a6});

struct Sample {
    float x, y, t, matte, trace;
};

float surf(Sample s, float tide) {
    const auto [x, y, t, matte, trace] = s;
    // С нарастанием звука гребень идёт вверх по экрану. Пена и блики следуют за ним.
    const float waterY = y + .287f*(tide-.04f) - .058f*std::sin(x*5 + .42f*t);
    const float swell = cloud(x*2.65f - t*.062f, waterY*3.1f + t*.052f);
    const float small = cloud(11*x + t*.093f, 12*waterY - t*.055f);
    const float foam = cloud(34*x - t*.126f, 24*waterY + t*.25f);
    const float d = waterY - .54f - .24f*(x-.5f) + .083f*swell + .025f*small + .015f*foam - .09f*trace;
    const float edge = d + .008f*noise(47*x, 36*waterY + t*.36f);
    const float lace = glow(edge+.005f, .024f)*(.8f+.34f*foam) + .52f*glow(edge+.055f+.063f*small, .017f);
    const float shelf = glow(d+.19f+.07f*swell, .066f) + .58f*glow(d+.35f+.07f*small, .038f);
    return .132f + .07f*matte + .066f*swell + (.12f+.053f*swell)*saturate(-d*8)
        + glow(d+.068f, .167f)*(.27f+.11f*small+.101f*foam) + .39f*lace + .145f*shelf
        + .148f*glow(d-.023f, .066f) + .074f*glow(d-.135f+.028f*swell, .026f) + .14f*trace;
}

float brook(Sample s) {
    const auto [x, y, t, matte, trace] = s;
    const float across = x + .69f*(y-.5f), along = y - .09f*t;
    const float eddy = cloud(3.2f*across+2, along*2.2f);
    const float bed = cloud(5.3f*x+1.75f*y, y*3.9f+.026f*t);
    const float split = .19f*glow(y-.4f, .225f);
    const float u = across + .11f*std::sin(y*5.2f+.22f*t) + .132f*eddy + .19f*trace;
    const float curl = cloud(u*11, along*4.3f) + .2f*noise(32*u, along*12);
    const float left = u-.405f + split*.69f + .083f*curl, right = u-.56f - split*.86f + .045f*bed;
    const float stream = glow(left, .17f) + .83f*glow(right, .164f);
    const float caustic = glow(left+.05f*curl, .026f) + .84f*glow(right+.048f*curl, .025f)
                        + .58f*glow(left+.10f+.048f*eddy, .016f);
    const float thread = glow(u-.505f+.056f*curl+.11f*bed, .021f) + .52f*glow(right-.127f+.06f*curl, .012f);
    return .076f + .086f*matte + .105f*bed + .058f*eddy + stream*(.272f+.108f*curl+.087f*bed)
         + caustic*(.257f+.14f*curl) + thread*(.22f+.076f*eddy) + .16f*trace;
}

float pink(Sample s) {
    const auto [x, y, t, matte, trace] = s;
    const float vapor = cloud(2.3f*x+.12f*std::sin(t*.083f), 1.9f*y-t*.022f+1.2f);
    const float haze = cloud(3.6f*x+.36f*vapor-t*.031f, 3.24f*y+.18f*vapor+.018f*t);
    const float flecks = cloud(24*x+t*.003f, 24*y-t*.005f);
    const float spread = y + .47f*x - .69f + .17f*vapor + .056f*haze + .086f*std::sin(t*.14f);
    return .176f + .134f*matte + .17f*vapor + .112f*haze + .047f*flecks + .043f*noise(x*91+t*.021f, y*92)
         + (.353f+.06f*haze)*glow(spread, .229f) + .151f*glow(spread+.067f, .089f)
         - .28f*trace + .09f*glow(trace-.52f, .18f);
}

struct Ripple {
    float x, y, radius, level;
};

float notes(Sample s, float ratio, const std::array<Ripple, 2> &ripples) {
    const auto [x, y, t, matte, trace] = s;
    const float fog = cloud(x*2.6f+7+.036f*t, y*3.3f-.043f*t);
    const float cotton = cloud(x*7.7f-t*.046f, y*8.75f+.051f*t);
    float light = .068f + .086f*matte + .076f*fog + .026f*cotton + .089f*glow(y-.48f+.16f*x+.18f*fog, .245f);
    for (const auto &p : ripples) {
        if (p.level == 0) continue;
        const float dx = (x-p.x)*ratio, dy = y-p.y;
        const float r = std::sqrt(dx*dx+dy*dy);
        const float band = r-p.radius + .021f*fog + .011f*cotton;
        const float glint = glow(band, .012f)*(.63f+.44f*cotton+.27f*dx/(r+.01f));
        light += p.level*(.95f*glow(r,.027f) + .63f*glow(r,.091f) + .31f*glow(r,.179f)
               + .36f*glint + .218f*glow(band,.045f) + .085f*glow(band+.041f,.008f));
    }
    return light + trace*.59f + .1f*glow(trace-.35f, .13f);
}

// Удар раздвигает складки света. Щелчок оставляет короткую тонкую кромку.
struct Pulse {
    float radius, body, click;
};

float groove(Sample s, const std::vector<Pulse> &pulses) {
    const auto [x, y, t, matte, trace] = s;
    const float fog = cloud(x*2.8f-.06f*t, y*3.2f+.045f*t);
    const float silk = cloud(x*7.1f+.11f*t, y*8.3f-.035f*t);
    const float u = x-.5f, v = y-.46f+.42f*u+.044f*std::sin(7*u+t*.32f);
    const float r = std::sqrt(.066f*u*u + 1.56f*v*v);
    const float fold = r + .108f*fog + .03f*silk - .079f*trace;
    float light = .097f + .092f*matte + .11f*fog + .05f*silk + .30f*glow(fold,.35f)
                + .14f*glow(fold-.26f,.076f) + .067f*glow(fold-.4f,.03f) + .22f*trace;
    for (const auto &p : pulses) {
        const float edge = fold-p.radius;
        light += p.body*(.54f*glow(edge,.121f) + .23f*glow(edge+.085f,.22f))
               + (.20f*p.body + .65f*p.click)*glow(edge-.045f+.011f*silk, .018f);
    }
    return light;
}

} // namespace

Size rasterSize(float width, float height, bool thumbnail) {
    const float scale = std::min((thumbnail ? 140.f : 244.f) / std::max(width, height),
                                 (thumbnail ? 100.f : 140.f) / std::min(width, height));
    return {std::max(1, int(std::round(width*scale))), std::max(1, int(std::round(height*scale)))};
}

void Field::configure(std::string_view scene, bool playing, bool motionAllowed, bool preview,
                      Area area, Signal signal, float latency) {
    const Kind kind = scene == "brook" ? Kind::Brook : scene == "pink-noise" ? Kind::Pink
                    : scene == "sparse-notes" ? Kind::Notes : scene == "groove" ? Kind::Groove : Kind::Surf;
    if (kind_ != kind) {
        *this = Field{};
        kind_ = kind;
    }
    area_ = area;
    interactive_ = motionAllowed;
    if (!interactive_) {
        cancelTouches();
        if (hasTrace_) std::fill(trace_.begin(), trace_.end(), 0);
        hasTrace_ = false;
    }
    const bool running = playing && motionAllowed;
    if (!running || !playing_ || preview != preview_ || signal.beat != signal_.beat) {
        beat_ = signal.beat - (running ? latency * signal.bpm / 60 : 0);
    }
    if (!running) notes_ = {};
    if (kind == Kind::Notes && signal.strike > lastStrike_) {
        if (running) {
            notes_[1] = notes_[0];
            notes_[0] = {signal.strike, signal.midi, 0};
        }
        lastStrike_ = signal.strike;
    }
    playing_ = running;
    preview_ = preview;
    signal_ = signal;
}

void Field::setPattern(float cycleBeats, std::vector<Step> steps) {
    cycle_ = cycleBeats > 0 ? cycleBeats : 4;
    steps_ = std::move(steps);
}

void Field::deposit(float x, float y, float amount) {
    const auto [w, h] = size_;
    x *= w;
    y *= h;
    const float radius = std::min(w, h) * (kind_ == Kind::Pink ? .18f : .14f);
    for (int j = std::max(0, int(y-2*radius)); j < std::min(float(h), y+2*radius); ++j) {
        for (int i = std::max(0, int(x-2*radius)); i < std::min(float(w), x+2*radius); ++i) {
            const float distance = (square(i-x)+square(j-y)) / square(radius);
            auto &v = trace_[j*w+i];
            v += (1 - v) * amount * std::exp(-2*distance);
        }
    }
    hasTrace_ = true;
}

void Field::diffuse(float dt) {
    const auto [w, h] = size_;
    const float fade = std::exp(-dt*(kind_ == Kind::Notes || kind_ == Kind::Pink ? .58f : .84f));
    const float spread = std::min(.235f, dt*5.8f);
    const float flow = kind_ == Kind::Brook ? saturate(dt*motionSpeed*h*.095f) : 0;
    float peak = 0;
    for (int y = 0; y < h; ++y) {
        for (int x = 0; x < w; ++x) {
            const int i = y*w+x;
            const float a = trace_[x ? i-1 : i], b = trace_[x+1 < w ? i+1 : i];
            const float c = trace_[y ? i-w : i], d = trace_[y+1 < h ? i+w : i];
            const float value = trace_[i] + spread*(a+b+c+d-4*trace_[i]);
            next_[i] = fade*mix(value, .43f*b+.57f*c, flow);
            peak = std::max(peak, next_[i]);
        }
    }
    trace_.swap(next_);
    hasTrace_ = peak > .004f;
    if (!hasTrace_) std::fill(trace_.begin(), trace_.end(), 0);
}

void Field::advanceSurf(float dt) {
    if (preview_) {
        const float phase = std::fmod(float(elapsed_ * motionSpeed) + .5f, 10.f);
        tide_ = ease(phase < 4 ? phase/4 : (10-phase)/6);
        waterLevel_ = swell_ = tide_;
        return;
    }

    // RMS приходит раз в 125 мс и колеблется даже на ровном шуме. Ограничиваем
    // скорость прилива и отлива, затем сглаживаем и положение, и скорость гребня.
    const float level = saturate((signal_.rms-.03f)/.105f);
    const float follow = 1 - std::exp(-dt/.22f);
    waterLevel_ += std::clamp((level-waterLevel_)*follow, -.38f*dt, .48f*dt);
    swell_ = mix(swell_, waterLevel_, follow);
    tide_ = mix(tide_, swell_, follow);
}

void Field::advance(float seconds) {
    const float dt = std::clamp(seconds, 0.f, .1f);
    if (hasTrace_) diffuse(dt);
    touches_.advance(dt, size_.width, size_.height, .18f, [this](float x, float y, float amount) {
        deposit(x, y, amount);
    });
    if (!playing_) return;
    elapsed_ += dt;
    if (kind_ == Kind::Surf) {
        advanceSurf(dt);
    } else if (kind_ == Kind::Notes) {
        for (auto &note : notes_) note.age += dt;
    } else if (kind_ == Kind::Groove) {
        beat_ = std::fmod(beat_ + dt*signal_.bpm/60, cycle_);
    }
}

void Field::resize(Size size) {
    size_ = size;
    const auto [w, h] = size;
    trace_.assign(w*h, 0);
    next_.resize(w*h);
    hasTrace_ = false;
    matte_.resize(w*h);
    const float unit = std::min(w, h);
    for (int j = 0; j < h; ++j) {
        for (int i = 0; i < w; ++i) {
            const float x = i/unit, y = j/unit, bend = 5*y + 1.8f*std::sin(3.8f*x - 1.4f*y);
            matte_[j*w+i] = .95f + .18f*std::sin(bend+4.2f*x) + .11f*std::cos(2.6f*bend-3.3f*x)
                          + .045f*std::sin(6*bend+x);
        }
    }
}

void Field::draw(Size size, uint8_t *rgba, int stride) {
    const auto [w, h] = size;
    if (size_.width != w || size_.height != h) resize(size);
    const bool card = area_.width <= 0 || area_.height <= 0;
    const Area a = card ? Area{0, 0, 1, 1} : area_;
    const float ratio = (a.width*w) / (a.height*h);
    float time = elapsed_ * motionSpeed;
    std::array<Ripple, 2> ripples{};
    std::vector<Pulse> pulses;
    const Palette *colors = &surfColors;
    switch (kind_) {
        case Kind::Surf:
            time += 3.8f;
            break;
        case Kind::Brook: colors = &brookColors; time += 14.4f; break;
        case Kind::Pink: colors = &pinkColors; time += 6; break;
        case Kind::Notes: {
            colors = &noteColors;
            for (int i = 0; i < 2; ++i) {
                auto [strike, midi, age] = notes_[i];
                if (!playing_ || preview_) {
                    constexpr int pitches[] = {64, 71, 62, 69, 66};
                    const float t = (playing_ ? elapsed_ : 0) + 1.55f;
                    strike = int(t/5) + 1 - i;
                    midi = pitches[(strike+4)%5];
                    age = std::fmod(t, 5.f) + 5*i;
                } else if (!strike || age >= 9) {
                    continue;
                }
                const float propagation = playing_ ? age*motionSpeed : age;
                ripples[i] = {.49f + .255f*std::sin((strike-1)*2.39996f-.57f),
                              .55f - .312f*saturate((midi-62)/9.f),
                              .015f + .32f*(1-std::exp(-propagation*.37f)),
                              ease(saturate(age/.58f))*std::exp(-age*.35f)};
            }
            break;
        }
        case Kind::Groove:
            colors = &grooveColors;
            for (const auto &step : steps_) {
                const float age = std::fmod(beat_-step.at+cycle_*2, cycle_);
                if (age > 1.65f) continue;
                const float strength = ease(saturate(age/.13f)) * (.68f + signal_.drive*step.accent*1.35f);
                const float propagation = playing_ ? age*motionSpeed : age;
                pulses.push_back({.08f+.39f*propagation, step.body*strength*std::exp(-age*1.65f),
                                  step.click*strength*std::exp(-age*2.8f)});
            }
            break;
    }

    // Главный рисунок находится над управлением. За пределами этой зоны фон продолжается до краёв.
    for (int j = 0; j < h; ++j) {
        uint8_t *pixel = rgba + j*stride;
        const float y = ((j+.5f)/h - a.y) / a.height;
        // На карточке подпись лежит на самом рисунке, в плеере — сразу под ним.
        const float shade = card ? ease(saturate((y-.55f)/.36f)) : ease(saturate((y-.81f)/.28f));
        for (int i = 0; i < w; ++i, pixel += 4) {
            const int index = j*w+i;
            const float x = ((i+.5f)/w - a.x) / a.width;
            const Sample s{x, y, time, matte_[index], trace_[index]};
            float light = 0;
            switch (kind_) {
                case Kind::Surf: light = surf(s, tide_); break;
                case Kind::Brook: light = brook(s); break;
                case Kind::Pink: light = pink(s); break;
                case Kind::Notes: light = notes(s, ratio, ripples); break;
                case Kind::Groove: light = groove(s, pulses); break;
            }
            light *= 1 - .38f*shade;
            const auto &color = (*colors)[int(255*saturate(light)+.5f)];
            const float dust = grain[index & 65535] * (kind_ == Kind::Pink ? 12 : 4);
            for (int c = 0; c < 3; ++c) pixel[c] = std::clamp(color[c]+dust, 0.f, 255.f);
            pixel[3] = 255;
        }
    }
}

} // namespace lamp::material
