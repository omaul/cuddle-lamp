#include "MaterialField.h"

#include <algorithm>
#include <cmath>
#include <utility>

#include "MaterialShading.h"

namespace lamp::material {
namespace {

// Скорость течения и распространения волн. Время нот и фаза ритма остаются звуковыми.
constexpr float motionSpeed = .75f;

float square(float x) { return x * x; }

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

using Palette = std::array<Color, 256>;

Color getStop(int rgb) {
    return {float((rgb >> 16) & 255), float((rgb >> 8) & 255), float(rgb & 255)};
}

Palette fillPalette(const Color *stops) {
    Palette colors;
    for (int i = 0; i < 256; ++i) {
        const int stop = std::min(paletteStops - 2, i / 51);
        const Color a = stops[stop], b = stops[stop+1];
        const float t = i / 51.f - stop;
        colors[i] = {mix(a.r, b.r, t), mix(a.g, b.g, t), mix(a.b, b.b, t)};
    }
    return colors;
}

// Порядок как в Kind.
constexpr int stops[][paletteStops] = {
    {0x0e141f, 0x122c46, 0x1f516c, 0x538e9f, 0x99cdc9, 0xeee8d2},
    {0x0e1618, 0x112a2c, 0x1e4946, 0x347971, 0x82b3a0, 0xe6e2b9},
    {0x1b1019, 0x402034, 0x713349, 0xa95361, 0xe39189, 0xffdec0},
    {0x0e0e1b, 0x1d1b32, 0x353055, 0x665584, 0xb597b2, 0xffe8c7},
    {0x12161c, 0x202c35, 0x394e56, 0x647d7a, 0xb3a888, 0xf0cfa0},
};

} // namespace

static float noise(Grain, float x, float y) {
    const int i = std::floor(x), j = std::floor(y);
    const int l = i & 255, r = (i + 1) & 255, top = (j & 255) * 256, bottom = ((j + 1) & 255) * 256;
    const float u = ease(x - i), v = ease(y - j);
    return mix(mix(grain[top + l], grain[top + r], u), mix(grain[bottom + l], grain[bottom + r], u), v);
}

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

void Field::resize(Size grid) {
    if (size_.width == grid.width && size_.height == grid.height) return;
    size_ = grid;
    trace_.assign(grid.width*grid.height, 0);
    next_.resize(trace_.size());
    matte_.clear();
    hasTrace_ = false;
}

Frame Field::getFrame() const {
    const bool card = area_.width <= 0 || area_.height <= 0;
    const Area a = card ? Area{0, 0, 1, 1} : area_;
    Frame frame{};
    frame.left = a.x;
    frame.top = a.y;
    frame.width = a.width;
    frame.height = a.height;
    frame.ratio = (a.width*size_.width) / (a.height*size_.height);
    frame.time = elapsed_ * motionSpeed;
    frame.tide = tide_;
    frame.grain = kind_ == Kind::Pink ? 12 : 4;
    frame.kind = kind_;
    frame.isCard = card;
    std::transform(stops[int(kind_)], stops[int(kind_)] + paletteStops, frame.palette, getStop);
    switch (kind_) {
        case Kind::Surf: frame.time += 3.8f; break;
        case Kind::Brook: frame.time += 14.4f; break;
        case Kind::Pink: frame.time += 6; break;
        case Kind::Notes: {
            for (int i = 0; i < maxRipples; ++i) {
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
                frame.ripples[i] = {.49f + .255f*std::sin((strike-1)*2.39996f-.57f),
                              .55f - .312f*saturate((midi-62)/9.f),
                              .015f + .32f*(1-std::exp(-propagation*.37f)),
                              ease(saturate(age/.58f))*std::exp(-age*.35f)};
            }
            break;
        }
        case Kind::Groove:
            for (const auto &step : steps_) {
                const float age = std::fmod(beat_-step.at+cycle_*2, cycle_);
                if (age > 1.65f || frame.pulseCount == maxPulses) continue;
                const float strength = ease(saturate(age/.13f)) * (.68f + signal_.drive*step.accent*1.35f);
                const float propagation = playing_ ? age*motionSpeed : age;
                frame.pulses[frame.pulseCount++] = {.08f+.39f*propagation, step.body*strength*std::exp(-age*1.65f),
                                                    step.click*strength*std::exp(-age*2.8f)};
            }
            break;
    }
    return frame;
}

void Field::draw(Size size, uint8_t *rgba, int stride) {
    resize(size);
    const auto [w, h] = size;
    if (matte_.empty()) {
        const float unit = std::min(w, h);
        matte_.resize(w*h);
        for (int j = 0; j < h; ++j) {
            for (int i = 0; i < w; ++i) matte_[j*w+i] = getMatte(i/unit, j/unit);
        }
    }
    const Frame frame = getFrame();
    const Palette colors = fillPalette(frame.palette);
    for (int j = 0; j < h; ++j) {
        uint8_t *pixel = rgba + j*stride;
        const float y = ((j+.5f)/h - frame.top) / frame.height;
        for (int i = 0; i < w; ++i, pixel += 4) {
            const int index = j*w+i;
            const float x = ((i+.5f)/w - frame.left) / frame.width;
            const Sample s{x, y, frame.time, matte_[index], trace_[index]};
            const float light = getLight(Grain{}, kind_, s, false, frame);
            const Color color = colors[int(255*saturate(light)+.5f)];
            const float dust = grain[index & 65535] * frame.grain;
            pixel[0] = std::clamp(color.r+dust, 0.f, 255.f);
            pixel[1] = std::clamp(color.g+dust, 0.f, 255.f);
            pixel[2] = std::clamp(color.b+dust, 0.f, 255.f);
            pixel[3] = 255;
        }
    }
}

} // namespace lamp::material
