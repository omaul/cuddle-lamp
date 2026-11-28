use std::f32::consts::{PI, TAU};

use crate::dsp::{OnePole, Resonance, Smoothed, pan_gains};
use crate::music::midi_to_hz;
use crate::params::{ParamSet, ParamSpec};
use crate::rng::Rng;
use crate::scene::Harmony;

use super::LayerFrame;

pub const PARAMS: &[ParamSpec] = &[
    ParamSpec::new("level", 0.0, 1.0, 0.18, 0.4),
    ParamSpec::new("gustStrength", 0.0, 1.0, 0.58, 0.45),
    ParamSpec::new("breezeLevel", 0.0, 1.0, 0.2, 0.3),
    ParamSpec::new("reverbSend", 0.0, 1.0, 0.12, 0.3),
];

const LEVEL: usize = 0;
const GUST_STRENGTH: usize = 1;
const BREEZE_LEVEL: usize = 2;
const REVERB_SEND: usize = 3;

const SIMULATION_RATE: f32 = 360.0;
const RESTITUTION: f32 = 0.33;
const MIN_AUDIBLE_SPEED: f32 = 0.045;
const TUBE_COUNT: usize = 5;
const MODES: [(f32, f32, f32); 4] = [(1.0, 0.046, 0.72), (2.57, 0.021, 0.53), (4.34, 0.009, 0.32), (6.12, 0.004, 0.17)];

/// Общий ветер раскачивает подвески, а удары возбуждают резонансы деревянных трубок.
pub struct WoodChimesLayer {
    pub(super) params: ParamSet,
    tubes: [Tube; TUBE_COUNT],
    wind: Wind,
    impact_rng: Rng,
    air_rng: Rng,
    air_low: [OnePole; 2],
    air_high: [OnePole; 2],
    breeze: Smoothed,
    contact: [f32; 2],
    contact_decay: f32,
    samples_to_step: u32,
    step_frames: u32,
    step_seconds: f32,
    sample_rate: f32,
}

impl WoodChimesLayer {
    pub fn new(params: ParamSet, mut rng: Rng, sample_rate: f32) -> Self {
        let step_frames = (sample_rate / SIMULATION_RATE).round().max(1.0) as u32;
        let mut air_low = OnePole::default();
        let mut air_high = OnePole::default();
        air_low.set_cutoff(260.0, sample_rate);
        air_high.set_cutoff(2_850.0, sample_rate);
        Self {
            params,
            tubes: [
                Tube::new(-0.156, 0.0, 0.310, 0.021, 0.64, 0.95),
                Tube::new(-0.074, 0.018, 0.245, 0.020, 0.79, 1.31),
                Tube::new(0.006, 0.033, 0.274, 0.022, 0.55, 1.40),
                Tube::new(0.081, 0.012, 0.209, 0.019, 0.74, 0.82),
                Tube::new(0.168, 0.038, 0.192, 0.018, 0.59, 1.06),
            ],
            impact_rng: rng.fork(),
            air_rng: rng.fork(),
            wind: Wind { rng, elapsed: 0.0, duration: 0.0, rest: 0.0, direction: 0.0, turbulence: 0.0 },
            air_low: [air_low; 2],
            air_high: [air_high; 2],
            breeze: Smoothed::new(0.0, 0.07, sample_rate),
            contact: [0.0; 2],
            contact_decay: (-1.0 / (0.0035 * sample_rate)).exp(),
            samples_to_step: 0,
            step_frames,
            step_seconds: step_frames as f32 / sample_rate,
            sample_rate,
        }
    }

    #[inline]
    pub fn render(&mut self, harmony: &Harmony) -> LayerFrame {
        self.params.tick();
        if self.samples_to_step == 0 {
            self.advance_mechanics(harmony);
            self.samples_to_step = self.step_frames;
        }
        self.samples_to_step -= 1;

        let air = self.breeze.next() * self.params.get(BREEZE_LEVEL);
        let mut samples = [0.0; 2];
        for (channel, sample) in samples.iter_mut().enumerate() {
            let white = self.air_rng.bipolar();
            let roughness = self.air_high[channel].process(white) - self.air_low[channel].process(white);
            *sample = roughness * (air + self.contact[channel]);
            let contact = self.contact[channel] * self.contact_decay;
            self.contact[channel] = if contact > 1e-7 { contact } else { 0.0 };
        }
        for tube in &mut self.tubes {
            let body = tube.modes.iter_mut().map(Resonance::render).sum::<f32>();
            samples[0] += body * tube.pan.0;
            samples[1] += body * tube.pan.1;
        }
        let level = self.params.get(LEVEL);
        LayerFrame::with_send(samples[0] * level, samples[1] * level, self.params.get(REVERB_SEND))
    }

    fn advance_mechanics(&mut self, harmony: &Harmony) {
        let (force, envelope) = self.wind.advance(self.step_seconds);
        let strength = self.params.get(GUST_STRENGTH);
        self.breeze.set_target(0.13 + 0.72 * envelope * (0.35 + 0.65 * strength));
        for tube in &mut self.tubes {
            let acceleration =
                force * strength * tube.drag - tube.spring * (tube.position - tube.anchor) - 0.97 * tube.velocity;
            tube.velocity += acceleration * self.step_seconds;
            tube.position += tube.velocity * self.step_seconds;
        }

        for index in 1..TUBE_COUNT {
            let (left, right) = self.tubes.split_at_mut(index);
            let (left, right) = (&mut left[index - 1], &mut right[0]);
            let speed = left.collide(right);
            if speed < MIN_AUDIBLE_SPEED {
                continue;
            }
            let top = left.top.max(right.top);
            let bottom = (left.top + left.length).min(right.top + right.length);
            let height = self.impact_rng.range(top + 0.13 * (bottom - top), top + 0.92 * (bottom - top));
            let impact = speed / (speed + 0.62);
            let base_frequency = midi_to_hz(harmony.root as f32);
            left.strike(impact, height, base_frequency, self.sample_rate);
            right.strike(impact * 0.88, height, base_frequency, self.sample_rate);
            self.contact[0] = (self.contact[0] + 0.62 * impact * (left.pan.0 + right.pan.0)).min(1.0);
            self.contact[1] = (self.contact[1] + 0.62 * impact * (left.pan.1 + right.pan.1)).min(1.0);
        }
    }
}

struct Wind {
    rng: Rng,
    elapsed: f32,
    duration: f32,
    rest: f32,
    direction: f32,
    turbulence: f32,
}

impl Wind {
    fn advance(&mut self, step: f32) -> (f32, f32) {
        if self.elapsed >= self.duration + self.rest {
            self.elapsed = 0.0;
            self.duration = self.rng.range(0.85, 2.55);
            self.rest = self.rng.range(0.55, 2.95);
            let sign = if self.rng.chance(0.5) { -1.0 } else { 1.0 };
            self.direction = sign * self.rng.range(3.4, 6.2);
        }
        let phase = (self.elapsed / self.duration).min(1.0);
        let envelope = (PI * phase).sin().powi(2);
        self.turbulence += 0.14 * (self.rng.bipolar() - self.turbulence);
        self.elapsed += step;
        (self.direction * envelope * (1.0 + 0.34 * self.turbulence), envelope)
    }
}

struct Tube {
    anchor: f32,
    top: f32,
    length: f32,
    radius: f32,
    mass: f32,
    spring: f32,
    drag: f32,
    position: f32,
    velocity: f32,
    pan: (f32, f32),
    modes: [Resonance; MODES.len()],
}

impl Tube {
    fn new(anchor: f32, top: f32, length: f32, radius: f32, swing_hz: f32, drag: f32) -> Self {
        Self {
            anchor,
            top,
            length,
            radius,
            mass: length * (radius / 0.02),
            spring: (TAU * swing_hz).powi(2),
            drag,
            position: anchor,
            velocity: 0.0,
            pan: pan_gains(anchor * 4.8),
            modes: [Resonance::default(); MODES.len()],
        }
    }

    fn collide(&mut self, right: &mut Self) -> f32 {
        let overlap = self.radius + right.radius - (right.position - self.position);
        if overlap <= 0.0 {
            return 0.0;
        }
        let left_share = right.mass / (self.mass + right.mass);
        let right_share = 1.0 - left_share;
        self.position -= overlap * left_share;
        right.position += overlap * right_share;
        let speed = (self.velocity - right.velocity).max(0.0);
        self.velocity -= (1.0 + RESTITUTION) * speed * left_share;
        right.velocity += (1.0 + RESTITUTION) * speed * right_share;
        speed
    }

    fn strike(&mut self, impact: f32, height: f32, base_frequency: f32, sample_rate: f32) {
        let position = (height - self.top) / self.length;
        let frequency = base_frequency * 0.274 / self.length;
        for (index, (mode, (ratio, decay, strength))) in self.modes.iter_mut().zip(MODES).enumerate() {
            let shape = (PI * (index + 1) as f32 * position).sin();
            let hardness = if index == 0 { 1.0 } else { 0.27 + 0.73 * impact };
            mode.strike(
                frequency * ratio,
                decay * self.length / 0.274,
                impact * shape * strength * hardness,
                sample_rate,
            );
        }
    }
}
