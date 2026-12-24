use std::f32::consts::TAU;

use super::smoother::decay_coefficient;

/// Фаза генератора в долях периода, от 0 до 1.
#[derive(Clone, Copy, Debug, Default)]
pub struct Phase {
    value: f32,
}

impl Phase {
    pub fn new(value: f32) -> Self {
        Self { value: value.rem_euclid(1.0) }
    }

    /// Сдвигает фазу на `increment` (частота, делённая на частоту дискретизации)
    /// и возвращает фазу до сдвига.
    #[inline]
    pub fn advance(&mut self, increment: f32) -> f32 {
        let current = self.value;
        self.value += increment;
        if self.value >= 1.0 {
            self.value -= 1.0;
        }
        current
    }
}

/// Затухающий резонанс с накоплением соседних ударов.
#[derive(Clone, Copy, Default)]
pub struct Resonance {
    real: f32,
    imaginary: f32,
    rotation_cos: f32,
    rotation_sin: f32,
}

impl Resonance {
    pub fn strike(&mut self, frequency: f32, decay: f32, level: f32, rate: f32) {
        let angle = TAU * (frequency / rate).min(0.45);
        let (sin, cos) = angle.sin_cos();
        let damping = decay_coefficient(decay, rate);
        self.rotation_cos = cos * damping;
        self.rotation_sin = sin * damping;
        self.real += level;
    }

    #[inline]
    pub fn render(&mut self) -> f32 {
        let output = self.imaginary;
        if self.real.abs() + output.abs() < 1e-7 {
            self.real = 0.0;
            self.imaginary = 0.0;
            return 0.0;
        }
        self.imaginary = self.rotation_sin * self.real + self.rotation_cos * output;
        self.real = self.rotation_cos * self.real - self.rotation_sin * output;
        output
    }
}

#[inline]
pub fn sine(phase: f32) -> f32 {
    (phase * TAU).sin()
}

/// Пила с поправкой PolyBLEP на скачке, чтобы высокие гармоники не заворачивались в слышимые призвуки.
#[inline]
pub fn saw_polyblep(phase: f32, increment: f32) -> f32 {
    2.0 * phase - 1.0 - polyblep(phase, increment)
}

#[inline]
pub fn triangle(phase: f32) -> f32 {
    1.0 - 4.0 * (phase - 0.5).abs()
}

#[inline]
fn polyblep(phase: f32, increment: f32) -> f32 {
    if phase < increment {
        let position = phase / increment;
        return position + position - position * position - 1.0;
    }
    if phase > 1.0 - increment {
        let position = (phase - 1.0) / increment;
        return position * position + position + position + 1.0;
    }
    0.0
}
