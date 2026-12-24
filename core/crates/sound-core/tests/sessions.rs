mod common;

use common::{SAMPLE_RATE, evening_session, render, seconds_to_frames};
use sound_core::{
    EngineError, PlaybackStatus, Scenario, Scene, SceneError, SessionEndReason, SessionRequest, SessionScene, create,
};

#[test]
fn evening_scales_duration_and_is_independent_of_block_size() {
    for (scale, expected) in [(0.5, 150.0), (1.0, 300.0), (2.0, 600.0)] {
        let (mut controller, mut processor) = create(SAMPLE_RATE);
        let mut request = evening_session([300.0, 600.0, 300.0], false);
        request.duration_scale = scale;
        controller.start_session(&request).unwrap();
        processor.render(&mut [], &mut []);
        let session = controller.state().session.unwrap();
        assert_eq!(session.remaining_seconds, expected);
    }

    let (mut small_controller, mut small) = create(SAMPLE_RATE);
    let (mut large_controller, mut large) = create(SAMPLE_RATE);
    let request = evening_session([1.5, 2.0, 2.5], false);
    small_controller.start_session(&request).unwrap();
    large_controller.start_session(&request).unwrap();
    let frames = seconds_to_frames(8.0);
    assert_eq!(render(&mut small, frames, 64), render(&mut large, frames, 1013));
    assert!(small_controller.state().session.is_none());
    assert_eq!(small_controller.state().status, PlaybackStatus::Stopping);
}

#[test]
fn evening_rescales_note_onsets_and_stops_triggering_notes_in_the_background() {
    for scale in [0.5, 1.0, 2.0] {
        let (mut controller, mut processor) = create(SAMPLE_RATE);
        let mut request = evening_session([8.0, 8.0, 30.0], false);
        request.duration_scale = scale;
        controller.start_session(&request).unwrap();
        render(&mut processor, seconds_to_frames(0.9 * scale), 512);
        assert!(controller.state().bells.iter().all(|note| note.level == 0.0));
        render(&mut processor, seconds_to_frames(0.7 * scale), 512);
        assert!(controller.state().bells.iter().any(|note| note.level > 0.0));

        for _ in 0..2 {
            let stage = controller.state().session.unwrap();
            controller.next_stage(stage.id, stage.stage_index).unwrap();
            processor.render(&mut [], &mut []);
        }
        render(&mut processor, seconds_to_frames(8.0), 512);
        assert!(controller.state().bells.iter().all(|note| note.level == 0.0));
        assert_eq!(controller.state().session.unwrap().stage_index, 2);
    }
}

#[test]
fn stage_commands_are_scoped_and_pause_freezes_the_countdown() {
    let (mut controller, mut processor) = create(SAMPLE_RATE);
    controller.start_session(&evening_session([5.0; 3], true)).unwrap();
    render(&mut processor, seconds_to_frames(1.0), 512);
    let first = controller.state().session.unwrap();
    assert_eq!(first.remaining_seconds, 4.0);

    controller.pause().unwrap();
    render(&mut processor, seconds_to_frames(2.0), 512);
    assert_eq!(controller.state().status, PlaybackStatus::Paused);
    assert_eq!(controller.state().session, Some(first));
    controller.extend_stage(first.id, first.stage_index, 3.0).unwrap();
    processor.render(&mut [], &mut []);
    assert_eq!(controller.state().session.unwrap().remaining_seconds, 7.0);

    controller.next_stage(first.id, first.stage_index).unwrap();
    controller.next_stage(first.id, first.stage_index).unwrap();
    controller.extend_stage(first.id, first.stage_index, 9.0).unwrap();
    processor.render(&mut [], &mut []);
    let (state, scene, session) = controller.playback_snapshot();
    assert_eq!(state.status, PlaybackStatus::Paused);
    assert_eq!(scene.unwrap().scene_id, "evening-lamp");
    let second = session.unwrap();
    assert_eq!((second.stage_name, second.remaining_seconds), ("Затихание", 5.0));
    let id = second.id;
    controller.play().unwrap();
    render(&mut processor, seconds_to_frames(1.0), 512);
    assert_eq!(controller.state().session.unwrap().remaining_seconds, 4.0);

    controller.end_session(id).unwrap();
    processor.render(&mut [], &mut []);
    let result = controller.state().session_result.unwrap();
    assert_eq!(result.id, id);
    assert_eq!(result.reason, SessionEndReason::Stopped);
    assert!(result.is_finishing);
    render(&mut processor, seconds_to_frames(2.0), 512);
    let (state, scene, session) = controller.playback_snapshot();
    assert_eq!(state.status, PlaybackStatus::Paused);
    assert!(session.is_none());
    assert!(!state.session_result.unwrap().is_finishing);
    assert_eq!(scene.unwrap().scene_id, "evening-lamp");
}

#[test]
fn both_finales_and_the_global_timer_are_owned_by_the_engine() {
    for (sleep, timer, expected, status, reason, final_status) in [
        (true, None, "sleep", PlaybackStatus::Playing, SessionEndReason::FinalScene, PlaybackStatus::Playing),
        (false, None, "evening-lamp", PlaybackStatus::Stopping, SessionEndReason::Silence, PlaybackStatus::Paused),
        (true, Some(3.0), "evening-lamp", PlaybackStatus::Stopping, SessionEndReason::Timer, PlaybackStatus::Paused),
    ] {
        let (mut controller, mut processor) = create(SAMPLE_RATE);
        controller.set_timer(timer).unwrap();
        controller.start_session(&evening_session([1.0; 3], sleep)).unwrap();
        processor.render(&mut [], &mut []);
        let session_id = controller.state().session.unwrap().id;
        render(&mut processor, seconds_to_frames(3.25), 512);
        let (state, scene, session) = controller.playback_snapshot();
        assert_eq!(state.status, status);
        assert_eq!(state.timer_expired, timer.is_some());
        assert!(session.is_none());
        assert_eq!(scene.unwrap().scene_id, expected);
        let result = state.session_result.unwrap();
        assert_eq!((result.id, result.reason), (session_id, reason));
        assert!(result.is_finishing);

        render(&mut processor, seconds_to_frames(21.0), 512);
        let state = controller.state();
        assert_eq!(state.status, final_status);
        let result = state.session_result.unwrap();
        assert_eq!((result.id, result.reason), (session_id, reason));
        assert!(!result.is_finishing);
    }
}

#[test]
fn replaces_a_session_without_reporting_a_fade_to_silence() {
    let (mut controller, mut processor) = create(SAMPLE_RATE);
    let request = evening_session([5.0; 3], false);
    controller.start_session(&request).unwrap();
    processor.render(&mut [], &mut []);
    let first_id = controller.state().session.unwrap().id;

    controller.start_session(&request).unwrap();
    processor.render(&mut [], &mut []);
    let state = controller.state();
    let result = state.session_result.unwrap();
    let second_id = state.session.unwrap().id;
    assert_ne!(first_id, second_id);
    assert_eq!((result.id, result.reason), (first_id, SessionEndReason::Replaced));
    assert!(!result.is_finishing);

    let next_scene = Scene::from_json(include_str!("../../../../scenes/focus.json")).unwrap();
    controller.load_scene(&next_scene).unwrap();
    processor.render(&mut [], &mut []);
    let state = controller.state();
    let result = state.session_result.unwrap();
    assert!(state.session.is_none());
    assert_eq!((result.id, result.reason), (second_id, SessionEndReason::Replaced));
    assert!(!result.is_finishing);
    assert_eq!(state.status, PlaybackStatus::Playing);
}

#[test]
fn focus_publishes_the_actual_scene_during_automatic_transitions() {
    let scenario = Scenario::from_json(include_str!("../../../../scenarios/focus-break.json")).unwrap();
    let groove = Scene::from_json(include_str!("../../../../scenes/groove.json")).unwrap();
    let relax = Scene::from_json(include_str!("../../../../scenes/relax.json")).unwrap();
    let request = SessionRequest {
        scenario,
        scenes: [groove.clone(), relax, groove]
            .into_iter()
            .map(|scene| SessionScene { scene, knobs: Default::default() })
            .collect(),
        stage_seconds: Some(vec![5.0; 3]),
        duration_scale: 1.0,
        play_final_scene: false,
    };
    let (mut controller, mut processor) = create(SAMPLE_RATE);
    controller.start_session(&request).unwrap();
    processor.render(&mut [], &mut []);
    for (index, expected) in ["groove", "relax", "groove"].into_iter().enumerate() {
        let (_, scene, session) = controller.playback_snapshot();
        assert_eq!(scene.unwrap().scene_id, expected);
        let stage = session.unwrap();
        assert_eq!(stage.stage_index, index);
        assert!(!stage.is_entering);
        assert_eq!(stage.remaining_seconds, 5.0);
        render(&mut processor, seconds_to_frames(5.0), 512);
    }
    assert!(controller.state().session.is_none());
}

#[test]
fn rejects_an_incompatible_base_before_changing_playback() {
    let (mut controller, mut processor) = create(SAMPLE_RATE);
    let mut request = evening_session([1.0; 3], false);
    request.scenes[0].scene.layers.remove(0);
    let error = controller.start_session(&request).unwrap_err();
    assert!(error.to_string().contains("слой нот «keys»"));
    processor.render(&mut [], &mut []);
    assert_eq!(controller.state().status, PlaybackStatus::Idle);
    assert!(controller.state().session.is_none());
}

#[test]
fn unreadable_json_is_reported_as_a_format_error() {
    let (mut controller, _processor) = create(SAMPLE_RATE);
    assert!(matches!(controller.start_session_json("{}"), Err(EngineError::Scene(SceneError::Format(_)))));
    assert!(matches!(Scenario::from_json("{}"), Err(SceneError::Format(_))));
}
