#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

namespace lamp {

// События пальца задают только цель. След нарастает по времени и пройденному пути,
// поэтому частые события одного и того же жеста не усиливают нажатие.
class TouchResponse {
public:
    bool active() const { return !fingers_.empty(); }
    void clear() { fingers_.clear(); }

    void update(uintptr_t id, float x, float y, bool down) {
        for (auto &finger : fingers_) {
            if (finger.id != id || !finger.down) continue;
            finger.targetX = x;
            finger.targetY = y;
            finger.down = down;
            return;
        }
        if (down) fingers_.push_back({id, x, y, x, y});
    }

    template <class Deposit>
    void advance(float dt, int width, int height, float holdPower, Deposit deposit) {
        if (!active() || dt <= 0 || !width || !height) return;
        const float unit = std::min(width, height);
        const float follow = 1 - std::exp(-dt / .075f);
        for (auto &finger : fingers_) {
            const float dx = finger.targetX - finger.x, dy = finger.targetY - finger.y;
            const float distance = std::hypot(dx * width, dy * height) / unit;
            // Первые ~3 точки на телефоне поглощают дрожание. Медленный сдвиг постепенно
            // подхватывает материал, быстрый жест оставляет непрерывную полосу.
            const float travel = std::max(0.f, distance - .009f) * follow;
            const float fraction = distance > 0 ? travel / distance : 0;
            const float stroke = travel * (.35f + 2.25f * smooth(travel / (dt * .48f)));

            // Даже короткое касание раскрывается за 160 мс. Удержание добавляет тепло постепенно.
            const float tap = .13f * (smooth((finger.age + dt) / .16f) - smooth(finger.age / .16f));
            const float hold = finger.down ? holdPower * dt * smooth((finger.age - .1f) / .4f) : 0;
            const int count = std::max(1, int(std::ceil(travel / .03f)));
            const float amount = (tap + hold + stroke) / count;
            for (int i = 0; i < count && amount > 0; ++i) {
                const float t = fraction * (i + .5f) / count;
                deposit(finger.x + dx * t, finger.y + dy * t, amount);
            }
            finger.x += dx * fraction;
            finger.y += dy * fraction;
            finger.age += dt;
            if (!finger.down) finger.released += dt;
        }
        std::erase_if(fingers_, [](const Finger &finger) { return finger.released >= .18f; });
    }

private:
    struct Finger {
        uintptr_t id;
        float x, y, targetX, targetY;
        float age = 0, released = 0;
        bool down = true;
    };

    static float smooth(float value) {
        const float t = std::clamp(value, 0.f, 1.f);
        return t * t * (3 - 2 * t);
    }

    std::vector<Finger> fingers_;
};

} // namespace lamp
