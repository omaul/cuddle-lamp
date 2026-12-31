use std::collections::{BTreeMap, HashMap, VecDeque};
use std::f32::consts::FRAC_PI_2;
use std::fmt;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, AtomicU8, AtomicU32, Ordering};
use std::sync::mpsc::{self, Receiver, SyncSender, TrySendError};

use serde::Serialize;

use crate::dsp::{Compressor, Reverb, Smoothed, soft_clip};
use crate::layers::{BellNote, LayerFrame, RhythmPosition, VOICE_COUNT};
use crate::runtime::{ReverbSettings, SceneRuntime, snap_position};
use crate::scene::{Scene, SceneError};
use crate::session::{
    LoadedScene, SessionEndReason, SessionProgress, SessionRequest, SessionResult, SessionRuntime, SessionSnapshot,
    Stage, is_stage_duration,
};

pub const PLAY_FADE_SECONDS: f32 = 2.5;
pub const PAUSE_FADE_SECONDS: f32 = 1.5;
pub const TIMER_FADE_SECONDS: f32 = 20.0;
pub const SCENE_CROSSFADE_SECONDS: f32 = 4.0;
pub const SESSION_FINAL_FADE_SECONDS: f32 = 8.0;

const COMMAND_CAPACITY: usize = 256;
const GARBAGE_CAPACITY: usize = 8;
// В пределах этой ёмкости учитываются сцены в очереди и в обработчике, включая сцены внутри сеансов.
const SCENE_CAPACITY: usize = COMMAND_CAPACITY + 3;
const VOLUME_SMOOTHING_SECONDS: f32 = 0.05;
/// Общее усиление после компрессора (+11 дБ). При `gain` сцены 1.0 громкость выхода
/// около −20 dBFS RMS, а пики остаются ниже −3 dBFS.
const OUTPUT_GAIN: f32 = 3.5;
/// Реверберация переходит к настройкам новой сцены не рывком, а за пару секунд.
const REVERB_SMOOTHING_SECONDS: f32 = 2.0;
const LEVEL_METER_SMOOTHING: f32 = 0.3;
const NO_TIMER: u32 = u32::MAX;
const SESSION_AUTOMATION_FRAMES: u64 = 64;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum PlaybackStatus {
    /// Сцена ещё не загружена.
    Idle = 0,
    Paused = 1,
    /// Звук играет или плавно появляется.
    Playing = 2,
    /// Звук плавно затихает перед паузой.
    Stopping = 3,
}

impl PlaybackStatus {
    fn from_u8(value: u8) -> Self {
        match value {
            1 => Self::Paused,
            2 => Self::Playing,
            3 => Self::Stopping,
            _ => Self::Idle,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct PlayerState {
    pub status: PlaybackStatus,
    /// Сколько секунд осталось до срабатывания таймера, если он включён.
    pub timer_remaining_seconds: Option<f32>,
    /// Таймер завершил текущий сеанс воспроизведения. Сбрасывается при Play.
    pub timer_expired: bool,
    /// Сглаженная громкость выхода (RMS), например для анимации.
    pub level: f32,
    pub bells: [BellNote; VOICE_COUNT],
    /// Место в ритме текущей сцены. На паузе остаётся там, где звук остановился.
    pub rhythm: Option<RhythmPosition>,
    /// Номер последней команды, которую обработал аудиопоток.
    pub applied_command: u32,
    pub session: Option<SessionProgress>,
    pub session_result: Option<SessionResult>,
    current_scene_key: u32,
    pending_scene_key: u32,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SceneState {
    pub scene_id: String,
    pub name: String,
    pub knobs: BTreeMap<String, f32>,
    pub knob_labels: Vec<KnobLabel>,
    pub is_session_scene: bool,
}

#[derive(Serialize)]
pub struct KnobLabel {
    pub id: String,
    pub name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub choices: Option<crate::scene::KnobChoices>,
}

struct KnobSetting {
    id: String,
    default: f32,
    choice_count: usize,
}

struct SceneRecord {
    state: SceneState,
    knobs: Vec<KnobSetting>,
    retired: bool,
}

struct SessionRecord {
    name: String,
    stages: Vec<String>,
    retired: bool,
}

enum SceneChange {
    Knob { key: u32, id: String, position: f32 },
    ResetKnobs { key: u32 },
}

enum Retired {
    Scene(LoadedScene),
    Session(Box<SessionRuntime>),
}

#[derive(Clone, Debug, PartialEq)]
pub enum EngineError {
    Scene(SceneError),
    /// Аргумент команды вне допустимых значений.
    InvalidArgument(&'static str),
    UnknownKnob(String),
    SceneChanged,
    /// Аудиопоток не забирает команды: звуковая система остановлена или не успевает.
    QueueFull,
    /// Сторона аудиопотока уничтожена.
    ProcessorGone,
}

impl fmt::Display for EngineError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Scene(error) => error.fmt(formatter),
            Self::InvalidArgument(message) => formatter.write_str(message),
            Self::UnknownKnob(knob_id) => write!(formatter, "в текущей сцене нет ручки «{knob_id}»"),
            Self::SceneChanged => write!(formatter, "сцена сменилась во время настройки"),
            Self::QueueFull => write!(formatter, "очередь команд переполнена, аудиопоток их не забирает"),
            Self::ProcessorGone => write!(formatter, "аудиопоток движка уже уничтожен"),
        }
    }
}

impl std::error::Error for EngineError {}

impl From<SceneError> for EngineError {
    fn from(error: SceneError) -> Self {
        Self::Scene(error)
    }
}

enum Command {
    LoadScene(LoadedScene),
    StartSession(Box<SessionRuntime>),
    ExtendStage { id: u32, stage: usize, frames: u64 },
    NextStage { id: u32, stage: usize },
    EndSession(u32),
    Play,
    Pause,
    SetKnob { key: u32, index: usize, position: f32 },
    ResetKnobs(u32),
    Stroke(u64, crate::StrokeEvent),
    SetTimer(Option<f32>),
    ExtendTimer(f32),
}

struct SharedState {
    status: AtomicU8,
    timer_remaining_milliseconds: AtomicU32,
    timer_expired: AtomicBool,
    level: AtomicU32,
    bells: [(AtomicU8, AtomicU32, AtomicU32); VOICE_COUNT],
    bell_count: AtomicU8,
    has_rhythm: AtomicBool,
    rhythm: [AtomicU32; 2],
    volume: AtomicU32,
    applied_command: AtomicU32,
    snapshot_version: AtomicU32,
    current_scene_key: AtomicU32,
    pending_scene_key: AtomicU32,
    session_id: AtomicU32,
    stage_index: AtomicU8,
    stage_remaining_milliseconds: AtomicU32,
    stage_entering: AtomicBool,
    ended_session_id: AtomicU32,
    session_end_reason: AtomicU8,
    session_finishing: AtomicBool,
}

/// Читает состояние плеера из любого потока.
#[derive(Clone)]
pub struct StateReader {
    shared: Arc<SharedState>,
}

impl StateReader {
    pub fn state(&self) -> PlayerState {
        loop {
            let version = self.shared.snapshot_version.load(Ordering::SeqCst);
            if !version.is_multiple_of(2) {
                continue;
            }
            let timer_milliseconds = self.shared.timer_remaining_milliseconds.load(Ordering::SeqCst);
            let session_id = self.shared.session_id.load(Ordering::SeqCst);
            let mut bells = [BellNote::default(); VOICE_COUNT];
            for (bell, (midi, level, strike)) in
                bells.iter_mut().zip(&self.shared.bells).take(self.shared.bell_count.load(Ordering::SeqCst) as usize)
            {
                *bell = BellNote {
                    midi: midi.load(Ordering::SeqCst),
                    level: f32::from_bits(level.load(Ordering::SeqCst)),
                    strike: strike.load(Ordering::SeqCst),
                };
            }
            let [beat, bpm] = self.shared.rhythm.each_ref().map(|value| f32::from_bits(value.load(Ordering::SeqCst)));
            let state = PlayerState {
                bells,
                rhythm: self.shared.has_rhythm.load(Ordering::SeqCst).then_some(RhythmPosition { beat, bpm }),
                status: PlaybackStatus::from_u8(self.shared.status.load(Ordering::SeqCst)),
                timer_remaining_seconds: (timer_milliseconds != NO_TIMER).then_some(timer_milliseconds as f32 / 1000.0),
                timer_expired: self.shared.timer_expired.load(Ordering::SeqCst),
                level: f32::from_bits(self.shared.level.load(Ordering::SeqCst)),
                applied_command: self.shared.applied_command.load(Ordering::SeqCst),
                current_scene_key: self.shared.current_scene_key.load(Ordering::SeqCst),
                pending_scene_key: self.shared.pending_scene_key.load(Ordering::SeqCst),
                session: (session_id != 0).then(|| SessionProgress {
                    id: session_id,
                    stage_index: usize::from(self.shared.stage_index.load(Ordering::SeqCst)),
                    remaining_seconds: self.shared.stage_remaining_milliseconds.load(Ordering::SeqCst) as f32 / 1000.0,
                    is_entering: self.shared.stage_entering.load(Ordering::SeqCst),
                }),
                session_result: SessionEndReason::from_u8(self.shared.session_end_reason.load(Ordering::SeqCst)).map(
                    |reason| SessionResult {
                        id: self.shared.ended_session_id.load(Ordering::SeqCst),
                        reason,
                        is_finishing: self.shared.session_finishing.load(Ordering::SeqCst),
                    },
                ),
            };
            if version == self.shared.snapshot_version.load(Ordering::SeqCst) {
                return state;
            }
        }
    }
}

/// Создаёт связанную пару: управляющую сторону и сторону аудиопотока.
pub fn create(sample_rate: f32) -> (Controller, Processor) {
    let (command_sender, command_receiver) = mpsc::sync_channel(COMMAND_CAPACITY);
    let (garbage_sender, garbage_receiver) = mpsc::sync_channel(GARBAGE_CAPACITY);
    let shared = Arc::new(SharedState {
        status: AtomicU8::new(PlaybackStatus::Idle as u8),
        timer_remaining_milliseconds: AtomicU32::new(NO_TIMER),
        timer_expired: AtomicBool::new(false),
        level: AtomicU32::new(0f32.to_bits()),
        bell_count: AtomicU8::new(0),
        has_rhythm: AtomicBool::new(false),
        rhythm: std::array::from_fn(|_| AtomicU32::new(0)),
        bells: std::array::from_fn(|_| (AtomicU8::new(0), AtomicU32::new(0), AtomicU32::new(0))),
        volume: AtomicU32::new(1f32.to_bits()),
        applied_command: AtomicU32::new(0),
        snapshot_version: AtomicU32::new(0),
        current_scene_key: AtomicU32::new(0),
        pending_scene_key: AtomicU32::new(0),
        session_id: AtomicU32::new(0),
        stage_index: AtomicU8::new(0),
        stage_remaining_milliseconds: AtomicU32::new(0),
        stage_entering: AtomicBool::new(false),
        ended_session_id: AtomicU32::new(0),
        session_end_reason: AtomicU8::new(0),
        session_finishing: AtomicBool::new(false),
    });

    let controller = Controller {
        commands: command_sender,
        garbage: garbage_receiver,
        state: StateReader { shared: Arc::clone(&shared) },
        sample_rate,
        records: HashMap::new(),
        sessions: HashMap::new(),
        queued_scene: None,
        next_key: 0,
        outstanding: 0,
        queued_command: 0,
        scene_changes: VecDeque::new(),
    };
    let reverb = ReverbSettings::default();
    let processor = Processor {
        commands: command_receiver,
        garbage: garbage_sender,
        stalled_garbage: std::array::from_fn(|_| None),
        stalled_count: 0,
        applied_command: 0,
        shared,
        sample_rate,
        status: PlaybackStatus::Idle,
        current: None,
        outgoing: None,
        pending_scene: None,
        session: None,
        ended_session: None,
        session_automation_frames: 0,
        crossfade_position: 1.0,
        crossfade_step: 1.0 / (SCENE_CROSSFADE_SECONDS * sample_rate),
        transport_gain: 0.0,
        transport_step: 0.0,
        timer_samples_left: None,
        timer_expired: false,
        is_timer_automatic: false,
        is_timer_declined: false,
        reverb: Reverb::new(reverb.decay_seconds, reverb.damping, sample_rate),
        reverb_decay: Smoothed::new(reverb.decay_seconds, REVERB_SMOOTHING_SECONDS, sample_rate),
        reverb_damping: Smoothed::new(reverb.damping, REVERB_SMOOTHING_SECONDS, sample_rate),
        reverb_level: Smoothed::new(reverb.level, REVERB_SMOOTHING_SECONDS, sample_rate),
        compressor: Compressor::new(sample_rate),
        volume: Smoothed::new(1.0, VOLUME_SMOOTHING_SECONDS, sample_rate),
        level: 0.0,
    };
    (controller, processor)
}

/// Управляющая сторона движка. Вызывается из одного потока, не из аудиопотока:
/// загрузка сцены выделяет память.
pub struct Controller {
    commands: SyncSender<Command>,
    garbage: Receiver<Retired>,
    state: StateReader,
    sample_rate: f32,
    records: HashMap<u32, SceneRecord>,
    sessions: HashMap<u32, SessionRecord>,
    queued_scene: Option<(u32, u32)>,
    next_key: u32,
    outstanding: usize,
    queued_command: u32,
    scene_changes: VecDeque<(u32, SceneChange)>,
}

impl Controller {
    /// Проверяет сцену, собирает её и передаёт в аудиопоток. Если звук играет,
    /// новая сцена плавно сменяет старую.
    pub fn load_scene(&mut self, scene: &Scene) -> Result<(), EngineError> {
        self.load_scene_with_knobs(scene, &BTreeMap::new())
    }

    /// Загружает сцену с сохранёнными положениями ручек и сохраняет авторские значения для сброса.
    pub fn load_scene_with_knobs(
        &mut self,
        scene: &Scene,
        saved_knobs: &BTreeMap<String, f32>,
    ) -> Result<(), EngineError> {
        self.reserve(1)?;
        let key = self.take_key();
        let (runtime, record) = self.prepare_scene(scene, saved_knobs)?;
        let timer_samples = scene.timer_seconds.map(|seconds| (seconds * self.sample_rate) as u64);
        self.send(Command::LoadScene(LoadedScene { key, scene_id: scene.id.clone(), timer_samples, runtime }))?;
        self.records.insert(key, record);
        self.outstanding += 1;
        self.queued_scene = Some((self.queued_command, key));
        Ok(())
    }

    fn prepare_scene(
        &self,
        scene: &Scene,
        saved_knobs: &BTreeMap<String, f32>,
    ) -> Result<(Box<SceneRuntime>, SceneRecord), SceneError> {
        let settings: Vec<KnobSetting> = scene
            .knobs
            .iter()
            .map(|knob| {
                let choice_count = knob.choices.as_ref().map_or(0, |choices| choices.values.len());
                KnobSetting { id: knob.id.clone(), default: snap_position(knob.default, choice_count), choice_count }
            })
            .collect();
        let positions: Vec<f32> = settings
            .iter()
            .map(|knob| match saved_knobs.get(&knob.id) {
                Some(&position) if (0.0..=1.0).contains(&position) => snap_position(position, knob.choice_count),
                _ => knob.default,
            })
            .collect();
        let runtime = Box::new(SceneRuntime::new(scene, self.sample_rate, &positions)?);
        let knobs = settings.iter().map(|knob| knob.id.clone()).zip(positions).collect();
        let record = SceneRecord {
            retired: false,
            knobs: settings,
            state: SceneState {
                scene_id: scene.id.clone(),
                name: scene.name.clone(),
                knobs,
                knob_labels: scene
                    .knobs
                    .iter()
                    .map(|knob| KnobLabel {
                        id: knob.id.clone(),
                        name: knob.name.clone(),
                        choices: knob.choices.clone(),
                    })
                    .collect(),
                is_session_scene: false,
            },
        };
        Ok((runtime, record))
    }

    pub fn load_scene_json(&mut self, json: &str) -> Result<(), EngineError> {
        let scene = Scene::from_json(json)?;
        self.load_scene(&scene)
    }

    /// Проверяет сценарий и собирает все сцены до передачи в аудиопоток.
    ///
    /// # Errors
    ///
    /// Возвращает ошибку данных сценария, сцены или очереди команд.
    pub fn start_session(&mut self, request: &SessionRequest) -> Result<(), EngineError> {
        request.validate()?;
        let scenario = &request.scenario;
        let cost = 1 + scenario.scenes.len();
        self.reserve(cost)?;
        let id = self.take_key();
        let mut scenes = Vec::with_capacity(request.scenes.len());
        let mut records = Vec::with_capacity(request.scenes.len());
        for (base, input) in scenario.scenes.iter().zip(&request.scenes) {
            let key = self.take_key();
            let (mut runtime, mut record) = self.prepare_scene(&input.scene, &input.knobs)?;
            runtime.configure_session(&input.scene, base.automation.as_ref(), base.gain, request.duration_scale)?;
            record.state.is_session_scene = true;
            let scene_id = input.scene.id.clone();
            scenes.push((key, Some(LoadedScene { key, scene_id, timer_samples: None, runtime })));
            records.push((key, record));
        }
        let stages = scenario
            .stages
            .iter()
            .enumerate()
            .map(|(index, stage)| Stage {
                scene: stage.scene,
                frames: self.frames(request.seconds(index)),
                sound: stage.sound,
            })
            .collect();
        let final_scene = scenario.final_scene.filter(|_| request.play_final_scene);
        let runtime = Box::new(SessionRuntime::new(id, scenes, stages, final_scene, self.sample_rate));
        let first_scene = runtime.scene_key();
        self.send(Command::StartSession(runtime))?;
        self.outstanding += cost;
        self.records.extend(records);
        self.sessions.insert(
            id,
            SessionRecord {
                name: scenario.name.clone(),
                stages: scenario.stages.iter().map(|stage| stage.name.clone()).collect(),
                retired: false,
            },
        );
        self.queued_scene = Some((self.queued_command, first_scene));
        Ok(())
    }

    pub fn start_session_json(&mut self, json: &str) -> Result<(), EngineError> {
        let request = serde_json::from_str(json).map_err(|error| SceneError::Format(error.to_string()))?;
        self.start_session(&request)
    }

    pub fn extend_stage(&mut self, id: u32, stage: usize, seconds: f32) -> Result<(), EngineError> {
        if !is_stage_duration(seconds) {
            return Err(EngineError::InvalidArgument("некорректная длительность продления этапа"));
        }
        self.send(Command::ExtendStage { id, stage, frames: self.frames(seconds) })
    }

    pub fn next_stage(&mut self, id: u32, stage: usize) -> Result<(), EngineError> {
        self.send(Command::NextStage { id, stage })
    }

    pub fn end_session(&mut self, id: u32) -> Result<(), EngineError> {
        self.send(Command::EndSession(id))
    }

    fn frames(&self, seconds: f32) -> u64 {
        (f64::from(seconds) * f64::from(self.sample_rate)).round().max(1.0) as u64
    }

    fn take_key(&mut self) -> u32 {
        self.next_key = self.next_key.wrapping_add(1).max(1);
        self.next_key
    }

    fn reserve(&mut self, count: usize) -> Result<(), EngineError> {
        self.synchronize();
        if self.outstanding + count > SCENE_CAPACITY {
            return Err(EngineError::QueueFull);
        }
        Ok(())
    }

    /// Запускает звук с плавным появлением. Без загруженной сцены ничего не делает.
    pub fn play(&mut self) -> Result<(), EngineError> {
        self.send(Command::Play)
    }

    pub fn pause(&mut self) -> Result<(), EngineError> {
        self.send(Command::Pause)
    }

    /// Ставит ручку текущей сцены в положение от 0 до 1.
    pub fn set_knob(&mut self, knob_id: &str, position: f32) -> Result<(), EngineError> {
        self.set_target_knob(None, knob_id, position)
    }

    fn set_target_knob(&mut self, scene_id: Option<&str>, knob_id: &str, position: f32) -> Result<(), EngineError> {
        if !position.is_finite() {
            return Err(EngineError::InvalidArgument("положение ручки должно быть конечным числом"));
        }
        let key = self.target_scene_key();
        let record = self.records.get(&key);
        if scene_id.is_some_and(|id| record.is_none_or(|record| record.state.scene_id != id)) {
            return Err(EngineError::SceneChanged);
        }
        let Some((index, knob)) =
            record.and_then(|record| record.knobs.iter().enumerate().find(|(_, knob)| knob.id == knob_id))
        else {
            return Err(EngineError::UnknownKnob(knob_id.to_owned()));
        };
        let position = snap_position(position.clamp(0.0, 1.0), knob.choice_count);
        self.send(Command::SetKnob { key, index, position })?;
        self.scene_changes
            .push_back((self.queued_command, SceneChange::Knob { key, id: knob_id.to_owned(), position }));
        Ok(())
    }

    /// Ставит ручку только в той сцене, для которой была отправлена команда.
    pub fn set_scene_knob(&mut self, scene_id: &str, knob_id: &str, position: f32) -> Result<(), EngineError> {
        self.set_target_knob(Some(scene_id), knob_id, position)
    }

    pub fn reset_scene_knobs(&mut self, scene_id: &str) -> Result<(), EngineError> {
        let key = self.target_scene_key();
        if self.records.get(&key).is_none_or(|record| record.state.scene_id != scene_id) {
            return Err(EngineError::SceneChanged);
        }
        self.send(Command::ResetKnobs(key))?;
        self.scene_changes.push_back((self.queued_command, SceneChange::ResetKnobs { key }));
        Ok(())
    }

    fn target_scene_key(&mut self) -> u32 {
        let state = self.synchronize();
        if let Some((_, key)) = self.queued_scene {
            return key;
        }
        if state.pending_scene_key != 0 && state.session.is_none() {
            return state.pending_scene_key;
        }
        state.current_scene_key
    }

    /// Включает таймер: через `seconds` секунд игры звук плавно затихнет и встанет на паузу.
    /// `None` выключает таймер.
    pub fn set_timer(&mut self, seconds: Option<f32>) -> Result<(), EngineError> {
        self.send(Command::SetTimer(seconds))
    }

    /// Прибавляет время к оставшемуся отсчёту. Если таймер уже истёк или выключен, ничего не меняет.
    pub fn extend_timer(&mut self, seconds: f32) -> Result<(), EngineError> {
        self.send(Command::ExtendTimer(seconds))
    }

    /// Задаёт общую громкость от 0 до 1. Применяется, даже если аудиопоток стоит.
    pub fn set_volume(&self, volume: f32) {
        let volume = if volume.is_finite() { volume.clamp(0.0, 1.0) } else { 0.0 };
        self.state.shared.volume.store(volume.to_bits(), Ordering::Relaxed);
    }

    pub fn state(&self) -> PlayerState {
        self.state.state()
    }

    pub fn state_reader(&self) -> StateReader {
        self.state.clone()
    }

    pub fn queued_command(&self) -> u32 {
        self.queued_command
    }

    pub fn snapshot(&mut self) -> (PlayerState, Option<&SceneState>) {
        let (state, scene, _) = self.playback_snapshot();
        (state, scene)
    }

    pub fn playback_snapshot(&mut self) -> (PlayerState, Option<&SceneState>, Option<SessionSnapshot<'_>>) {
        let state = self.synchronize();
        let current = self.records.get(&state.current_scene_key);
        let pending = self.records.get(&state.pending_scene_key);
        // Для ручного выбора сохраняем выбор ожидающей сцены во время перехода.
        let scene = pending
            .filter(|pending| {
                !pending.state.is_session_scene && current.is_none_or(|current| !current.state.is_session_scene)
            })
            .or(current)
            .map(|record| &record.state);
        let session = state.session.and_then(|progress| {
            let record = self.sessions.get(&progress.id)?;
            Some(SessionSnapshot {
                id: progress.id,
                name: &record.name,
                stage_index: progress.stage_index,
                stage_name: &record.stages[progress.stage_index],
                stage_count: record.stages.len(),
                remaining_seconds: progress.remaining_seconds,
                is_entering: progress.is_entering,
            })
        });
        (state, scene, session)
    }

    fn update_confirmed_scene(&mut self, applied_command: u32) {
        while self.scene_changes.front().is_some_and(|(sequence, _)| command_applied(applied_command, *sequence)) {
            match self.scene_changes.pop_front().unwrap().1 {
                SceneChange::Knob { key, id, position } => {
                    if let Some(record) = self.records.get_mut(&key) {
                        record.state.knobs.insert(id, position);
                    }
                }
                SceneChange::ResetKnobs { key } => {
                    if let Some(record) = self.records.get_mut(&key) {
                        for knob in &record.knobs {
                            record.state.knobs.insert(knob.id.clone(), knob.default);
                        }
                    }
                }
            }
        }
    }

    pub fn stroke(&mut self, id: u64, event: crate::StrokeEvent) -> Result<(), EngineError> {
        if let crate::StrokeEvent::Begin { x, y } | crate::StrokeEvent::Move { x, y } = event
            && (!(0.0..=1.0).contains(&x) || !(0.0..=16.0).contains(&y))
        {
            return Err(EngineError::InvalidArgument("координаты штриха вне поверхности"));
        }
        self.send(Command::Stroke(id, event))
    }

    fn send(&mut self, command: Command) -> Result<(), EngineError> {
        self.synchronize();
        self.commands.try_send(command).map_err(|error| match error {
            TrySendError::Full(_) => EngineError::QueueFull,
            TrySendError::Disconnected(_) => EngineError::ProcessorGone,
        })?;
        self.queued_command = self.queued_command.wrapping_add(1);
        Ok(())
    }

    /// Сохраняет метаданные, пока на них ещё может ссылаться последний опубликованный снимок.
    fn synchronize(&mut self) -> PlayerState {
        while let Ok(retired) = self.garbage.try_recv() {
            self.outstanding -= 1;
            match retired {
                Retired::Scene(scene) => self.records.get_mut(&scene.key).unwrap().retired = true,
                Retired::Session(session) => {
                    self.sessions.get_mut(&session.id).unwrap().retired = true;
                    for scene in session.scenes.iter().filter_map(|(_, scene)| scene.as_ref()) {
                        self.records.get_mut(&scene.key).unwrap().retired = true;
                        self.outstanding -= 1;
                    }
                }
            }
        }
        let state = self.state();
        self.update_confirmed_scene(state.applied_command);
        if self.queued_scene.is_some_and(|(sequence, _)| command_applied(state.applied_command, sequence)) {
            self.queued_scene = None;
        }
        self.records
            .retain(|&key, record| !record.retired || key == state.current_scene_key || key == state.pending_scene_key);
        self.sessions
            .retain(|&id, session| !session.retired || state.session.is_some_and(|progress| progress.id == id));
        state
    }
}

fn command_applied(applied: u32, sequence: u32) -> bool {
    applied.wrapping_sub(sequence) < (1 << 31)
}

/// Сторона аудиопотока. [`Processor::render`] не выделяет память и не берёт блокировок.
pub struct Processor {
    commands: Receiver<Command>,
    garbage: SyncSender<Retired>,
    stalled_garbage: [Option<Retired>; SCENE_CAPACITY],
    stalled_count: usize,
    applied_command: u32,
    shared: Arc<SharedState>,
    sample_rate: f32,
    status: PlaybackStatus,
    current: Option<LoadedScene>,
    outgoing: Option<LoadedScene>,
    pending_scene: Option<LoadedScene>,
    session: Option<Box<SessionRuntime>>,
    ended_session: Option<(u32, SessionEndReason)>,
    session_automation_frames: u64,
    crossfade_position: f32,
    crossfade_step: f32,
    transport_gain: f32,
    transport_step: f32,
    timer_samples_left: Option<u64>,
    timer_expired: bool,
    /// Таймер поставила сама сцена, поэтому к следующей сцене он не переходит.
    is_timer_automatic: bool,
    /// Пользователь выключил таймер. Автотаймер не возвращается, пока открыта та же сцена.
    is_timer_declined: bool,
    reverb: Reverb,
    reverb_decay: Smoothed,
    reverb_damping: Smoothed,
    reverb_level: Smoothed,
    compressor: Compressor,
    volume: Smoothed,
    level: f32,
}

impl Processor {
    /// Заполняет буферы следующими отсчётами. Длина блока любая, результат от неё не зависит.
    pub fn render(&mut self, left: &mut [f32], right: &mut [f32]) {
        let frame_count = left.len().min(right.len());
        let (left, right) = (&mut left[..frame_count], &mut right[..frame_count]);
        self.handle_commands();
        self.release_stalled_garbage();
        self.volume.set_target(f32::from_bits(self.shared.volume.load(Ordering::Relaxed)));

        let mut sum_of_squares = 0.0;
        for (left_sample, right_sample) in left.iter_mut().zip(right.iter_mut()) {
            if (self.outgoing.is_none() || !self.is_audible())
                && let Some(pending) = self.pending_scene.take()
            {
                self.load(pending);
            }
            if !self.is_audible() {
                *left_sample = 0.0;
                *right_sample = 0.0;
                continue;
            }
            self.apply_session_sound();
            let (left_value, right_value) = self.render_frame();
            *left_sample = left_value;
            *right_sample = right_value;
            sum_of_squares += left_value * left_value + right_value * right_value;
            self.advance_session();
        }
        self.publish_state(sum_of_squares, frame_count);
    }

    fn is_audible(&self) -> bool {
        matches!(self.status, PlaybackStatus::Playing | PlaybackStatus::Stopping)
    }

    fn handle_commands(&mut self) {
        for _ in 0..COMMAND_CAPACITY {
            let Ok(command) = self.commands.try_recv() else {
                break;
            };
            self.applied_command = self.applied_command.wrapping_add(1);
            match command {
                Command::LoadScene(scene) => {
                    self.ended_session = None;
                    self.finish_session(SessionEndReason::Replaced);
                    if self.requested_scene().is_none_or(|current| current.scene_id != scene.scene_id) {
                        self.forget_automatic_timer();
                    }
                    self.load(scene);
                    self.start_automatic_timer();
                }
                Command::StartSession(session) => self.start_session(session),
                Command::ExtendStage { id, stage, frames } => {
                    if let Some(session) =
                        self.session.as_mut().filter(|session| session.id == id && session.index == stage)
                    {
                        session.extend(frames);
                    }
                }
                Command::NextStage { id, stage } => {
                    if self.session.as_ref().is_some_and(|session| session.id == id && session.index == stage) {
                        self.next_stage();
                    }
                }
                Command::EndSession(id) => {
                    if self.session.as_ref().is_some_and(|session| session.id == id) {
                        self.finish_session(SessionEndReason::Stopped);
                        self.begin_stopping(PAUSE_FADE_SECONDS);
                    }
                }
                Command::Play => {
                    if self.ended_session.is_some_and(|(_, reason)| {
                        matches!(
                            reason,
                            SessionEndReason::Silence | SessionEndReason::Stopped | SessionEndReason::Timer
                        )
                    }) {
                        self.ended_session = None;
                    }
                    self.start_automatic_timer();
                    self.start_playing();
                }
                Command::Stroke(id, event) => {
                    if self.status == PlaybackStatus::Playing
                        && self.pending_scene.is_none()
                        && let Some(scene) = self.current.as_mut()
                    {
                        scene.runtime.handle_stroke(id, event);
                    }
                }
                Command::Pause => self.begin_stopping(PAUSE_FADE_SECONDS),
                Command::SetKnob { key, index, position } => {
                    if let Some((target, is_silent)) = self.knob_target(key) {
                        target.set_knob(index, position, is_silent);
                    }
                }
                Command::ResetKnobs(key) => {
                    if let Some((target, is_silent)) = self.knob_target(key) {
                        target.reset_knobs(is_silent);
                    }
                }
                Command::SetTimer(seconds) => {
                    self.timer_samples_left = seconds
                        .filter(|seconds| seconds.is_finite() && *seconds > 0.0)
                        .map(|seconds| (seconds * self.sample_rate) as u64);
                    self.is_timer_automatic = false;
                    self.is_timer_declined = self.timer_samples_left.is_none();
                }
                Command::ExtendTimer(seconds) => {
                    if let Some(samples_left) = self.timer_samples_left.as_mut().filter(|left| **left > 0)
                        && seconds.is_finite()
                        && seconds > 0.0
                    {
                        *samples_left = samples_left.saturating_add((seconds * self.sample_rate) as u64);
                        self.is_timer_automatic = false;
                    }
                }
            }
        }
    }

    fn knob_target(&mut self, key: u32) -> Option<(&mut SceneRuntime, bool)> {
        let is_silent = !self.is_audible();
        if let Some(scene) = self.pending_scene.as_mut().filter(|scene| scene.key == key) {
            return Some((scene.runtime.as_mut(), true));
        }
        self.current.as_mut().filter(|scene| scene.key == key).map(|scene| (scene.runtime.as_mut(), is_silent))
    }

    /// Сцена, которую выбрали последней: она может ещё ждать конца прошлого перехода.
    fn requested_scene(&self) -> Option<&LoadedScene> {
        self.pending_scene.as_ref().or(self.current.as_ref())
    }

    /// Ставит таймер сцене для засыпания. Работает и при пуске с экрана блокировки, без приложения.
    fn start_automatic_timer(&mut self) {
        if self.timer_samples_left.is_some() || self.is_timer_declined {
            return;
        }
        self.timer_samples_left = self.requested_scene().and_then(|scene| scene.timer_samples);
        self.is_timer_automatic = self.timer_samples_left.is_some();
    }

    fn forget_automatic_timer(&mut self) {
        if self.is_timer_automatic {
            self.timer_samples_left = None;
        }
        self.is_timer_automatic = false;
        self.is_timer_declined = false;
    }

    fn start_session(&mut self, session: Box<SessionRuntime>) {
        self.ended_session = None;
        self.finish_session(SessionEndReason::Replaced);
        self.session = Some(session);
        self.forget_automatic_timer();
        self.load_stage_scene();
        self.start_playing();
    }

    fn load_stage_scene(&mut self) {
        let Some(session) = &mut self.session else { return };
        self.session_automation_frames = 0;
        let Some(mut scene) = session.take_stage_scene() else { return };
        if let Some(sound) = session.sound() {
            scene.runtime.apply_session_sound(sound, true);
        }
        self.load(scene);
    }

    fn finish_session(&mut self, reason: SessionEndReason) {
        let Some(session) = self.session.take() else { return };
        self.ended_session = Some((session.id, reason));
        if self.pending_scene.as_ref().is_some_and(|scene| scene.key == session.scene_key()) {
            let scene = self.pending_scene.take().unwrap();
            self.dispose(Retired::Scene(scene));
        }
        self.dispose(Retired::Session(session));
    }

    fn next_stage(&mut self) {
        let Some(session) = &mut self.session else { return };
        if session.next() {
            self.load_stage_scene();
            return;
        }
        let finale = session.take_final_scene();
        if let Some(scene) = finale {
            self.finish_session(SessionEndReason::FinalScene);
            self.load(scene);
        } else {
            self.finish_session(SessionEndReason::Silence);
            self.begin_stopping(SESSION_FINAL_FADE_SECONDS);
        }
    }

    fn apply_session_sound(&mut self) {
        let (Some(session), Some(scene)) = (&self.session, &mut self.current) else { return };
        if self.status != PlaybackStatus::Playing || scene.key != session.scene_key() {
            return;
        }
        if self.session_automation_frames == 0 {
            if let Some(sound) = session.sound() {
                scene.runtime.apply_session_sound(sound, false);
            }
            self.session_automation_frames = SESSION_AUTOMATION_FRAMES;
        }
        self.session_automation_frames -= 1;
    }

    fn advance_session(&mut self) {
        let Some(session) = &mut self.session else { return };
        if self.status != PlaybackStatus::Playing
            || self.timer_samples_left == Some(0)
            || self.current.as_ref().is_none_or(|scene| scene.key != session.scene_key())
        {
            return;
        }
        session.tick();
        if session.remaining == 0 {
            self.next_stage();
        }
    }

    fn load(&mut self, scene: LoadedScene) {
        if self.is_audible() && self.current.is_some() {
            if self.outgoing.is_some() {
                if let Some(previous) = self.pending_scene.replace(scene) {
                    self.dispose(Retired::Scene(previous));
                }
                return;
            }
            if let Some(previous) = self.pending_scene.take() {
                self.dispose(Retired::Scene(previous));
            }
            self.outgoing = self.current.replace(scene);
            self.crossfade_position = 0.0;
            return;
        }

        if let Some(previous) = self.pending_scene.take() {
            self.dispose(Retired::Scene(previous));
        }
        // Звук стоит, поэтому хвост прошлой сцены не нужен, а реверберация сразу берёт новые настройки
        self.reverb.clear();
        let settings = scene.runtime.reverb_settings();
        self.reverb_decay.set_immediate(settings.decay_seconds);
        self.reverb_damping.set_immediate(settings.damping);
        self.reverb_level.set_immediate(settings.level);
        if let Some(previous) = self.current.replace(scene) {
            self.dispose(Retired::Scene(previous));
        }
        if let Some(previous) = self.outgoing.take() {
            self.dispose(Retired::Scene(previous));
        }
        self.crossfade_position = 1.0;
        if self.status == PlaybackStatus::Idle {
            self.status = PlaybackStatus::Paused;
        }
    }

    fn start_playing(&mut self) {
        let is_silent = !self.is_audible();
        let Some(current) = self.current.as_mut() else {
            return;
        };
        if is_silent {
            current.runtime.finish_choice_transitions();
        }
        self.status = PlaybackStatus::Playing;
        self.timer_expired = false;
        self.transport_step = 1.0 / (PLAY_FADE_SECONDS * self.sample_rate);
    }

    fn begin_stopping(&mut self, fade_seconds: f32) {
        if !self.is_audible() {
            return;
        }
        if let Some(scene) = self.current.as_mut() {
            scene.runtime.release_strokes();
        }
        self.status = PlaybackStatus::Stopping;
        self.transport_step = -1.0 / (fade_seconds * self.sample_rate);
    }

    #[inline]
    fn render_frame(&mut self) -> (f32, f32) {
        let Some(current) = self.current.as_mut() else {
            return (0.0, 0.0);
        };
        let mut frame = current.runtime.render_frame();
        let settings = current.runtime.reverb_settings();
        if let Some(outgoing) = self.outgoing.as_mut() {
            let outgoing_frame = outgoing.runtime.render_frame();
            self.crossfade_position = (self.crossfade_position + self.crossfade_step).min(1.0);
            let angle = self.crossfade_position * FRAC_PI_2;
            frame = frame.scaled(angle.sin());
            frame += outgoing_frame.scaled(angle.cos());
            if self.crossfade_position >= 1.0
                && let Some(finished) = self.outgoing.take()
            {
                self.dispose(Retired::Scene(finished));
            }
        }

        let wet = self.render_reverb(&frame, settings.decay_seconds, settings.damping, settings.level);
        let mixed_left = frame.dry_left + wet.0;
        let mixed_right = frame.dry_right + wet.1;
        let compressor_gain = self.compressor.process(mixed_left, mixed_right);
        self.advance_transport();
        // Квадрат даёт плавное по слуху затухание: линейный спад громкости в конце звучит обрывисто
        let transport = self.transport_gain * self.transport_gain;
        let gain = compressor_gain * OUTPUT_GAIN * transport * self.volume.next();
        (soft_clip(mixed_left * gain), soft_clip(mixed_right * gain))
    }

    #[inline]
    fn render_reverb(&mut self, frame: &LayerFrame, decay_seconds: f32, damping: f32, level: f32) -> (f32, f32) {
        self.reverb_decay.set_target(decay_seconds);
        self.reverb_damping.set_target(damping);
        self.reverb_level.set_target(level);
        self.reverb.set_decay(self.reverb_decay.next());
        self.reverb.set_damping(self.reverb_damping.next());
        let wet_level = self.reverb_level.next();
        let (wet_left, wet_right) = self.reverb.process(frame.send_left, frame.send_right);
        (wet_left * wet_level, wet_right * wet_level)
    }

    #[inline]
    fn advance_transport(&mut self) {
        if self.transport_step != 0.0 {
            self.transport_gain = (self.transport_gain + self.transport_step).clamp(0.0, 1.0);
            if self.transport_step > 0.0 && self.transport_gain >= 1.0 {
                self.transport_step = 0.0;
            } else if self.transport_step < 0.0 && self.transport_gain <= 0.0 {
                self.transport_step = 0.0;
                self.status = PlaybackStatus::Paused;
            }
        }
        if self.status != PlaybackStatus::Playing {
            return;
        }
        match self.timer_samples_left {
            Some(0) => {
                self.timer_samples_left = None;
                self.is_timer_automatic = false;
                self.timer_expired = true;
                self.finish_session(SessionEndReason::Timer);
                self.begin_stopping(TIMER_FADE_SECONDS);
            }
            Some(samples_left) => self.timer_samples_left = Some(samples_left - 1),
            None => {}
        }
    }

    /// Отдаёт отыгравшие сцены и сеансы управляющей стороне для освобождения памяти.
    fn dispose(&mut self, runtime: Retired) {
        let Err(TrySendError::Full(runtime) | TrySendError::Disconnected(runtime)) = self.garbage.try_send(runtime)
        else {
            return;
        };
        // Управляющая сторона ограничивает число сцен, которые ещё не вернулись из аудиопотока.
        self.stalled_garbage[self.stalled_count] = Some(runtime);
        self.stalled_count += 1;
    }

    fn release_stalled_garbage(&mut self) {
        while self.stalled_count > 0 {
            let slot = &mut self.stalled_garbage[self.stalled_count - 1];
            let Some(runtime) = slot.take() else {
                unreachable!("занятая ячейка должна содержать сцену");
            };
            if let Err(TrySendError::Full(runtime) | TrySendError::Disconnected(runtime)) =
                self.garbage.try_send(runtime)
            {
                *slot = Some(runtime);
                return;
            }
            self.stalled_count -= 1;
        }
    }

    fn publish_state(&mut self, sum_of_squares: f32, frame_count: usize) {
        let rms = if frame_count > 0 { (sum_of_squares / (2 * frame_count) as f32).sqrt() } else { 0.0 };
        self.level += (rms - self.level) * LEVEL_METER_SMOOTHING;
        let timer_milliseconds = self.timer_samples_left.map_or(NO_TIMER, |samples| {
            ((samples as f64 / f64::from(self.sample_rate)) * 1000.0).min(f64::from(NO_TIMER - 1)) as u32
        });
        let mut bells = [BellNote::default(); VOICE_COUNT];
        let mut count = 0;
        if self.is_audible()
            && self.pending_scene.is_none()
            && let Some(scene) = &self.current
        {
            let gain = self.volume.value()
                * self.transport_gain
                * self.transport_gain
                * (self.crossfade_position * FRAC_PI_2).sin();
            for note in scene.runtime.sounding_bells().take(VOICE_COUNT) {
                // Ключ сцены растёт с каждой загрузкой, поэтому и номера ударов только растут.
                let strike = (scene.key << 16).wrapping_add(note.strike);
                bells[count] = BellNote { level: note.level * gain, strike, ..note };
                count += 1;
            }
        }
        let rhythm = if self.pending_scene.is_none() {
            self.current.as_ref().and_then(|scene| scene.runtime.rhythm_position())
        } else {
            None
        };
        self.shared.snapshot_version.fetch_add(1, Ordering::SeqCst);
        self.shared.has_rhythm.store(rhythm.is_some(), Ordering::SeqCst);
        if let Some(RhythmPosition { beat, bpm }) = rhythm {
            for (shared, value) in self.shared.rhythm.iter().zip([beat, bpm]) {
                shared.store(value.to_bits(), Ordering::SeqCst);
            }
        }
        self.shared.bell_count.store(count as u8, Ordering::SeqCst);
        for (bell, (midi, level, strike)) in bells[..count].iter().zip(&self.shared.bells) {
            midi.store(bell.midi, Ordering::SeqCst);
            strike.store(bell.strike, Ordering::SeqCst);
            level.store(bell.level.to_bits(), Ordering::SeqCst);
        }
        self.shared.status.store(self.status as u8, Ordering::SeqCst);
        self.shared.timer_remaining_milliseconds.store(timer_milliseconds, Ordering::SeqCst);
        self.shared.timer_expired.store(self.timer_expired, Ordering::SeqCst);
        self.shared.level.store(self.level.to_bits(), Ordering::SeqCst);
        self.shared.applied_command.store(self.applied_command, Ordering::SeqCst);
        self.shared.current_scene_key.store(self.current.as_ref().map_or(0, |scene| scene.key), Ordering::SeqCst);
        self.shared.pending_scene_key.store(self.pending_scene.as_ref().map_or(0, |scene| scene.key), Ordering::SeqCst);
        self.shared.session_id.store(self.session.as_ref().map_or(0, |session| session.id), Ordering::SeqCst);
        if let Some(session) = &self.session {
            let remaining = (session.remaining as f64 * 1000.0 / f64::from(self.sample_rate)).ceil();
            self.shared.stage_index.store(session.index as u8, Ordering::SeqCst);
            self.shared.stage_remaining_milliseconds.store(remaining as u32, Ordering::SeqCst);
            let is_entering = self.current.as_ref().is_none_or(|scene| scene.key != session.scene_key());
            self.shared.stage_entering.store(is_entering, Ordering::SeqCst);
        }
        if let Some((id, reason)) = self.ended_session {
            let is_finishing = match reason {
                SessionEndReason::FinalScene => self.outgoing.is_some() || self.pending_scene.is_some(),
                SessionEndReason::Replaced => false,
                _ => self.status == PlaybackStatus::Stopping,
            };
            self.shared.ended_session_id.store(id, Ordering::SeqCst);
            self.shared.session_finishing.store(is_finishing, Ordering::SeqCst);
            self.shared.session_end_reason.store(reason as u8, Ordering::SeqCst);
        } else {
            self.shared.session_end_reason.store(0, Ordering::SeqCst);
        }
        self.shared.snapshot_version.fetch_add(1, Ordering::SeqCst);
    }
}
