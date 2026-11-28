use crate::dsp::{LowPass, OnePole, Phase, sine, smoothing_coefficient};
use crate::params::{ParamSet, ParamSpec};
use crate::rng::Rng;

use super::LayerFrame;

pub const PARAMS: &[ParamSpec] = &[
    ParamSpec::new("level", 0.0, 1.0, 0.05, 0.5),
    ParamSpec::new("cutoff", 20.0, 8000.0, 700.0, 1.0),
    ParamSpec::new("waveDepth", 0.0, 1.0, 0.0, 1.0),
    ParamSpec::new("waveRate", 0.005, 1.0, 0.08, 1.0),
    ParamSpec::new("reverbSend", 0.0, 1.0, 0.0, 0.5),
    ParamSpec::new("grain", 0.0, 1.0, 0.0, 0.5),
    ParamSpec::new("dropLevel", 0.0, 1.0, 0.0, 0.35),
    ParamSpec::new("dropRate", 0.0, 180.0, 0.0, 0.5),
];

const LEVEL: usize = 0;
const CUTOFF: usize = 1;
const WAVE_DEPTH: usize = 2;
const WAVE_RATE: usize = 3;
const REVERB_SEND: usize = 4;
const GRAIN: usize = 5;
const DROP_LEVEL: usize = 6;
const DROP_RATE: usize = 7;

const FILTER_RESONANCE: f32 = 0.707;
const BROWN_STEP: f32 = 0.02;
const BROWN_LEAK: f32 = 1.02;
/// Приводит коричневый шум к уровню, сопоставимому с остальными слоями.
const BROWN_GAIN: f32 = 3.5;

/// Фильтрованный шум с медленной волной, мелким зерном и отдельными каплями.
pub struct NoiseLayer {
    pub(super) params: ParamSet,
    rng: Rng,
    drop_rng: Rng,
    brown_left: f32,
    brown_right: f32,
    filter: LowPass,
    drops: Drops,
    wave_phase: Phase,
    sample_rate: f32,
}

impl NoiseLayer {
    pub fn new(params: ParamSet, rng: Rng, sample_rate: f32) -> Self {
        Self {
            params,
            drop_rng: rng.clone().fork(),
            rng,
            brown_left: 0.0,
            brown_right: 0.0,
            filter: LowPass::default(),
            drops: Drops::new(sample_rate),
            wave_phase: Phase::default(),
            sample_rate,
        }
    }

    #[inline]
    pub fn render(&mut self) -> LayerFrame {
        self.params.tick();
        let white_left = self.rng.bipolar();
        let white_right = self.rng.bipolar();
        self.brown_left = (self.brown_left + BROWN_STEP * white_left) / BROWN_LEAK;
        self.brown_right = (self.brown_right + BROWN_STEP * white_right) / BROWN_LEAK;

        let grain = self.params.get(GRAIN);
        self.filter.set(self.params.get(CUTOFF), FILTER_RESONANCE, self.sample_rate);
        let (left, right) = self.filter.process(
            self.brown_left * BROWN_GAIN + grain * white_left,
            self.brown_right * BROWN_GAIN + grain * white_right,
        );

        let wave = sine(self.wave_phase.advance(self.params.get(WAVE_RATE) / self.sample_rate));
        let gain = (self.params.get(LEVEL) + self.params.get(WAVE_DEPTH) * wave).max(0.0);
        let drop_rate = self.params.get(DROP_RATE);
        let drop_level = self.params.get(DROP_LEVEL);
        let (drop_left, drop_right) = if drop_rate > 0.0 {
            self.drops.render(white_left, white_right, drop_rate / self.sample_rate, &mut self.drop_rng)
        } else {
            (0.0, 0.0)
        };
        LayerFrame::with_send(
            (left + drop_left * drop_level) * gain,
            (right + drop_right * drop_level) * gain,
            self.params.get(REVERB_SEND),
        )
    }
}

struct Drops {
    attack: [f32; 2],
    tail: [f32; 2],
    band_low: [OnePole; 2],
    band_high: [OnePole; 2],
    attack_decay: f32,
    tail_decay: f32,
}

impl Drops {
    fn new(sample_rate: f32) -> Self {
        let mut low = OnePole::default();
        let mut high = OnePole::default();
        low.set_cutoff(950.0, sample_rate);
        high.set_cutoff(4650.0, sample_rate);
        Self {
            attack: [0.0; 2],
            tail: [0.0; 2],
            band_low: [low; 2],
            band_high: [high; 2],
            attack_decay: 1.0 - smoothing_coefficient(0.0007, sample_rate),
            tail_decay: 1.0 - smoothing_coefficient(0.012, sample_rate),
        }
    }

    #[inline]
    fn render(&mut self, white_left: f32, white_right: f32, probability: f32, rng: &mut Rng) -> (f32, f32) {
        if rng.chance(probability) {
            let strength = rng.range(0.55, 1.5);
            let pan = rng.next_f32();
            for (channel, gain) in [(0, 1.0 - pan), (1, pan)] {
                let impulse = strength * gain;
                self.attack[channel] += impulse;
                self.tail[channel] += impulse;
            }
        }
        let mut samples = [white_left, white_right];
        for (channel, sample) in samples.iter_mut().enumerate() {
            self.attack[channel] *= self.attack_decay;
            self.tail[channel] *= self.tail_decay;
            let band = self.band_high[channel].process(*sample) - self.band_low[channel].process(*sample);
            *sample = band * (self.tail[channel] - self.attack[channel]);
        }
        let [left, right] = samples;
        (left, right)
    }
}
