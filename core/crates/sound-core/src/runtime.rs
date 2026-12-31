use std::collections::HashSet;

use crate::layers::{BellNote, Layer, LayerFrame, MAX_CHORD_NOTES, RhythmPosition};
use crate::music::Conductor;
use crate::params::{ParamSet, ParamSpec, find_param};
use crate::rng::Rng;
use crate::scene::{Curve, Harmony, LayerSpec, Scene, SceneError};
use crate::session::{SceneAutomation, StageSound};

/// Параметры сцены целиком. В ручках адресуются как «scene.параметр».
pub const SCENE_PARAMS: &[ParamSpec] = &[
    ParamSpec::new("gain", 0.0, 4.0, 1.0, 0.5),
    ParamSpec::new("reverbDecay", 0.3, 20.0, 4.0, 0.0),
    ParamSpec::new("reverbDamping", 0.0, 1.0, 0.4, 0.0),
    ParamSpec::new("reverbLevel", 0.0, 2.0, 0.5, 0.0),
];

const GAIN: usize = 0;
const REVERB_DECAY: usize = 1;
const REVERB_DAMPING: usize = 2;
const REVERB_LEVEL: usize = 3;

/// Имя, под которым в адресах параметров записана сама сцена. Слою его взять нельзя.
const SCENE_OWNER: &str = "scene";

/// Настройки общей реверберации, которые просит сцена. Их сглаживает движок.
#[derive(Clone, Copy, Debug)]
pub struct ReverbSettings {
    pub decay_seconds: f32,
    pub damping: f32,
    pub level: f32,
}

impl Default for ReverbSettings {
    fn default() -> Self {
        Self {
            decay_seconds: SCENE_PARAMS[REVERB_DECAY].default,
            damping: SCENE_PARAMS[REVERB_DAMPING].default,
            level: SCENE_PARAMS[REVERB_LEVEL].default,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
enum ParamOwner {
    Scene,
    Layer(usize),
}

struct KnobTargetBinding {
    owner: ParamOwner,
    param_index: usize,
    mapping: KnobMapping,
}

struct BrightnessBinding {
    owner: ParamOwner,
    param_index: usize,
    dark: f32,
}

enum KnobMapping {
    Range { from: f32, to: f32, curve: Curve },
    Choices(Vec<f32>),
}

impl KnobMapping {
    fn value(&self, position: f32) -> f32 {
        match self {
            Self::Range { from, to, curve } => curve.interpolate(*from, *to, position),
            Self::Choices(values) => values[choice_index(position, values.len())],
        }
    }
}

fn choice_index(position: f32, count: usize) -> usize {
    (position * (count - 1) as f32).round() as usize
}

/// Сдвигает ручку с вариантами к ближайшему варианту. Положение обычной ручки не меняет.
pub fn snap_position(position: f32, choice_count: usize) -> f32 {
    if choice_count < 2 {
        return position;
    }
    choice_index(position, choice_count) as f32 / (choice_count - 1) as f32
}

/// Загруженная сцена, готовая к синтезу. Создаётся вне аудиопотока, в аудиопотоке только играет.
pub struct SceneRuntime {
    harmony: Harmony,
    layers: Vec<Layer>,
    conductor: Conductor,
    rng: Rng,
    params: ParamSet,
    knobs: Vec<Vec<KnobTargetBinding>>,
    knob_defaults: Vec<f32>,
    sample_rate: f32,
    brightness: Vec<BrightnessBinding>,
    note_layer: Option<usize>,
    session_gain: f32,
    interval_scale: f32,
}

impl SceneRuntime {
    /// Проверяет сцену и собирает её слои. `knob_positions` — положения от 0 до 1 в порядке ручек сцены.
    ///
    /// # Errors
    ///
    /// Ошибка сцены с понятным автору описанием, что именно не так.
    pub fn new(scene: &Scene, sample_rate: f32, knob_positions: &[f32]) -> Result<Self, SceneError> {
        validate_harmony(&scene.harmony)?;
        validate_layer_ids(scene)?;
        validate_notes(scene)?;
        validate_timer(scene)?;

        let mut rng = Rng::new(scene.seed);
        let mut params = ParamSet::new(SCENE_PARAMS, &scene.params, "сцена", sample_rate)?;
        let mut layers = scene
            .layers
            .iter()
            .map(|spec| Layer::build(spec, rng.fork(), sample_rate))
            .collect::<Result<Vec<_>, _>>()?;
        let knobs = bind_knobs(scene)?;

        for (bindings, &position) in knobs.iter().zip(knob_positions) {
            for binding in bindings {
                let value = binding.mapping.value(position);
                owner_params(&mut params, &mut layers, binding.owner).set_immediate(binding.param_index, value);
            }
        }

        Ok(Self {
            harmony: scene.harmony.clone(),
            layers,
            conductor: Conductor::new(),
            rng,
            params,
            knobs,
            knob_defaults: scene.knobs.iter().map(|knob| knob.default).collect(),
            sample_rate,
            brightness: Vec::new(),
            note_layer: None,
            session_gain: 1.0,
            interval_scale: 1.0,
        })
    }

    pub fn configure_session(
        &mut self,
        scene: &Scene,
        automation: Option<&SceneAutomation>,
        gain: f32,
        interval_scale: f32,
    ) -> Result<(), SceneError> {
        self.session_gain = gain;
        let Some(automation) = automation else {
            return Ok(());
        };
        self.interval_scale = interval_scale;
        self.harmony.chord_seconds = self.harmony.chord_seconds.map(|seconds| seconds * interval_scale);
        self.note_layer = scene
            .layers
            .iter()
            .position(|layer| matches!(layer, LayerSpec::Bells(_)) && layer.id() == automation.note_layer);
        if self.note_layer.is_none() || automation.brightness.is_empty() {
            return Err(SceneError::invalid(format!(
                "сцена «{}»: для автоматизации нужны слой нот «{}» и параметры яркости",
                scene.name, automation.note_layer,
            )));
        }
        let mut targets = HashSet::new();
        for target in &automation.brightness {
            let (owner, param_index, spec, _) = resolve_param(scene, &target.param, "яркость сценария")?;
            if !targets.insert((owner, param_index))
                || self.knobs.iter().flatten().any(|binding| {
                    binding.owner == owner
                        && binding.param_index == param_index
                        && matches!(&binding.mapping, KnobMapping::Choices(_))
                })
            {
                return Err(SceneError::invalid(format!("некорректная привязка яркости к «{}»", target.param)));
            }
            spec.check(target.dark, "яркость сценария")?;
            self.brightness.push(BrightnessBinding { owner, param_index, dark: target.dark });
        }
        Ok(())
    }

    pub fn apply_session_sound(&mut self, sound: StageSound, immediate: bool) {
        for binding in &self.brightness {
            owner_params(&mut self.params, &mut self.layers, binding.owner).set_brightness(
                binding.param_index,
                binding.dark,
                sound.brightness,
                immediate,
            );
        }
        if let Some(index) = self.note_layer {
            self.layers[index].set_note_rate(sound.note_rate, self.interval_scale);
        }
    }

    /// Ставит ручку `index` в положение `position` от 0 до 1. Неизвестный индекс игнорируется.
    pub fn set_knob(&mut self, index: usize, position: f32, is_silent: bool) {
        let Self { knobs, params, layers, .. } = self;
        let Some(bindings) = knobs.get(index) else {
            return;
        };
        for binding in bindings {
            let value = binding.mapping.value(position);
            let params = owner_params(params, layers, binding.owner);
            if is_silent && matches!(&binding.mapping, KnobMapping::Choices(_)) {
                params.set_immediate(binding.param_index, value);
            } else {
                params.set_target(binding.param_index, value);
            }
        }
    }

    pub fn reset_knobs(&mut self, is_silent: bool) {
        for index in 0..self.knob_defaults.len() {
            self.set_knob(index, self.knob_defaults[index], is_silent);
        }
    }

    /// Завершает перестройку пресетов, выбранных перед окончанием затухания.
    pub fn finish_choice_transitions(&mut self) {
        let Self { knobs, params, layers, .. } = self;
        for binding in knobs.iter().flatten() {
            if matches!(&binding.mapping, KnobMapping::Choices(_)) {
                owner_params(params, layers, binding.owner).finish(binding.param_index);
            }
        }
    }

    #[inline]
    pub fn render_frame(&mut self) -> LayerFrame {
        self.params.tick();
        if let Some(chord_index) = self.conductor.tick(&self.harmony, &mut self.rng, self.sample_rate) {
            let chord = &self.harmony.chords[chord_index];
            for layer in &mut self.layers {
                layer.start_chord(chord, &self.harmony);
            }
        }
        let mut frame = LayerFrame::default();
        for layer in &mut self.layers {
            frame += layer.render(&self.harmony);
        }
        frame.scaled(self.params.get(GAIN) * self.session_gain)
    }

    pub fn handle_stroke(&mut self, id: u64, event: crate::StrokeEvent) {
        for layer in &mut self.layers {
            layer.handle_stroke(id, event);
        }
    }

    pub fn release_strokes(&mut self) {
        for layer in &mut self.layers {
            layer.release_strokes();
        }
    }

    pub fn sounding_bells(&self) -> impl Iterator<Item = BellNote> + '_ {
        let gain = self.params.get(GAIN) * self.session_gain;
        self.layers
            .iter()
            .filter_map(|layer| match layer {
                Layer::Bells(bells) => Some(bells),
                _ => None,
            })
            .flat_map(|bells| bells.sounding_notes())
            .map(move |note| BellNote { level: note.level * gain, ..note })
    }

    /// Место в цикле первого ритмического слоя, если он есть.
    pub fn rhythm_position(&self) -> Option<RhythmPosition> {
        self.layers.iter().find_map(|layer| match layer {
            Layer::Rhythm(rhythm) => Some(rhythm.position()),
            _ => None,
        })
    }

    pub fn reverb_settings(&self) -> ReverbSettings {
        ReverbSettings {
            decay_seconds: self.params.get(REVERB_DECAY),
            damping: self.params.get(REVERB_DAMPING),
            level: self.params.get(REVERB_LEVEL),
        }
    }
}

fn owner_params<'a>(params: &'a mut ParamSet, layers: &'a mut [Layer], owner: ParamOwner) -> &'a mut ParamSet {
    match owner {
        ParamOwner::Scene => params,
        ParamOwner::Layer(index) => layers[index].params_mut(),
    }
}

fn resolve_param(
    scene: &Scene,
    address: &str,
    source: &str,
) -> Result<(ParamOwner, usize, &'static ParamSpec, bool), SceneError> {
    let Some((target_owner, param_name)) = address.split_once('.') else {
        return Err(SceneError::invalid(format!("{source}: адрес «{address}» должен выглядеть как «слой.параметр»")));
    };
    let (owner, specs, explicit_params) = if target_owner == SCENE_OWNER {
        (ParamOwner::Scene, SCENE_PARAMS, &scene.params)
    } else {
        let Some(layer_index) = scene.layers.iter().position(|spec| spec.id() == target_owner) else {
            return Err(SceneError::invalid(format!("{source}: слоя «{target_owner}» нет в сцене")));
        };
        let spec = &scene.layers[layer_index];
        (ParamOwner::Layer(layer_index), Layer::param_specs(spec), spec.params())
    };
    let Some(param_index) = find_param(specs, param_name) else {
        return Err(SceneError::invalid(format!("{source}: у «{target_owner}» нет параметра «{param_name}»")));
    };
    Ok((owner, param_index, &specs[param_index], explicit_params.contains_key(param_name)))
}

fn validate_harmony(harmony: &Harmony) -> Result<(), SceneError> {
    if harmony.scale.is_empty() {
        return Err(SceneError::invalid("гармония: лад scale пуст"));
    }
    if harmony.chords.is_empty() {
        return Err(SceneError::invalid("гармония: список аккордов chords пуст"));
    }
    if let Some(chord) = harmony.chords.iter().find(|chord| chord.is_empty() || chord.len() > MAX_CHORD_NOTES) {
        return Err(SceneError::invalid(format!(
            "гармония: в аккорде {chord:?} должно быть от 1 до {MAX_CHORD_NOTES} нот"
        )));
    }
    let [min_seconds, max_seconds] = harmony.chord_seconds;
    if !(min_seconds.is_finite() && max_seconds.is_finite() && min_seconds > 0.0 && min_seconds <= max_seconds) {
        return Err(SceneError::invalid(
            "гармония: chordSeconds должен быть парой положительных чисел, первое не больше второго",
        ));
    }
    Ok(())
}

fn validate_timer(scene: &Scene) -> Result<(), SceneError> {
    if scene.timer_seconds.is_some_and(|seconds| !seconds.is_finite() || seconds <= 0.0) {
        return Err(SceneError::invalid("timerSeconds должно быть положительным числом секунд"));
    }
    Ok(())
}

fn validate_notes(scene: &Scene) -> Result<(), SceneError> {
    let harmony = &scene.harmony;
    let root = i64::from(harmony.root);
    let is_midi_note = |note| (0..=127).contains(&note);
    if !is_midi_note(root) {
        return Err(SceneError::invalid("гармония: root должен быть нотой MIDI от 0 до 127"));
    }
    for layer in &scene.layers {
        let valid = match layer {
            LayerSpec::Pad(_) => {
                harmony.chords.iter().flatten().all(|interval| is_midi_note(root - 12 + i64::from(*interval)))
            }
            LayerSpec::Bells(bells) => harmony.scale.iter().all(|degree| {
                bells.octaves.iter().all(|octave| is_midi_note(root + i64::from(*degree) + i64::from(*octave)))
            }),
            LayerSpec::Stroke(_) => harmony.chords.iter().all(|chord| is_midi_note(root + i64::from(chord[0]) + 12)),
            LayerSpec::Noise(_) | LayerSpec::Tone(_) | LayerSpec::Rhythm(_) | LayerSpec::WoodChimes(_) => true,
        };
        if !valid {
            return Err(SceneError::invalid(format!(
                "слой «{}»: ноты выходят за диапазон MIDI от 0 до 127",
                layer.id()
            )));
        }
    }
    Ok(())
}

fn validate_layer_ids(scene: &Scene) -> Result<(), SceneError> {
    if scene.layers.is_empty() {
        return Err(SceneError::invalid("в сцене нет слоёв"));
    }
    let mut seen_ids = HashSet::new();
    for spec in &scene.layers {
        let id = spec.id();
        if id.is_empty() || id.contains('.') || id == SCENE_OWNER {
            return Err(SceneError::invalid(format!(
                "идентификатор слоя «{id}» недопустим: он не может быть пустым, содержать точку или быть «{SCENE_OWNER}»"
            )));
        }
        if !seen_ids.insert(id) {
            return Err(SceneError::invalid(format!("идентификатор слоя «{id}» повторяется")));
        }
    }
    Ok(())
}

/// Проверяет ручки сцены и переводит адреса параметров в индексы, чтобы в аудиопотоке не искать по строкам.
fn bind_knobs(scene: &Scene) -> Result<Vec<Vec<KnobTargetBinding>>, SceneError> {
    let mut seen_knob_ids = HashSet::new();
    let mut controlled_params = HashSet::new();
    let mut knobs = Vec::with_capacity(scene.knobs.len());

    for knob in &scene.knobs {
        let owner_name = format!("ручка «{}»", knob.id);
        if knob.id.is_empty() || !seen_knob_ids.insert(knob.id.as_str()) {
            return Err(SceneError::invalid(format!("{owner_name}: идентификатор пуст или повторяется")));
        }
        if !(0.0..=1.0).contains(&knob.default) {
            return Err(SceneError::invalid(format!("{owner_name}: положение по умолчанию должно быть от 0 до 1")));
        }
        match &knob.choices {
            Some(_) if !knob.targets.is_empty() => {
                return Err(SceneError::invalid(format!("{owner_name}: укажите либо targets, либо choices")));
            }
            None if knob.targets.is_empty() => {
                return Err(SceneError::invalid(format!("{owner_name}: не управляет ни одним параметром")));
            }
            _ => {}
        }

        let mappings = knob
            .targets
            .iter()
            .map(|target| {
                (target.param.as_str(), KnobMapping::Range { from: target.from, to: target.to, curve: target.curve })
            })
            .chain(
                knob.choices
                    .iter()
                    .map(|choices| (choices.param.as_str(), KnobMapping::Choices(choices.values.clone()))),
            );
        let mut bindings = Vec::new();
        for (param, mapping) in mappings {
            let (owner, param_index, spec, is_explicit) = resolve_param(scene, param, &owner_name)?;
            if is_explicit {
                return Err(SceneError::invalid(format!(
                    "параметр «{param}» задаёт ручка «{}», уберите его значение из params",
                    knob.id
                )));
            }
            if !controlled_params.insert((owner, param_index)) {
                return Err(SceneError::invalid(format!("параметром «{param}» управляют несколько ручек")));
            }
            match &mapping {
                KnobMapping::Range { from, to, curve } => {
                    spec.check(*from, &owner_name)?;
                    spec.check(*to, &owner_name)?;
                    if *curve == Curve::Exponential && (*from <= 0.0 || *to <= 0.0) {
                        return Err(SceneError::invalid(format!(
                            "{owner_name}: для экспоненциальной кривой у «{param}» нужны положительные from и to"
                        )));
                    }
                }
                KnobMapping::Choices(values) => {
                    let mut seen = HashSet::new();
                    if values.len() < 2 || !values.iter().all(|value| seen.insert((value + 0.0).to_bits())) {
                        return Err(SceneError::invalid(format!(
                            "{owner_name}: в choices.values нужны хотя бы два разных значения без повторений"
                        )));
                    }
                    for &value in values {
                        spec.check(value, &owner_name)?;
                    }
                }
            }
            bindings.push(KnobTargetBinding { owner, param_index, mapping });
        }
        knobs.push(bindings);
    }
    Ok(knobs)
}
