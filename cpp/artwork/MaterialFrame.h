#pragma once

// Всё, что нужно для одного кадра. Эти структуры читают и C++, и шейдер Metal, поэтому в них только float и int.

namespace lamp { namespace material {

enum class Kind : int { Surf, Brook, Pink, Notes, Groove };

struct Color {
    float r, g, b;
};

struct Ripple {
    float x, y, radius, level;
};

struct Pulse {
    float radius, body, click;
};

enum : int { paletteStops = 6, maxRipples = 2, maxPulses = 16 };

struct Frame {
    // Зона главного рисунка в долях холста и отношение её сторон.
    float left, top, width, height, ratio;
    float time, tide, grain;
    Kind kind;
    int isCard, pulseCount;
    Ripple ripples[maxRipples];
    Pulse pulses[maxPulses];
    Color palette[paletteStops];
};

struct ThermalFrame {
    float exposure, grain;
    Color palette[paletteStops];
};

} } // namespace lamp::material
