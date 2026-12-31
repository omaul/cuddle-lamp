//! Слои — строительные блоки сцены. Каждый слой объявляет таблицу параметров
//! и выдаёт по одному стерео-отсчёту сухого сигнала и посыла в реверберацию.

mod bells;
mod noise;
mod pad;
mod rhythm;
mod stroke;
mod tone;
mod wood_chimes;

use std::ops::AddAssign;

use crate::params::{ParamSet, ParamSpec};
use crate::rng::Rng;
use crate::scene::{Harmony, LayerSpec, SceneError};

use self::bells::BellsLayer;
pub use self::bells::{BellNote, VOICE_COUNT};
use self::noise::NoiseLayer;
use self::pad::PadLayer;
use self::rhythm::RhythmLayer;
pub use self::rhythm::RhythmPosition;
pub use self::stroke::StrokeEvent;
use self::stroke::StrokeLayer;
use self::tone::ToneLayer;
use self::wood_chimes::WoodChimesLayer;

pub use self::pad::MAX_CHORD_NOTES;

/// Один стерео-отсчёт: сухой сигнал и посыл в реверберацию.
#[derive(Clone, Copy, Debug, Default)]
pub struct LayerFrame {
    pub dry_left: f32,
    pub dry_right: f32,
    pub send_left: f32,
    pub send_right: f32,
}

impl LayerFrame {
    /// Собирает отсчёт из сухого сигнала и доли, которая уходит в реверберацию.
    #[inline]
    pub fn with_send(left: f32, right: f32, send_amount: f32) -> Self {
        Self { dry_left: left, dry_right: right, send_left: left * send_amount, send_right: right * send_amount }
    }

    #[inline]
    pub fn scaled(self, gain: f32) -> Self {
        Self {
            dry_left: self.dry_left * gain,
            dry_right: self.dry_right * gain,
            send_left: self.send_left * gain,
            send_right: self.send_right * gain,
        }
    }
}

impl AddAssign for LayerFrame {
    #[inline]
    fn add_assign(&mut self, other: Self) {
        self.dry_left += other.dry_left;
        self.dry_right += other.dry_right;
        self.send_left += other.send_left;
        self.send_right += other.send_right;
    }
}

#[expect(
    clippy::large_enum_variant,
    reason = "слои создаются один раз и лежат в Vec подряд, а Box добавил бы переход по указателю на каждом отсчёте"
)]
pub enum Layer {
    Pad(PadLayer),
    Noise(NoiseLayer),
    Bells(BellsLayer),
    Tone(ToneLayer),
    Stroke(StrokeLayer),
    Rhythm(RhythmLayer),
    WoodChimes(WoodChimesLayer),
}

impl Layer {
    /// Возвращает таблицу параметров слоя нужного типа.
    pub fn param_specs(spec: &LayerSpec) -> &'static [ParamSpec] {
        match spec {
            LayerSpec::Pad(_) => pad::PARAMS,
            LayerSpec::Noise(_) => noise::PARAMS,
            LayerSpec::Bells(_) => bells::PARAMS,
            LayerSpec::Tone(_) => tone::PARAMS,
            LayerSpec::Stroke(_) => stroke::PARAMS,
            LayerSpec::Rhythm(_) => rhythm::PARAMS,
            LayerSpec::WoodChimes(_) => wood_chimes::PARAMS,
        }
    }

    /// Создаёт слой по описанию из сцены. Выделяет память, поэтому вызывается вне аудиопотока.
    pub fn build(spec: &LayerSpec, rng: Rng, sample_rate: f32) -> Result<Self, SceneError> {
        let owner = format!("слой «{}»", spec.id());
        let params = ParamSet::new(Self::param_specs(spec), spec.params(), &owner, sample_rate)?;
        let layer = match spec {
            LayerSpec::Pad(_) => Self::Pad(PadLayer::new(params, rng, sample_rate)),
            LayerSpec::Noise(_) => Self::Noise(NoiseLayer::new(params, rng, sample_rate)),
            LayerSpec::Stroke(_) => Self::Stroke(StrokeLayer::new(params, rng, sample_rate)),
            LayerSpec::Tone(_) => Self::Tone(ToneLayer::new(params, sample_rate)),
            LayerSpec::Rhythm(spec) => Self::Rhythm(RhythmLayer::new(params, spec, &owner, sample_rate)?),
            LayerSpec::WoodChimes(_) => Self::WoodChimes(WoodChimesLayer::new(params, rng, sample_rate)),
            LayerSpec::Bells(bells_spec) => {
                if bells_spec.octaves.is_empty() {
                    return Err(SceneError::invalid(format!("{owner}: список octaves пуст")));
                }
                Self::Bells(BellsLayer::new(params, bells_spec.octaves.clone(), rng, sample_rate))
            }
        };
        Ok(layer)
    }

    pub fn params_mut(&mut self) -> &mut ParamSet {
        match self {
            Self::Pad(layer) => &mut layer.params,
            Self::Noise(layer) => &mut layer.params,
            Self::Bells(layer) => &mut layer.params,
            Self::Tone(layer) => &mut layer.params,
            Self::Stroke(layer) => &mut layer.params,
            Self::Rhythm(layer) => &mut layer.params,
            Self::WoodChimes(layer) => &mut layer.params,
        }
    }

    /// Сообщает слою о смене аккорда.
    pub fn start_chord(&mut self, chord: &[i32], harmony: &Harmony) {
        if let Self::Stroke(layer) = self {
            layer.tune(harmony.root + chord[0]);
        }
        if let Self::Pad(layer) = self {
            layer.start_chord(chord, harmony);
        }
    }

    pub fn handle_stroke(&mut self, id: u64, event: StrokeEvent) {
        if let Self::Stroke(layer) = self {
            layer.handle(id, event);
        }
    }

    pub fn release_strokes(&mut self) {
        if let Self::Stroke(layer) = self {
            layer.release();
        }
    }

    pub fn set_note_rate(&mut self, rate: f32, interval_scale: f32) {
        if let Self::Bells(layer) = self {
            layer.set_note_rate(rate, interval_scale);
        }
    }

    #[inline]
    pub fn render(&mut self, harmony: &Harmony) -> LayerFrame {
        match self {
            Self::Pad(layer) => layer.render(),
            Self::Noise(layer) => layer.render(),
            Self::Bells(layer) => layer.render(harmony),
            Self::Tone(layer) => layer.render(),
            Self::Stroke(layer) => layer.render(),
            Self::Rhythm(layer) => layer.render(),
            Self::WoodChimes(layer) => layer.render(harmony),
        }
    }
}
