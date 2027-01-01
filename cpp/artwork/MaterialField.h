#pragma once

#include "MaterialFrame.h"
#include "TouchResponse.h"

#include <array>
#include <cstdint>
#include <string_view>
#include <vector>

namespace lamp::material {

struct Area {
    float x, y, width, height;
};

struct Signal {
    float rms;
    int strike, midi;
    float beat, bpm, drive;
};

struct Step {
    float at, body, click, accent;
};

struct Size {
    int width, height;
};

// Небольшая сетка, по которой растекается след касания. На Android это и размер самой картинки.
Size rasterSize(float width, float height, bool thumbnail);

class Field {
public:
    void configure(std::string_view scene, bool playing, bool motionAllowed, bool preview,
                   Area area, Signal signal, float latency = 0);
    void setPattern(float cycleBeats, std::vector<Step> steps);
    bool moving() const { return playing_ || hasTrace_ || touches_.active(); }
    void touch(uintptr_t id, float x, float y, bool down) {
        if (interactive_) touches_.update(id, x, y, down);
    }
    void cancelTouches() { touches_.clear(); }
    void resize(Size grid);
    void advance(float seconds);
    Frame getFrame() const;
    // След касания по сетке или nullptr, если его нет.
    const float *trace() const { return hasTrace_ ? trace_.data() : nullptr; }
    // Рисует кадр процессором в размере сетки.
    void draw(Size size, uint8_t *rgba, int stride);

private:
    struct Note {
        int strike = 0, midi = 0;
        float age = 0;
    };
    void advanceSurf(float dt);
    void deposit(float x, float y, float amount);
    void diffuse(float dt);

    Kind kind_ = Kind::Surf;
    bool playing_ = false, interactive_ = false, preview_ = false, hasTrace_ = false;
    Area area_{};
    Signal signal_{};
    double elapsed_ = 0;
    float tide_ = .04f, swell_ = tide_, waterLevel_ = tide_;
    std::array<Note, 2> notes_{};
    int lastStrike_ = 0;
    float beat_ = 0, cycle_ = 4;
    std::vector<Step> steps_;
    Size size_{};
    TouchResponse touches_;
    std::vector<float> matte_, trace_, next_;
};

} // namespace lamp::material
