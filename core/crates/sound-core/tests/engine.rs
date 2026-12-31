mod common;

use common::{OTHER_SCENE, SAMPLE_RATE, TEST_SCENE, evening_session, peak, render, rms, seconds_to_frames};
use sound_core::{
    Controller, EngineError, LayerSpec, PAUSE_FADE_SECONDS, PlaybackStatus, Processor, Scene, TIMER_FADE_SECONDS,
    create,
};

fn create_playing(scene_json: &str) -> (Controller, Processor) {
    let (mut controller, processor) = create(SAMPLE_RATE);
    controller.load_scene_json(scene_json).unwrap();
    controller.play().unwrap();
    (controller, processor)
}

fn scene_with_seed(seed: u64) -> Scene {
    let mut scene = Scene::from_json(TEST_SCENE).unwrap();
    scene.seed = seed;
    scene
}

#[test]
fn same_seed_gives_same_sound() {
    let (_first_controller, mut first) = create_playing(TEST_SCENE);
    let (_second_controller, mut second) = create_playing(TEST_SCENE);
    let first_output = render(&mut first, seconds_to_frames(5.0), 512);
    let second_output = render(&mut second, seconds_to_frames(5.0), 512);
    assert_eq!(first_output, second_output);
}

#[test]
fn different_seed_gives_different_sound() {
    let (mut first_controller, mut first) = create(SAMPLE_RATE);
    let (mut second_controller, mut second) = create(SAMPLE_RATE);
    first_controller.load_scene(&scene_with_seed(1)).unwrap();
    second_controller.load_scene(&scene_with_seed(2)).unwrap();
    first_controller.play().unwrap();
    second_controller.play().unwrap();
    let first_output = render(&mut first, seconds_to_frames(3.0), 512);
    let second_output = render(&mut second, seconds_to_frames(3.0), 512);
    assert_ne!(first_output, second_output);
}

#[test]
fn block_size_does_not_change_sound() {
    let (_small_controller, mut small_blocks) = create_playing(TEST_SCENE);
    let (_large_controller, mut large_blocks) = create_playing(TEST_SCENE);
    let small_output = render(&mut small_blocks, seconds_to_frames(4.0), 64);
    let large_output = render(&mut large_blocks, seconds_to_frames(4.0), 1013);
    assert_eq!(small_output, large_output);
}

#[test]
fn wooden_chimes_need_wind_to_strike() {
    let mut scene = Scene::from_json(TEST_SCENE).unwrap();
    scene.layers.retain(|layer| matches!(layer, LayerSpec::WoodChimes(_)));
    scene.knobs.clear();
    let LayerSpec::WoodChimes(chimes) = &mut scene.layers[0] else {
        panic!("в сцене нет деревянных подвесок");
    };
    chimes.params.insert("level".to_owned(), 0.18);
    chimes.params.insert("breezeLevel".to_owned(), 0.0);
    let (mut controller, mut processor) = create(SAMPLE_RATE);
    controller.load_scene(&scene).unwrap();
    controller.play().unwrap();
    let (left, right) = render(&mut processor, seconds_to_frames(8.0), 512);
    assert!(peak(&left).max(peak(&right)) > 0.08);

    let LayerSpec::WoodChimes(chimes) = &mut scene.layers[0] else { unreachable!() };
    chimes.params.insert("gustStrength".to_owned(), 0.0);
    let (mut controller, mut processor) = create(SAMPLE_RATE);
    controller.load_scene(&scene).unwrap();
    controller.play().unwrap();
    let (left, right) = render(&mut processor, seconds_to_frames(4.0), 512);
    assert!(left.iter().chain(&right).all(|sample| *sample == 0.0));
}

#[test]
fn output_is_finite_audible_and_within_range() {
    let (_controller, mut processor) = create_playing(TEST_SCENE);
    let (left, right) = render(&mut processor, seconds_to_frames(30.0), 512);
    assert!(left.iter().chain(&right).all(|sample| sample.is_finite()));
    assert!(peak(&left).max(peak(&right)) <= 1.0);
    let tail = seconds_to_frames(10.0)..;
    assert!(rms(&left[tail.clone()]) > 0.005, "звук слишком тихий: {}", rms(&left[tail]));
}

#[test]
fn stays_idle_without_scene() {
    let (mut controller, mut processor) = create(SAMPLE_RATE);
    controller.play().unwrap();
    let (left, _) = render(&mut processor, 4800, 512);
    assert!(left.iter().all(|sample| *sample == 0.0));
    assert_eq!(controller.state().status, PlaybackStatus::Idle);
}

#[test]
fn loaded_scene_is_silent_until_play() {
    let (mut controller, mut processor) = create(SAMPLE_RATE);
    controller.load_scene_json(TEST_SCENE).unwrap();
    let (left, _) = render(&mut processor, 4800, 512);
    assert!(left.iter().all(|sample| *sample == 0.0));
    assert_eq!(controller.state().status, PlaybackStatus::Paused);
}

#[test]
fn pause_fades_out_and_resume_fades_in() {
    let (mut controller, mut processor) = create_playing(TEST_SCENE);
    render(&mut processor, seconds_to_frames(5.0), 512);
    assert_eq!(controller.state().status, PlaybackStatus::Playing);

    controller.pause().unwrap();
    let (fading, _) = render(&mut processor, seconds_to_frames(0.5), 512);
    assert_eq!(controller.state().status, PlaybackStatus::Stopping);
    assert!(fading.iter().any(|sample| *sample != 0.0));

    render(&mut processor, seconds_to_frames(PAUSE_FADE_SECONDS), 512);
    assert_eq!(controller.state().status, PlaybackStatus::Paused);
    let (silent, _) = render(&mut processor, 4800, 512);
    assert!(silent.iter().all(|sample| *sample == 0.0));

    controller.play().unwrap();
    let (resumed, _) = render(&mut processor, seconds_to_frames(3.0), 512);
    assert_eq!(controller.state().status, PlaybackStatus::Playing);
    assert!(rms(&resumed[seconds_to_frames(2.0)..]) > 0.005);
}

#[test]
fn timer_fades_out_and_pauses() {
    let (mut controller, mut processor) = create(SAMPLE_RATE);
    controller.load_scene_json(TEST_SCENE).unwrap();
    controller.set_timer(Some(2.0)).unwrap();
    controller.play().unwrap();

    render(&mut processor, seconds_to_frames(1.0), 512);
    let remaining = controller.state().timer_remaining_seconds.unwrap();
    assert!(remaining > 0.9 && remaining < 1.1, "осталось {remaining} с");

    render(&mut processor, seconds_to_frames(1.5), 512);
    assert_eq!(controller.state().status, PlaybackStatus::Stopping);
    assert_eq!(controller.state().timer_remaining_seconds, None);
    assert!(controller.state().timer_expired);

    render(&mut processor, seconds_to_frames(TIMER_FADE_SECONDS), 512);
    assert_eq!(controller.state().status, PlaybackStatus::Paused);
    assert!(controller.state().timer_expired);

    controller.play().unwrap();
    processor.render(&mut [], &mut []);
    assert!(!controller.state().timer_expired);
}

#[test]
fn timer_counts_only_playing_frames() {
    let (mut controller, mut processor) = create(SAMPLE_RATE);
    controller.load_scene_json(TEST_SCENE).unwrap();
    controller.set_timer(Some(10.0)).unwrap();
    let frame_count = seconds_to_frames(1.0);
    let mut left = vec![0.0; frame_count];
    let mut right = vec![0.0; frame_count];

    processor.render(&mut left, &mut right);
    assert_eq!(controller.state().timer_remaining_seconds, Some(10.0));

    controller.play().unwrap();
    processor.render(&mut left, &mut right);
    assert_eq!(controller.state().timer_remaining_seconds, Some(9.0));

    controller.pause().unwrap();
    processor.render(&mut left, &mut right);
    assert_eq!(controller.state().timer_remaining_seconds, Some(9.0));
}

#[test]
fn disabled_timer_does_not_stop_playback() {
    let (mut controller, mut processor) = create(SAMPLE_RATE);
    controller.load_scene_json(TEST_SCENE).unwrap();
    controller.set_timer(Some(1.0)).unwrap();
    controller.set_timer(None).unwrap();
    controller.play().unwrap();
    render(&mut processor, seconds_to_frames(3.0), 512);
    assert_eq!(controller.state().status, PlaybackStatus::Playing);
}

/// Сцена для засыпания: сама ставит таймер на две секунды.
fn sleep_scene() -> Scene {
    let mut scene = Scene::from_json(TEST_SCENE).unwrap();
    scene.id = "sleepy".to_owned();
    scene.timer_seconds = Some(2.0);
    scene
}

fn remaining_seconds(controller: &Controller, processor: &mut Processor) -> Option<f32> {
    processor.render(&mut [], &mut []);
    controller.state().timer_remaining_seconds
}

#[test]
fn sleep_scene_sets_its_timer_again_after_it_expires() {
    let (mut controller, mut processor) = create(SAMPLE_RATE);
    controller.load_scene(&sleep_scene()).unwrap();
    assert_eq!(remaining_seconds(&controller, &mut processor), Some(2.0));
    controller.play().unwrap();
    render(&mut processor, seconds_to_frames(2.5 + TIMER_FADE_SECONDS), 512);
    assert_eq!(controller.state().status, PlaybackStatus::Paused);
    assert_eq!(controller.state().timer_remaining_seconds, None);

    // Пуск с экрана блокировки доходит до ядра одной командой Play.
    controller.play().unwrap();
    assert_eq!(remaining_seconds(&controller, &mut processor), Some(2.0));
    render(&mut processor, seconds_to_frames(2.5), 512);
    assert_eq!(controller.state().status, PlaybackStatus::Stopping);
}

#[test]
fn chosen_timer_wins_over_the_automatic_one() {
    let (mut controller, mut processor) = create(SAMPLE_RATE);
    controller.load_scene(&sleep_scene()).unwrap();
    // Выбор и пуск приходят подряд, до того как приложение прочитает новое состояние.
    controller.set_timer(Some(900.0)).unwrap();
    controller.play().unwrap();
    assert_eq!(remaining_seconds(&controller, &mut processor), Some(900.0));
    controller.load_scene_json(OTHER_SCENE).unwrap();
    assert_eq!(remaining_seconds(&controller, &mut processor), Some(900.0));
    controller.load_scene(&sleep_scene()).unwrap();
    assert_eq!(remaining_seconds(&controller, &mut processor), Some(900.0));
}

#[test]
fn automatic_timer_does_not_stop_the_next_scene() {
    let (mut controller, mut processor) = create(SAMPLE_RATE);
    controller.load_scene(&sleep_scene()).unwrap();
    controller.play().unwrap();
    render(&mut processor, seconds_to_frames(2.0), 512);
    assert!(controller.state().timer_remaining_seconds.is_some_and(|seconds| seconds < 0.01));
    controller.load_scene_json(OTHER_SCENE).unwrap();
    render(&mut processor, seconds_to_frames(3.0), 512);
    assert_eq!(controller.state().status, PlaybackStatus::Playing);
    assert_eq!(controller.state().timer_remaining_seconds, None);
}

#[test]
fn extended_automatic_timer_belongs_to_the_user() {
    let (mut controller, mut processor) = create(SAMPLE_RATE);
    controller.load_scene(&sleep_scene()).unwrap();
    controller.extend_timer(600.0).unwrap();
    controller.load_scene_json(OTHER_SCENE).unwrap();
    assert_eq!(remaining_seconds(&controller, &mut processor), Some(602.0));
}

#[test]
fn declined_timer_returns_only_with_a_new_choice_of_the_scene() {
    let (mut controller, mut processor) = create(SAMPLE_RATE);
    controller.load_scene(&sleep_scene()).unwrap();
    controller.set_timer(None).unwrap();
    controller.play().unwrap();
    assert_eq!(remaining_seconds(&controller, &mut processor), None);
    controller.load_scene(&sleep_scene()).unwrap();
    assert_eq!(remaining_seconds(&controller, &mut processor), None);
    controller.load_scene_json(OTHER_SCENE).unwrap();
    controller.load_scene(&sleep_scene()).unwrap();
    assert_eq!(remaining_seconds(&controller, &mut processor), Some(2.0));
}

#[test]
fn session_drops_the_automatic_timer() {
    let (mut controller, mut processor) = create(SAMPLE_RATE);
    controller.load_scene(&sleep_scene()).unwrap();
    controller.start_session(&evening_session([5.0; 3], false)).unwrap();
    assert_eq!(remaining_seconds(&controller, &mut processor), None);
}

#[test]
fn scene_timer_must_be_positive() {
    let (mut controller, _processor) = create(SAMPLE_RATE);
    for seconds in [0.0, -1.0, f32::NAN] {
        let mut scene = sleep_scene();
        scene.timer_seconds = Some(seconds);
        assert!(matches!(controller.load_scene(&scene), Err(EngineError::Scene(_))));
    }
}

#[test]
fn knob_changes_sound() {
    let (mut dark_controller, mut dark) = create_playing(TEST_SCENE);
    let (mut bright_controller, mut bright) = create_playing(TEST_SCENE);
    dark_controller.set_knob("brightness", 0.0).unwrap();
    bright_controller.set_knob("brightness", 1.0).unwrap();
    let dark_output = render(&mut dark, seconds_to_frames(3.0), 512);
    let bright_output = render(&mut bright, seconds_to_frames(3.0), 512);
    assert_ne!(dark_output, bright_output);
}

#[test]
fn unknown_knob_is_rejected() {
    let (mut controller, _processor) = create_playing(TEST_SCENE);
    assert_eq!(controller.set_knob("loudness", 0.5), Err(EngineError::UnknownKnob("loudness".to_owned())));
}

#[test]
fn invalid_arguments_are_rejected_without_queueing_a_command() {
    use sound_core::StrokeEvent;
    let (mut controller, _processor) = create_playing(TEST_SCENE);
    let queued = controller.queued_command();
    for position in [f32::NAN, f32::INFINITY] {
        assert!(matches!(controller.set_knob("brightness", position), Err(EngineError::InvalidArgument(_))));
    }
    for (x, y) in [(1.1, 0.5), (0.5, 16.1), (f32::NAN, 0.5)] {
        for event in [StrokeEvent::Begin { x, y }, StrokeEvent::Move { x, y }] {
            assert_eq!(
                controller.stroke(1, event),
                Err(EngineError::InvalidArgument("координаты штриха вне поверхности"))
            );
        }
    }
    for seconds in [0.0, 86_401.0, f32::NAN] {
        assert!(matches!(controller.extend_stage(1, 0, seconds), Err(EngineError::InvalidArgument(_))));
    }
    assert_eq!(controller.queued_command(), queued);
}

#[test]
fn knobs_follow_the_latest_scene() {
    let (mut controller, _processor) = create_playing(TEST_SCENE);
    controller.load_scene_json(OTHER_SCENE).unwrap();
    assert!(matches!(controller.set_knob("brightness", 0.5), Err(EngineError::UnknownKnob(_))));
}

#[test]
fn scene_switch_keeps_playing_without_gaps() {
    let (mut controller, mut processor) = create_playing(TEST_SCENE);
    render(&mut processor, seconds_to_frames(4.0), 512);
    controller.load_scene_json(OTHER_SCENE).unwrap();
    let (left, right) = render(&mut processor, seconds_to_frames(6.0), 512);
    assert_eq!(controller.state().status, PlaybackStatus::Playing);
    assert!(left.iter().chain(&right).all(|sample| sample.is_finite()));
    // Во время смены звук не проваливается в тишину
    for window in left.chunks(seconds_to_frames(0.25)) {
        assert!(rms(window) > 0.002, "провал громкости при смене сцены: {}", rms(window));
    }
}

#[test]
fn reports_level_while_playing() {
    let (controller, mut processor) = create_playing(TEST_SCENE);
    render(&mut processor, seconds_to_frames(3.0), 512);
    assert!(controller.state().level > 0.0);
}

#[test]
fn volume_scales_output() {
    let (_loud_controller, mut loud) = create_playing(TEST_SCENE);
    let (quiet_controller, mut quiet) = create_playing(TEST_SCENE);
    quiet_controller.set_volume(0.5);
    let (loud_left, _) = render(&mut loud, seconds_to_frames(3.0), 512);
    let (quiet_left, _) = render(&mut quiet, seconds_to_frames(3.0), 512);
    let ratio = rms(&quiet_left[seconds_to_frames(1.0)..]) / rms(&loud_left[seconds_to_frames(1.0)..]);
    assert!((ratio - 0.5).abs() < 0.05, "отношение громкостей {ratio}");
}

#[test]
fn queued_scene_preserves_the_current_crossfade() {
    let (mut reference_controller, mut reference) = create_playing(TEST_SCENE);
    let (mut controller, mut processor) = create_playing(TEST_SCENE);
    for (controller, processor) in [(&mut reference_controller, &mut reference), (&mut controller, &mut processor)] {
        render(processor, seconds_to_frames(3.0), 512);
        controller.load_scene_json(OTHER_SCENE).unwrap();
        render(processor, seconds_to_frames(0.25), 512);
    }

    controller.load_scene(&scene_with_seed(99)).unwrap();
    assert_eq!(
        render(&mut processor, seconds_to_frames(1.0), 512),
        render(&mut reference, seconds_to_frames(1.0), 512),
    );
    assert_ne!(
        render(&mut processor, seconds_to_frames(5.0), 512),
        render(&mut reference, seconds_to_frames(5.0), 512),
    );
}

#[test]
fn bell_meter_follows_the_sounding_scene() {
    let (mut controller, mut processor) = create_playing(TEST_SCENE);
    render(&mut processor, seconds_to_frames(1.1), 512);
    assert!(controller.state().bells.iter().all(|note| note.level == 0.0));
    render(&mut processor, seconds_to_frames(0.2), 512);
    let notes = controller.state().bells;
    let active: Vec<_> = notes.iter().filter(|note| note.level > 0.0).collect();
    assert_eq!(active.len(), 1);
    assert!([72, 74, 76, 79, 81, 84, 86, 88, 91, 93].contains(&active[0].midi));
    controller.load_scene_json(OTHER_SCENE).unwrap();
    render(&mut processor, 64, 64);
    assert!(controller.state().bells.iter().all(|note| note.level == 0.0));
}

#[test]
fn bell_strikes_keep_their_numbers_through_a_pause_and_grow_after_a_reload() {
    let (mut controller, mut processor) = create_playing(TEST_SCENE);
    let strikes = |controller: &Controller| -> Vec<u32> {
        controller.state().bells.iter().filter(|note| note.level > 0.0).map(|note| note.strike).collect()
    };
    render(&mut processor, seconds_to_frames(1.3), 512);
    let before = strikes(&controller);
    controller.pause().unwrap();
    render(&mut processor, seconds_to_frames(0.05), 512);
    controller.play().unwrap();
    render(&mut processor, seconds_to_frames(0.05), 512);
    assert!(!before.is_empty());
    assert!(before.iter().all(|strike| strikes(&controller).contains(strike)));

    let last = strikes(&controller).into_iter().max().unwrap();
    controller.load_scene_json(TEST_SCENE).unwrap();
    render(&mut processor, seconds_to_frames(1.3), 512);
    let reloaded = strikes(&controller);
    assert!(!reloaded.is_empty() && reloaded.iter().all(|strike| *strike > last));
}

#[test]
fn rhythm_position_follows_the_sound_and_waits_on_pause() {
    let (mut controller, mut processor) = create_playing(TEST_SCENE);
    render(&mut processor, seconds_to_frames(1.0), 512);
    let rhythm = controller.state().rhythm.unwrap();
    assert_eq!(rhythm.bpm, 64.0);
    assert!((rhythm.beat - 64.0 / 60.0).abs() < 0.01, "доля {}", rhythm.beat);

    // Цикл тестовой сцены длится две доли.
    render(&mut processor, seconds_to_frames(1.0), 512);
    let rhythm = controller.state().rhythm.unwrap();
    assert!((rhythm.beat - (2.0 * 64.0 / 60.0 - 2.0)).abs() < 0.01, "доля {}", rhythm.beat);

    controller.pause().unwrap();
    render(&mut processor, seconds_to_frames(PAUSE_FADE_SECONDS + 0.1), 512);
    let paused = controller.state().rhythm;
    render(&mut processor, seconds_to_frames(1.0), 512);
    assert_eq!(controller.state().rhythm, paused);

    controller.load_scene_json(OTHER_SCENE).unwrap();
    render(&mut processor, 64, 64);
    assert_eq!(controller.state().rhythm, None);
}

#[test]
fn stroke_echo_follows_the_path_and_stops_at_its_end() {
    use sound_core::StrokeEvent;
    let mut scene = Scene::from_json(TEST_SCENE).unwrap();
    scene.knobs.clear();
    scene.layers.retain(|layer| matches!(layer, LayerSpec::Stroke(_)));
    scene.params.insert("reverbLevel".into(), 0.0);
    let (mut controller, mut processor) = create(SAMPLE_RATE);
    controller.load_scene(&scene).unwrap();
    controller.play().unwrap();
    let (silence, _) = render(&mut processor, seconds_to_frames(3.0), 256);
    assert_eq!(peak(&silence), 0.0);
    controller.stroke(1, StrokeEvent::Begin { x: 0.1, y: 1.0 }).unwrap();
    controller.stroke(1, StrokeEvent::Move { x: 0.9, y: 1.0 }).unwrap();
    controller.stroke(1, StrokeEvent::End).unwrap();
    let (left, right) = render(&mut processor, seconds_to_frames(2.0), 256);
    let early = seconds_to_frames(0.1)..seconds_to_frames(0.3);
    let late = seconds_to_frames(1.2)..seconds_to_frames(1.4);
    assert!(rms(&left[early.clone()]) > 1.5 * rms(&right[early]));
    assert!(rms(&right[late.clone()]) > 1.5 * rms(&left[late]));
    assert!(peak(&left[seconds_to_frames(1.9)..]) < 0.0001);
}
