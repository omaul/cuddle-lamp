// c++ -std=c++20 -O2 cpp/artwork/{MaterialField.cpp,tests/MaterialFieldTest.cpp} -o /tmp/material-test && /tmp/material-test
#include "../MaterialField.h"

#include <cassert>

using namespace lamp::material;

namespace {
constexpr Size size{48, 80};
constexpr int stride = size.width * 4 + 8;

std::vector<uint8_t> frame(Field &field) {
    std::vector<uint8_t> pixels(size.height * stride);
    field.draw(size, pixels.data(), stride);
    for (int j = 0; j < size.height; ++j) {
        assert(pixels[j*stride + size.width*4 - 1] == 255);
        assert(pixels[j*stride + size.width*4] == 0);
    }
    return pixels;
}

void advance(Field &field, int frames = 30) {
    for (int i = 0; i < frames; ++i) field.advance(1.f/30);
}

void testPauseAndTouch() {
    for (auto scene : {"surf", "brook", "pink-noise", "sparse-notes", "groove"}) {
        Field field;
        field.configure(scene, false, true, true, {}, {});
        const auto still = frame(field);
        advance(field);
        assert(!field.moving() && frame(field) == still);
        field.touch(1, .5f, .4f, true);
        field.touch(1, .5f, .4f, false);
        assert(field.moving() && frame(field) == still);
        advance(field, 5);
        assert(frame(field) != still);
        advance(field, 360);
        assert(!field.moving() && frame(field) == still);
        field.configure(scene, true, false, true, {}, {});
        field.touch(1, .5f, .4f, true);
        advance(field);
        assert(!field.moving() && frame(field) == still);
        field.configure(scene, true, true, true, {}, {});
        advance(field);
        assert(field.moving() && frame(field) != still);
    }
}

void testTouchResponse() {
    lamp::TouchResponse touches;
    float total = 0;
    auto add = [&](float, float, float amount) { total += amount; };
    // Успели отпустить до первого кадра. След всё равно проявляется постепенно.
    touches.update(1, .5f, .5f, true);
    touches.update(1, .5f, .5f, false);
    touches.advance(1.f/30, 120, 240, .7f, add);
    const float firstFrame = total;
    for (int i = 0; i < 6; ++i) touches.advance(1.f/30, 120, 240, .7f, add);
    assert(firstFrame > 0 && firstFrame < total / 5 && !touches.active());

    // Небольшое дрожание на длинной стороне экрана не должно усиливать нагрев.
    auto drag = [](float offset, int eventsPerFrame, float holdPower) {
        lamp::TouchResponse response;
        response.update(1, .5f, .3f, true);
        float amount = 0;
        for (int frame = 0; frame < 15; ++frame) {
            const float y = .3f + offset * (frame + 1) / 15;
            for (int event = 0; event < eventsPerFrame; ++event) response.update(1, .5f, y, true);
            response.advance(1.f/30, 120, 240, holdPower, [&](float, float, float value) { amount += value; });
        }
        return amount;
    };
    for (float power : {.18f, .7f}) {
        const float held = drag(0, 1, power);
        assert(held > total);
        assert(drag(.004f, 4, power) == held);
        assert(drag(.02f, 1, power) > held);
        assert(drag(.02f, 1, power) < held * 1.15f);
        assert(drag(.16f, 1, power) > held * 2);
        assert(drag(.16f, 1, power) == drag(.16f, 4, power));
    }

    touches.update(1, .1f, .5f, true);
    touches.update(2, .9f, .5f, true);
    touches.update(1, .1f, .5f, false);
    for (int i = 0; i < 10; ++i) touches.advance(1.f/30, 120, 240, .18f, add);
    assert(touches.active());
    touches.clear();
    assert(!touches.active());
}

void testNotes() {
    Field field, silence;
    const Signal note{.strike = 4, .midi = 69};
    auto play = [](Field &f, Signal s) { f.configure("sparse-notes", true, true, false, {}, s); };
    play(field, note);
    play(silence, {});
    advance(field);
    advance(silence);
    assert(frame(field) != frame(silence));
    // Тот же удар при следующем опросе не начинает круг с нуля.
    const auto ringing = frame(field);
    play(field, note);
    assert(frame(field) == ringing);
    field.configure("sparse-notes", false, true, false, {}, {});
    play(field, note);
    advance(field);
    advance(silence);
    assert(frame(field) == frame(silence));
    // Повтор той же высоты с новым номером даёт новый круг.
    play(field, {.strike = 5, .midi = 69});
    advance(field);
    advance(silence);
    assert(frame(field) != frame(silence));
}

void testSurf() {
    Field water;
    water.configure("surf", false, true, false, {}, {});
    const auto still = frame(water);
    water.configure("surf", true, true, false, {}, {.rms = .03f});
    assert(frame(water) == still);
    advance(water, 120);
    const auto low = frame(water);
    assert(low != still);
    water.configure("surf", false, true, false, {}, {});
    advance(water);
    assert(frame(water) == low);

    // Сравниваем два одинаковых фона. Один замер громкости почти не смещает
    // кромку, а если громкость держится, волна заметно набегает.
    Field wave = water;
    water.configure("surf", true, true, false, {}, {.rms = .03f});
    wave.configure("surf", true, true, false, {}, {.rms = .135f});
    auto difference = [&](int frames) {
        advance(water, frames);
        advance(wave, frames);
        const auto a = frame(water), b = frame(wave);
        int delta = 0;
        for (size_t i = 0; i < a.size(); ++i) delta += std::abs(int(a[i]) - b[i]);
        return delta;
    };
    const int first = difference(4);
    assert(difference(26) > first * 10);

    // На громкой волне светлая кромка пены должна быть выше, чем на тихой.
    auto crestY = [](Field &field) {
        const auto pixels = frame(field);
        int sum = 0, count = 0;
        for (int y = 0; y < size.height; ++y) {
            for (int x = 0; x < size.width; ++x) {
                if (pixels[y*stride + x*4 + 1] > 160) {
                    sum += y;
                    ++count;
                }
            }
        }
        assert(count > 0);
        return float(sum) / count;
    };
    advance(wave, 90);
    advance(water, 90);
    assert(crestY(wave) < crestY(water));
}

void testGroove() {
    Field groove;
    auto beat = [&](float position, float drive) {
        groove.configure("groove", true, true, false, {}, {.beat = position, .bpm = 70, .drive = drive});
        return frame(groove);
    };
    const auto background = beat(.25f, 0);
    groove.setPattern(4, {{0, .9f, .1f, 1}});
    const auto pulse = beat(.25f, 0);
    assert(pulse != background);
    assert(pulse != beat(.25f, 1));
    assert(pulse == beat(4.25f, 0));
    advance(groove, 5);
    assert(frame(groove) != pulse);
}
} // namespace

int main() {
    testPauseAndTouch();
    testTouchResponse();
    testNotes();
    testSurf();
    testGroove();
}
