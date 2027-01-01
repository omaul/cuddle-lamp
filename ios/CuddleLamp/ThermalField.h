#pragma once

#include "../../cpp/artwork/MaterialFrame.h"

#include <algorithm>
#include <cmath>
#include <vector>

namespace lamp::thermal {

// Время задано в секундах, радиусы источников — в долях короткой стороны материала.
struct Material {
    float conductivity = 4.5f;
    float cooling = 0.19f;
    float touchPower = 1.8f;
    float touchRadius = 0.15f;
    float sourcePower = 0.34f;
    float pulseRate = 0.19f;
    float pulseDepth = 0.48f;
    int sourceCount = 6;
    float grain = 2.4f;
    float exposure = 1.32f;
    lamp::material::Color palette[lamp::material::paletteStops] = {
        {17, 15, 17}, {43, 26, 26}, {96, 46, 32}, {163, 83, 43}, {222, 150, 77}, {255, 223, 157}
    };
};

class Field {
public:
    Material material;
    int width = 0, height = 0;
    std::vector<float> heat;

    void resize(int columns, int rows) {
        if (width == columns && height == rows) return;
        width = columns;
        height = rows;
        heat.assign(width * height, 0);
        next.resize(heat.size());
        addInternalSources(1 / material.cooling);
    }

    void addTouch(float x, float y, float duration) {
        addSource(x, y, material.touchRadius, 1, 0, duration * material.touchPower);
    }

    void addResonance(int midi) {
        addSource(0.5 + 0.42 * std::sin(midi * 4.1), 0.5 + 0.42 * std::cos(midi * 2.3),
                  0.12, 1.35, 0.3, 0.32);
    }

    void advance(float elapsed) {
        if (heat.empty() || elapsed <= 0) return;
        time += elapsed;
        addInternalSources(elapsed);
        // Ограничиваем шаг явной диффузии для устойчивости при редких кадрах.
        int steps = std::max(1, static_cast<int>(std::ceil(material.conductivity * elapsed / 0.24f)));
        float spread = material.conductivity * elapsed / steps;
        float retention = std::exp(-material.cooling * elapsed / steps);
        for (int step = 0; step < steps; ++step) {
            for (int y = 0; y < height; ++y) {
                for (int x = 0; x < width; ++x) {
                    int index = y * width + x;
                    float neighbors = heat[index - (x > 0)] + heat[index + (x + 1 < width)]
                        + heat[index - (y > 0 ? width : 0)] + heat[index + (y + 1 < height ? width : 0)];
                    next[index] = retention * (heat[index] + spread * (neighbors - 4 * heat[index]));
                }
            }
            heat.swap(next);
        }
    }

    lamp::material::ThermalFrame getFrame() const {
        lamp::material::ThermalFrame frame{material.exposure, material.grain};
        std::copy(std::begin(material.palette), std::end(material.palette), frame.palette);
        return frame;
    }

private:
    double time = 0;
    std::vector<float> next;

    void addInternalSources(float duration) {
        for (int source = 0; source < material.sourceCount; ++source) {
            double phase = source * 2.39996;
            double drift = time * (0.036 + source * 0.0043);
            float x = 0.48 + 0.46 * std::sin(drift + phase - 0.8);
            float y = 0.50 + 0.47 * std::cos(drift * 0.73 + phase * 0.87 + 1.3);
            double wave = std::sin(time * material.pulseRate * (1 + source * 0.13) + phase);
            float pulse = 1 + material.pulseDepth * wave;
            bool small = source % 3 == 2;
            float radius = small ? 0.14f : 0.53f;
            float power = small ? std::pow(0.5 + 0.5 * wave, 3) : pulse;
            addSource(x, y, radius, 1.35, 1.1 * std::cos(phase + drift), duration * material.sourcePower * power);
        }
    }

    void addSource(float x, float y, float radius, float stretch, float tilt, float amount) {
        if (heat.empty()) return;
        float cx = x * (width - 1), cy = y * (height - 1);
        float ry = radius * std::min(width, height), rx = ry * stretch;
        float extent = rx + std::abs(tilt) * ry;
        int left = std::max(0, static_cast<int>(std::floor(cx - extent)));
        int right = std::min(width - 1, static_cast<int>(std::ceil(cx + extent)));
        int top = std::max(0, static_cast<int>(std::floor(cy - ry)));
        int bottom = std::min(height - 1, static_cast<int>(std::ceil(cy + ry)));
        for (int row = top; row <= bottom; ++row) {
            float dy = (row - cy) / ry;
            for (int column = left; column <= right; ++column) {
                float dx = (column - cx - tilt * (row - cy)) / rx;
                float weight = std::max(0.f, 1 - dx * dx - dy * dy);
                heat[row * width + column] += amount * weight * weight;
            }
        }
    }
};

}
