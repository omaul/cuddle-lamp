//! Рендер сцены или сеанса в WAV для прослушивания без телефона.

mod wav;

use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::time::Instant;

use sound_core::{Controller, SESSION_FINAL_FADE_SECONDS, Scenario, Scene, SessionRequest, SessionScene, create};

use crate::wav::WavWriter;

const DEFAULT_SECONDS: f32 = 60.0;
const DEFAULT_SAMPLE_RATE: f32 = 48_000.0;
const BLOCK_FRAMES: usize = 512;

const USAGE: &str = "\
Рендер сцены или сеанса в WAV.

Использование:
  sound-render <сцена.json> [параметры]
  sound-render <сценарий.json> --session [параметры]

Параметры:
  -o, --out <файл.wav>      куда записать, по умолчанию <id сцены>.wav
  -s, --seconds <число>     длительность записи, по умолчанию 60 секунд для сцены и полный сеанс для сценария
      --sample-rate <число> частота дискретизации, по умолчанию 48000
      --seed <число>        сид вместо сида из сцены
      --knob <id>=<0..1>    положение ручки, можно указать несколько раз
      --timer <секунды>     включить таймер, после него звук затихает за 20 секунд
      --session             прочитать сценарий и его сцены
      --scenes-dir <путь>   каталог сцен, по умолчанию рядом с каталогом сценария
      --duration-scale <число> множитель длительности этапов и интервалов между нотами
      --sleep               оставить предусмотренную сценарием финальную сцену
  -h, --help                показать эту справку
";

struct Options {
    scene_path: PathBuf,
    output_path: Option<PathBuf>,
    seconds: Option<f32>,
    sample_rate: f32,
    seed: Option<u64>,
    knobs: Vec<(String, f32)>,
    timer_seconds: Option<f32>,
    is_session: bool,
    scenes_dir: Option<PathBuf>,
    duration_scale: f32,
    play_final_scene: bool,
}

fn main() -> ExitCode {
    let arguments: Vec<String> = std::env::args().skip(1).collect();
    if arguments.is_empty() || arguments.iter().any(|argument| argument == "-h" || argument == "--help") {
        print!("{USAGE}");
        return ExitCode::SUCCESS;
    }
    match parse_options(&arguments).and_then(|options| render(&options)) {
        Ok(()) => ExitCode::SUCCESS,
        Err(message) => {
            eprintln!("Ошибка: {message}");
            ExitCode::FAILURE
        }
    }
}

fn parse_options(arguments: &[String]) -> Result<Options, String> {
    let mut options = Options {
        scene_path: PathBuf::new(),
        output_path: None,
        seconds: None,
        sample_rate: DEFAULT_SAMPLE_RATE,
        seed: None,
        knobs: Vec::new(),
        timer_seconds: None,
        is_session: false,
        scenes_dir: None,
        duration_scale: 1.0,
        play_final_scene: false,
    };
    let mut scene_path = None;
    let mut remaining = arguments.iter();
    while let Some(argument) = remaining.next() {
        let mut take_value = || remaining.next().ok_or_else(|| format!("у параметра {argument} нет значения"));
        match argument.as_str() {
            "-o" | "--out" => options.output_path = Some(PathBuf::from(take_value()?)),
            "-s" | "--seconds" => options.seconds = Some(parse_number(argument, take_value()?)?),
            "--sample-rate" => options.sample_rate = parse_number(argument, take_value()?)?,
            "--seed" => options.seed = Some(parse_number(argument, take_value()?)?),
            "--timer" => options.timer_seconds = Some(parse_number(argument, take_value()?)?),
            "--session" => options.is_session = true,
            "--scenes-dir" => options.scenes_dir = Some(PathBuf::from(take_value()?)),
            "--duration-scale" => options.duration_scale = parse_number(argument, take_value()?)?,
            "--sleep" => options.play_final_scene = true,
            "--knob" => {
                let value = take_value()?;
                let Some((knob_id, position)) = value.split_once('=') else {
                    return Err(format!("ручка задаётся как id=положение, получено «{value}»"));
                };
                options.knobs.push((knob_id.to_owned(), parse_number(argument, position)?));
            }
            _ if argument.starts_with('-') => return Err(format!("неизвестный параметр {argument}")),
            _ if scene_path.is_none() => scene_path = Some(PathBuf::from(argument)),
            _ => return Err(format!("лишний аргумент «{argument}»")),
        }
    }
    options.scene_path = scene_path.ok_or("не указан файл сцены или сценария")?;
    if options.seconds.is_some_and(|seconds| !seconds.is_finite() || seconds <= 0.0) {
        return Err("длительность должна быть больше нуля".to_owned());
    }
    if !options.is_session && (options.scenes_dir.is_some() || options.duration_scale != 1.0 || options.play_final_scene) {
        return Err("параметры сценария требуют --session".to_owned());
    }
    Ok(options)
}

fn parse_number<T: std::str::FromStr>(argument: &str, value: &str) -> Result<T, String> {
    value.parse().map_err(|_| format!("значение «{value}» параметра {argument} не число"))
}

fn read_json(path: &Path) -> Result<String, String> {
    std::fs::read_to_string(path).map_err(|error| format!("не удалось прочитать {}: {error}", path.display()))
}

fn start_scene(controller: &mut Controller, options: &Options) -> Result<(String, String, f32), String> {
    let mut scene = Scene::from_json(&read_json(&options.scene_path)?).map_err(|error| error.to_string())?;
    if let Some(seed) = options.seed {
        scene.seed = seed;
    }

    controller.load_scene(&scene).map_err(|error| error.to_string())?;
    for (knob_id, position) in &options.knobs {
        controller.set_knob(knob_id, *position).map_err(|error| error.to_string())?;
    }
    controller.play().map_err(|error| error.to_string())?;
    Ok((scene.id, scene.name, DEFAULT_SECONDS))
}

fn start_session(controller: &mut Controller, options: &Options) -> Result<(String, String, f32), String> {
    let scenario = Scenario::from_json(&read_json(&options.scene_path)?).map_err(|error| error.to_string())?;
    let stages_seconds: f32 = scenario.stages.iter().map(|stage| stage.seconds).sum();
    let scenes_dir = options.scenes_dir.clone().unwrap_or_else(|| {
        options.scene_path.parent().unwrap_or_else(|| Path::new(".")).join("../scenes")
    });
    let first_scene = scenario.stages.first().map(|stage| stage.scene);
    let mut scenes = Vec::with_capacity(scenario.scenes.len());
    for (index, base) in scenario.scenes.iter().enumerate() {
        let mut scene = Scene::from_json(&read_json(&scenes_dir.join(format!("{}.json", base.scene_id)))?)
            .map_err(|error| error.to_string())?;
        let mut knobs = std::collections::BTreeMap::new();
        if Some(index) == first_scene {
            if let Some(seed) = options.seed {
                scene.seed = seed;
            }
            knobs.extend(options.knobs.iter().cloned());
        }
        scenes.push(SessionScene { scene, knobs });
    }
    let request = SessionRequest {
        scenario,
        scenes,
        stage_seconds: None,
        duration_scale: options.duration_scale,
        play_final_scene: options.play_final_scene,
    };
    controller.start_session(&request).map_err(|error| error.to_string())?;
    let filename = options.scene_path.file_stem().and_then(|name| name.to_str()).unwrap_or("session");
    let tail = if options.play_final_scene { 30.0 } else { SESSION_FINAL_FADE_SECONDS };
    Ok((filename.to_owned(), request.scenario.name, stages_seconds * options.duration_scale + tail))
}

fn render(options: &Options) -> Result<(), String> {
    let (mut controller, mut processor) = create(options.sample_rate);
    let (id, name, default_seconds) = if options.is_session {
        start_session(&mut controller, options)?
    } else {
        start_scene(&mut controller, options)?
    };
    controller.set_timer(options.timer_seconds).map_err(|error| error.to_string())?;

    let seconds = options.seconds.unwrap_or(default_seconds);
    let output_path = options.output_path.clone().unwrap_or_else(|| PathBuf::from(format!("{id}.wav")));
    let mut writer = WavWriter::create(&output_path, options.sample_rate as u32)
        .map_err(|error| format!("не удалось создать {}: {error}", output_path.display()))?;

    let total_frames = (seconds * options.sample_rate) as usize;
    let mut left = vec![0.0; BLOCK_FRAMES];
    let mut right = vec![0.0; BLOCK_FRAMES];
    let mut peak = 0.0f32;
    let mut sum_of_squares = 0.0f64;
    let started_at = Instant::now();
    let mut rendered_frames = 0;
    while rendered_frames < total_frames {
        let frame_count = BLOCK_FRAMES.min(total_frames - rendered_frames);
        let (left_block, right_block) = (&mut left[..frame_count], &mut right[..frame_count]);
        processor.render(left_block, right_block);
        for (left_sample, right_sample) in left_block.iter().zip(right_block.iter()) {
            peak = peak.max(left_sample.abs()).max(right_sample.abs());
            sum_of_squares += f64::from(left_sample * left_sample + right_sample * right_sample);
        }
        writer.write(left_block, right_block).map_err(|error| format!("ошибка записи: {error}"))?;
        rendered_frames += frame_count;
    }
    writer.finish().map_err(|error| format!("ошибка записи: {error}"))?;

    let elapsed_seconds = started_at.elapsed().as_secs_f32();
    let rms = (sum_of_squares / (2 * total_frames.max(1)) as f64).sqrt() as f32;
    if options.is_session {
        println!("Сеанс «{name}» записан в {}", output_path.display());
    } else {
        println!("Сцена «{name}» записана в {}", output_path.display());
    }
    println!(
        "Длительность {:.0} с, пик {:.1} dBFS, RMS {:.1} dBFS",
        seconds,
        to_decibels(peak),
        to_decibels(rms)
    );
    println!(
        "Рендер занял {:.2} с, это в {:.0} раз быстрее реального времени",
        elapsed_seconds,
        seconds / elapsed_seconds.max(f32::EPSILON)
    );
    println!("Состояние в конце: {:?}", controller.state().status);
    Ok(())
}

fn to_decibels(amplitude: f32) -> f32 {
    20.0 * amplitude.max(1e-9).log10()
}
