use serde::Serialize;

use crate::dsp::Resonance;
use crate::params::{ParamSet, ParamSpec};
use crate::scene::{RhythmSpec, RhythmStep, SceneError};

use super::LayerFrame;

pub const PARAMS: &[ParamSpec] = &[
    ParamSpec::new("level", 0.0, 1.0, 0.12, 0.25),
    ParamSpec::new("bpm", 24.0, 180.0, 64.0, 0.35),
    ParamSpec::new("accent", 0.0, 1.0, 0.3, 0.25),
    ParamSpec::new("bodyHz", 38.0, 240.0, 62.0, 0.0),
    ParamSpec::new("bodyDecay", 0.025, 0.24, 0.1, 0.0),
    ParamSpec::new("clickHz", 180.0, 1800.0, 510.0, 0.0),
    ParamSpec::new("clickDecay", 0.004, 0.09, 0.012, 0.0),
    ParamSpec::new("reverbSend", 0.0, 1.0, 0.0, 0.25),
];

const LEVEL: usize = 0;
const BPM: usize = 1;
const ACCENT: usize = 2;
const BODY_HZ: usize = 3;
const BODY_DECAY: usize = 4;
const CLICK_HZ: usize = 5;
const CLICK_DECAY: usize = 6;
const REVERB_SEND: usize = 7;

/// Место внутри цикла ритма: по нему картинка попадает в удары.
#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize)]
pub struct RhythmPosition {
    /// Доли от начала цикла.
    pub beat: f32,
    pub bpm: f32,
}

/// Повторяющийся рисунок из приглушённых ударов и коротких щелчков.
pub struct RhythmLayer {
    pub(super) params: ParamSet,
    steps: Vec<RhythmStep>,
    cycle_beats: f64,
    beat: f64,
    next_step: usize,
    body: [Resonance; 2],
    click: [Resonance; 2],
    sample_rate: f32,
}

impl RhythmLayer {
    pub fn new(params: ParamSet, spec: &RhythmSpec, owner: &str, sample_rate: f32) -> Result<Self, SceneError> {
        if !(0.5..=32.0).contains(&spec.cycle_beats) || !(1..=64).contains(&spec.steps.len()) {
            return Err(SceneError::invalid(format!(
                "{owner}: cycleBeats должно быть в диапазоне 0,5…32, число шагов — 1…64"
            )));
        }
        let mut prev = -1.0;
        for step in &spec.steps {
            if !(0.0..spec.cycle_beats).contains(&step.at) || step.at <= prev {
                return Err(SceneError::invalid(format!("{owner}: позиции шагов должны возрастать внутри цикла")));
            }
            if [step.body, step.click, step.accent].iter().any(|value| !(0.0..=1.0).contains(value)) {
                return Err(SceneError::invalid(format!("{owner}: body, click и accent должны быть в диапазоне 0…1")));
            }
            prev = step.at;
        }
        Ok(Self {
            params,
            steps: spec.steps.clone(),
            cycle_beats: f64::from(spec.cycle_beats),
            beat: 0.0,
            next_step: 0,
            body: [Resonance::default(); 2],
            click: [Resonance::default(); 2],
            sample_rate,
        })
    }

    #[inline]
    pub fn render(&mut self) -> LayerFrame {
        self.params.tick();
        while let Some(step) = self.steps.get(self.next_step) {
            if self.beat < f64::from(step.at) {
                break;
            }
            self.strike(*step);
            self.next_step += 1;
        }
        self.beat += f64::from(self.params.get(BPM)) / (60.0 * f64::from(self.sample_rate));
        if self.beat >= self.cycle_beats {
            // Последний шаг может быть ближе к границе цикла, чем один отсчёт.
            while let Some(step) = self.steps.get(self.next_step) {
                self.strike(*step);
                self.next_step += 1;
            }
            self.beat -= self.cycle_beats;
            self.next_step = 0;
        }
        let body = self.body[0].render() + self.body[1].render();
        let click = self.click[0].render();
        let overtone = self.click[1].render();
        let level = self.params.get(LEVEL);
        LayerFrame::with_send(
            (body + 0.92 * click + overtone) * level,
            (body + click + 0.82 * overtone) * level,
            self.params.get(REVERB_SEND),
        )
    }

    pub fn position(&self) -> RhythmPosition {
        RhythmPosition { beat: self.beat as f32, bpm: self.params.get(BPM) }
    }

    fn strike(&mut self, step: RhythmStep) {
        let accent = 1.0 + step.accent * self.params.get(ACCENT);
        let body_hz = self.params.get(BODY_HZ);
        let body_decay = self.params.get(BODY_DECAY);
        let click_hz = self.params.get(CLICK_HZ);
        let click_decay = self.params.get(CLICK_DECAY);
        if step.body > 0.0 {
            self.body[0].strike(body_hz, body_decay, step.body * accent, self.sample_rate);
            self.body[1].strike(body_hz * 1.86, body_decay * 0.42, step.body * accent * 0.29, self.sample_rate);
        }
        if step.click > 0.0 {
            self.click[0].strike(click_hz, click_decay, step.click * accent, self.sample_rate);
            self.click[1].strike(click_hz * 2.43, click_decay * 0.48, step.click * accent * 0.37, self.sample_rate);
        }
    }
}
