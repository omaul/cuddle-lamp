use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

use crate::runtime::SceneRuntime;
use crate::scene::{Scene, SceneError};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Scenario {
    pub name: String,
    pub scenes: Vec<ScenarioScene>,
    pub stages: Vec<StageSpec>,
    pub final_scene: Option<usize>,
}

impl Scenario {
    pub fn from_json(json: &str) -> Result<Self, SceneError> {
        serde_json::from_str(json).map_err(|error| SceneError::Format(error.to_string()))
    }
}

const MAX_STAGES: usize = 32;
const MAX_SCENES: usize = MAX_STAGES + 1;
const MAX_STAGE_SECONDS: f32 = 86_400.0;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ScenarioScene {
    pub scene_id: String,
    pub automation: Option<SceneAutomation>,
    #[serde(default = "unit_gain")]
    pub gain: f32,
}

fn unit_gain() -> f32 {
    1.0
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SceneAutomation {
    pub note_layer: String,
    pub brightness: Vec<BrightnessTarget>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct BrightnessTarget {
    pub param: String,
    pub dark: f32,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct StageSpec {
    pub name: String,
    pub scene: usize,
    pub seconds: f32,
    pub sound: Option<[StageSound; 2]>,
}

#[derive(Clone, Copy, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct StageSound {
    pub brightness: f32,
    pub note_rate: f32,
}

impl StageSound {
    fn interpolate(self, end: Self, position: f32) -> Self {
        Self {
            brightness: self.brightness + (end.brightness - self.brightness) * position,
            note_rate: self.note_rate + (end.note_rate - self.note_rate) * position,
        }
    }

    fn is_valid(self) -> bool {
        (0.0..=1.0).contains(&self.brightness) && (0.0..=4.0).contains(&self.note_rate)
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SessionRequest {
    pub scenario: Scenario,
    pub scenes: Vec<SessionScene>,
    pub stage_seconds: Option<Vec<f32>>,
    #[serde(default = "unit_gain")]
    pub duration_scale: f32,
    #[serde(default)]
    pub play_final_scene: bool,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SessionScene {
    pub scene: Scene,
    #[serde(default)]
    pub knobs: BTreeMap<String, f32>,
}

impl SessionRequest {
    pub(crate) fn validate(&self) -> Result<(), SceneError> {
        let scenario = &self.scenario;
        if scenario.name.trim().is_empty() || !(1..=MAX_STAGES).contains(&scenario.stages.len()) {
            return Err(SceneError::invalid(format!("сценарию нужны название и от 1 до {MAX_STAGES} этапов")));
        }
        if scenario.scenes.len() != self.scenes.len() || !(1..=MAX_SCENES).contains(&self.scenes.len()) {
            return Err(SceneError::invalid("для сценария нужен полный список звуковых баз"));
        }
        if !(0.25..=4.0).contains(&self.duration_scale)
            || self.stage_seconds.as_ref().is_some_and(|seconds| seconds.len() != scenario.stages.len())
        {
            return Err(SceneError::invalid("некорректная длительность сеанса"));
        }
        let mut used = [false; MAX_SCENES];
        let mut prev_scene = None;
        for (index, stage) in scenario.stages.iter().enumerate() {
            let Some(base) = scenario.scenes.get(stage.scene) else {
                return Err(SceneError::invalid(format!("этап «{}»: звуковая база отсутствует", stage.name)));
            };
            if stage.name.trim().is_empty() || !is_stage_duration(self.seconds(index)) {
                return Err(SceneError::invalid("этапу нужны название и длительность от 0,01 секунды до суток"));
            }
            if prev_scene != Some(stage.scene) && used[stage.scene] {
                return Err(SceneError::invalid("для возвращения к сцене укажите отдельный экземпляр звуковой базы"));
            }
            used[stage.scene] = true;
            prev_scene = Some(stage.scene);
            if base.automation.is_some() != stage.sound.is_some()
                || stage.sound.is_some_and(|points| points.iter().any(|point| !point.is_valid()))
            {
                return Err(SceneError::invalid(format!("этап «{}»: некорректные кривые звучания", stage.name)));
            }
        }
        if let Some(index) = scenario.final_scene {
            if scenario.scenes.get(index).is_none_or(|base| base.automation.is_some()) || used[index] {
                return Err(SceneError::invalid("для финала нужна отдельная сцена без кривых звучания"));
            }
            used[index] = true;
        } else if self.play_final_scene {
            return Err(SceneError::invalid("для сценария не задана финальная сцена"));
        }
        for (index, (base, input)) in scenario.scenes.iter().zip(&self.scenes).enumerate() {
            if !used[index] || base.scene_id != input.scene.id || !(0.0..=1.0).contains(&base.gain) {
                return Err(SceneError::invalid(format!("некорректная звуковая база «{}»", base.scene_id)));
            }
        }
        Ok(())
    }

    pub(crate) fn seconds(&self, index: usize) -> f32 {
        self.stage_seconds.as_ref().map_or(self.scenario.stages[index].seconds, |seconds| seconds[index])
            * self.duration_scale
    }
}

pub(crate) fn is_stage_duration(seconds: f32) -> bool {
    (0.01..=MAX_STAGE_SECONDS).contains(&seconds)
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct SessionProgress {
    pub id: u32,
    pub stage_index: usize,
    pub remaining_seconds: f32,
    pub is_entering: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionSnapshot<'a> {
    pub id: u32,
    pub name: &'a str,
    pub stage_index: usize,
    pub stage_name: &'a str,
    pub stage_count: usize,
    pub remaining_seconds: f32,
    pub is_entering: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[repr(u8)]
#[serde(rename_all = "camelCase")]
pub enum SessionEndReason {
    Silence = 1,
    FinalScene,
    Stopped,
    Timer,
    Replaced,
}

impl SessionEndReason {
    pub(crate) fn from_u8(value: u8) -> Option<Self> {
        match value {
            1 => Some(Self::Silence),
            2 => Some(Self::FinalScene),
            3 => Some(Self::Stopped),
            4 => Some(Self::Timer),
            5 => Some(Self::Replaced),
            _ => None,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionResult {
    pub id: u32,
    pub reason: SessionEndReason,
    pub is_finishing: bool,
}

pub(crate) struct LoadedScene {
    pub key: u32,
    pub scene_id: String,
    /// Автотаймер в отсчётах. У сцен сеанса его нет: длительностью управляет сценарий.
    pub timer_samples: Option<u64>,
    pub runtime: Box<SceneRuntime>,
}

pub(crate) struct Stage {
    pub scene: usize,
    pub frames: u64,
    pub sound: Option<[StageSound; 2]>,
}

pub(crate) struct SessionRuntime {
    pub id: u32,
    pub scenes: Vec<(u32, Option<LoadedScene>)>,
    pub stages: Vec<Stage>,
    pub final_scene: Option<usize>,
    pub index: usize,
    pub remaining: u64,
    progress: f64,
    step: f64,
    frames_in_stage: u64,
    transition: Option<StageSound>,
    transition_frames: u64,
}

impl SessionRuntime {
    pub fn new(
        id: u32,
        scenes: Vec<(u32, Option<LoadedScene>)>,
        stages: Vec<Stage>,
        final_scene: Option<usize>,
        sample_rate: f32,
    ) -> Self {
        let remaining = stages[0].frames;
        Self {
            id,
            scenes,
            stages,
            final_scene,
            index: 0,
            remaining,
            progress: 0.0,
            step: 1.0 / remaining as f64,
            frames_in_stage: 0,
            transition: None,
            transition_frames: sample_rate as u64,
        }
    }

    pub fn scene_key(&self) -> u32 {
        self.scenes[self.stages[self.index].scene].0
    }

    pub fn take_stage_scene(&mut self) -> Option<LoadedScene> {
        self.scenes[self.stages[self.index].scene].1.take()
    }

    pub fn take_final_scene(&mut self) -> Option<LoadedScene> {
        self.final_scene.and_then(|index| self.scenes[index].1.take())
    }

    pub fn sound(&self) -> Option<StageSound> {
        let [start, end] = self.stages[self.index].sound?;
        let position = self.progress as f32;
        let mut sound = start.interpolate(end, position);
        if let Some(from) = self.transition.filter(|_| self.frames_in_stage < self.transition_frames) {
            let mix = self.frames_in_stage as f32 / self.transition_frames as f32;
            sound = from.interpolate(sound, mix);
        }
        Some(sound)
    }

    pub fn tick(&mut self) {
        self.remaining -= 1;
        self.frames_in_stage += 1;
        self.progress = if self.remaining == 0 { 1.0 } else { (self.progress + self.step).min(1.0) };
    }

    pub fn extend(&mut self, frames: u64) {
        self.remaining = self.remaining.saturating_add(frames);
        self.step = (1.0 - self.progress) / self.remaining as f64;
    }

    pub fn next(&mut self) -> bool {
        let Some(next) = self.stages.get(self.index + 1) else {
            return false;
        };
        self.transition = if next.scene == self.stages[self.index].scene { self.sound() } else { None };
        self.remaining = next.frames;
        self.step = 1.0 / next.frames as f64;
        self.index += 1;
        self.progress = 0.0;
        self.frames_in_stage = 0;
        true
    }
}
