//! Ядро генеративного звука: сцены, слои, синтез и состояние воспроизведения.
//!
//! Управляющая сторона ([`Controller`]) и аудиопоток ([`Processor`]) общаются через очереди
//! без блокировок, поэтому `Processor::render` можно вызывать из колбэка звуковой системы.

mod dsp;
mod engine;
mod layers;
mod music;
mod params;
mod rng;
mod runtime;
mod scene;
mod session;

pub use engine::{
    Controller, EngineError, PAUSE_FADE_SECONDS, PLAY_FADE_SECONDS, PlaybackStatus, PlayerState, Processor,
    SCENE_CROSSFADE_SECONDS, SESSION_FINAL_FADE_SECONDS, SceneState, StateReader, TIMER_FADE_SECONDS, create,
};
pub use layers::{BellNote, RhythmPosition, StrokeEvent};
pub use scene::{
    BellsSpec, Curve, Harmony, KnobChoices, KnobSpec, KnobTarget, LayerSpec, RhythmSpec, RhythmStep, Scene, SceneError,
    SimpleLayerSpec,
};
pub use session::{
    BrightnessTarget, Scenario, ScenarioScene, SceneAutomation, SessionEndReason, SessionProgress, SessionRequest,
    SessionResult, SessionScene, SessionSnapshot, StageSound, StageSpec,
};
