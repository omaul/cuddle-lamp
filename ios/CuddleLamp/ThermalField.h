#pragma once

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <vector>

namespace lamp::thermal {

// Время задано в секундах, радиусы источников — в долях короткой стороны материала.
struct Material {
    float conductivity = 4.5f;
    float cooling = 0.19f;
    float touchPower = 1.8f;
    float touchRadius = 0.095f;
    float sourcePower = 0.34f;
    float pulseRate = 0.19f;
    float pulseDepth = 0.48f;
    int sourceCount = 6;
    float grain = 2.4f;
    float exposure = 1.32f;
    std::array<std::array<float, 3>, 6> palette = {{
        {17, 15, 17}, {43, 26, 26}, {96, 46, 32}, {163, 83, 43}, {222, 150, 77}, {255, 223, 157}
    }};
};

class Field {
public:
    Material material;
    int width = 0, height = 0;

    void resize(int columns, int rows) {
        if (width == columns && height == rows) return;
        width = columns;
        height = rows;
        heat.assign(width * height, 0);
        next.resize(heat.size());
        texture.resize(heat.size());
        structure.resize(heat.size());
        pixels.resize(4 * heat.size());
        uint32_t seed = 7949;
        for (size_t index = 0; index < heat.size(); ++index) {
            float x = static_cast<float>(index % width) / std::min(width, height);
            float y = static_cast<float>(index / width) / std::min(width, height);
            // Неоднородная толщина матового слоя остаётся на месте, пока тепло проходит сквозь него.
            float bend = 5 * y + 1.8f * std::sin(3.8f * x - 1.4f * y);
            structure[index] = 0.95f + 0.18f * std::sin(bend + 4.2f * x)
                + 0.11f * std::cos(2.6f * bend - 3.3f * x) + 0.045f * std::sin(6 * bend + x);
            seed = seed * 1664525u + 1013904223u;
            texture[index] = static_cast<float>(seed >> 16) / 32768 - 1;
        }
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

    const uint8_t *colors() {
        for (size_t index = 0; index < heat.size(); ++index) {
            float light = (0.11f + heat[index]) * structure[index] * material.exposure;
            float position = 5 * light / (1 + light);
            size_t stop = std::min<size_t>(4, static_cast<size_t>(position));
            for (int channel = 0; channel < 3; ++channel) {
                float dark = material.palette[stop][channel];
                float bright = material.palette[stop + 1][channel];
                pixels[4 * index + channel] = std::clamp(dark + (bright - dark) * (position - stop)
                    + material.grain * texture[index], 0.f, 255.f);
            }
            pixels[4 * index + 3] = 255;
        }
        return pixels.data();
    }

private:
    double time = 0;
    std::vector<float> heat, next, texture, structure;
    std::vector<uint8_t> pixels;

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
