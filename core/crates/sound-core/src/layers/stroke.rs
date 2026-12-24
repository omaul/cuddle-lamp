use crate::dsp::{Phase, decay_coefficient, sine, smoothing_coefficient};
use crate::music::midi_to_hz;
use crate::params::{ParamSet, ParamSpec};
use crate::rng::Rng;

use super::LayerFrame;

pub const PARAMS: &[ParamSpec] = &[ParamSpec::new("level", 0.0, 0.4, 0.085, 0.05)];

const LEVEL: usize = 0;

const VOICE_COUNT: usize = 12;
const KNOTS: usize = 64;

/// Обе координаты выражены в ширинах поверхности, чтобы вертикаль и горизонталь имели один масштаб.
#[derive(Clone, Copy)]
pub enum StrokeEvent {
    Begin { x: f32, y: f32 },
    Move { x: f32, y: f32 },
    End,
    Cancel,
}

#[derive(Clone, Copy, Default)]
struct Knot {
    distance: f32,
    x: f32,
    bend: f32,
}

#[derive(Clone, Default, Copy, PartialEq)]
enum Stage {
    #[default]
    Idle,
    Drawing,
    Echo,
    Release,
}

struct Voice {
    id: u64,
    stage: Stage,
    path: [Knot; KNOTS],
    count: usize,
    spacing: f32,
    last: [f32; 2],
    direction: [f32; 2],
    length: f32,
    cursor: f32,
    segment: usize,
    excitation: f32,
    gain: f32,
    pan: f32,
    bend: f32,
    noise: f32,
    phase: Phase,
}

impl Default for Voice {
    fn default() -> Self {
        Self {
            id: 0,
            stage: Stage::Idle,
            path: [Knot::default(); KNOTS],
            count: 1,
            spacing: 0.009,
            last: [0.0; 2],
            direction: [0.0; 2],
            length: 0.0,
            cursor: 0.0,
            segment: 1,
            excitation: 0.0,
            gain: 0.0,
            pan: 0.5,
            bend: 0.0,
            noise: 0.0,
            phase: Phase::default(),
        }
    }
}

impl Voice {
    fn trace(&mut self, x: f32, y: f32) {
        let dx = x - self.last[0];
        let dy = y - self.last[1];
        let distance = dx.hypot(dy);
        if distance < 0.002 {
            return;
        }
        let direction = [dx / distance, dy / distance];
        let bend = if self.length == 0.0 {
            0.0
        } else {
            let cross = direction[0] * self.direction[1] - direction[1] * self.direction[0];
            let dot = direction[0] * self.direction[0] + direction[1] * self.direction[1];
            cross.atan2(dot).abs()
        };
        self.bend = (self.bend * (-distance * 15.0).exp() + bend).min(1.0);
        self.length += distance;
        self.last = [x, y];
        self.direction = direction;
        self.excitation = (self.excitation + 9.0 * distance).min(0.65);
        // Храним длину дуги даже при прореживании длинного следа. Последняя точка всегда под пальцем.
        if self.count == KNOTS {
            for index in 1..KNOTS / 2 {
                self.path[index] = self.path[2 * index];
            }
            self.path[KNOTS / 2] = self.path[KNOTS - 1];
            self.count = KNOTS / 2 + 1;
            self.spacing *= 2.0;
        }
        if self.count == 1 || self.path[self.count - 1].distance - self.path[self.count - 2].distance >= self.spacing {
            self.count += 1;
        }
        self.path[self.count - 1] = Knot { distance: self.length, x, bend: self.bend };
    }
}

pub struct StrokeLayer {
    pub(super) params: ParamSet,
    voices: Box<[Voice; VOICE_COUNT]>,
    rng: Rng,
    sample_rate: f32,
    glide: f32,
    motion_decay: f32,
    noise_mix: f32,
    increment: f32,
}

impl StrokeLayer {
    pub fn new(params: ParamSet, rng: Rng, sample_rate: f32) -> Self {
        Self {
            params,
            rng,
            sample_rate,
            voices: Box::default(),
            glide: smoothing_coefficient(0.015, sample_rate),
            motion_decay: decay_coefficient(0.09, sample_rate),
            noise_mix: smoothing_coefficient(0.00015, sample_rate),
            increment: 0.0,
        }
    }

    pub(super) fn tune(&mut self, note: i32) {
        self.increment = (midi_to_hz(note as f32 + 12.0) / self.sample_rate).min(0.13);
    }

    pub(super) fn release(&mut self) {
        for voice in self.voices.iter_mut().filter(|v| v.stage != Stage::Idle) {
            voice.stage = Stage::Release;
        }
    }

    pub(super) fn handle(&mut self, id: u64, event: StrokeEvent) {
        if let StrokeEvent::Begin { x, y } = event {
            let Some(voice) = self.voices.iter_mut().min_by(|a, b| {
                let priority = |v: &Voice| match v.stage {
                    _ if v.id == id => 0,
                    Stage::Idle => 1,
                    Stage::Drawing => 3,
                    _ => 2,
                };
                priority(a).cmp(&priority(b)).then_with(|| a.gain.total_cmp(&b.gain))
            }) else {
                return;
            };
            *voice = Voice { id, stage: Stage::Drawing, last: [x, y], pan: x, ..Default::default() };
            voice.path[0].x = x;
            return;
        }
        let Some(voice) = self.voices.iter_mut().find(|v| v.id == id && v.stage == Stage::Drawing) else { return };
        match event {
            StrokeEvent::Move { x, y } => voice.trace(x, y),
            StrokeEvent::End if voice.length >= 0.009 => voice.stage = Stage::Echo,
            _ => voice.stage = Stage::Release,
        }
    }

    #[inline]
    pub fn render(&mut self) -> LayerFrame {
        self.params.tick();
        let mut left = 0.0;
        let mut right = 0.0;
        for voice in self.voices.iter_mut().filter(|v| v.stage != Stage::Idle) {
            let (target, pan, bend) = match voice.stage {
                Stage::Drawing => {
                    voice.excitation *= self.motion_decay;
                    (voice.excitation, voice.last[0], voice.bend)
                }
                Stage::Echo => {
                    // Половина ширины экрана в секунду, в том числе на обратном участке петли.
                    voice.cursor += 0.52 / self.sample_rate;
                    while voice.segment + 1 < voice.count && voice.cursor > voice.path[voice.segment].distance {
                        voice.segment += 1;
                    }
                    let a = voice.path[voice.segment - 1];
                    let b = voice.path[voice.segment];
                    let mix = ((voice.cursor - a.distance) / (b.distance - a.distance)).clamp(0.0, 1.0);
                    let remaining = (voice.length - voice.cursor).max(0.0);
                    if remaining == 0.0 {
                        voice.stage = Stage::Release;
                    }
                    (0.64 * (remaining / 0.06).min(1.0), a.x + mix * (b.x - a.x), a.bend + mix * (b.bend - a.bend))
                }
                _ => (0.0, voice.pan, voice.bend),
            };
            voice.gain += self.glide * (target - voice.gain);
            if voice.gain < 0.00001 && target < 0.00001 {
                if voice.stage == Stage::Release {
                    voice.stage = Stage::Idle;
                }
                continue;
            }
            voice.pan += self.glide * (pan - voice.pan);
            let white = self.rng.bipolar();
            voice.noise += self.noise_mix * (white - voice.noise);
            let phase = voice.phase.advance(self.increment);
            let body = if voice.stage == Stage::Drawing { 0.10 } else { 0.28 };
            let sample =
                voice.gain * (1.4 * voice.noise + body * sine(phase) + (0.025 + 0.22 * bend) * sine(phase * 3.0));
            left += sample * (1.0 - 0.76 * voice.pan);
            right += sample * (0.24 + 0.76 * voice.pan);
        }
        LayerFrame::with_send(left, right, 0.24).scaled(self.params.get(LEVEL))
    }
}
