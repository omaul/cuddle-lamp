import { t } from '../i18n';
import authoredEvening from '../../scenarios/evening-lamp.json';
import authoredFocus from '../../scenarios/focus-break.json';
import eveningScene from '../../scenes/evening-lamp.json';
import { localizeScene, type Scene } from './catalog';

/** Сценарии пока убраны из интерфейса целиком: true вернёт их в меню, боковую полосу и строку меню на Mac. */
export const ARE_SCENARIOS_VISIBLE: boolean = false;

export const EVENING_DURATIONS = [10, 20, 40] as const;
export const DEFAULT_EVENING_SESSION = { kind: 'evening', minutes: 20, finale: 'silence' } as const;
export const DEFAULT_FOCUS_SESSION = { kind: 'focus', workMinutes: 25, breakMinutes: 5 } as const;
export const STAGE_EXTENSION_MINUTES = 5;
export const MAX_SESSION_MINUTES = 1440;

export type EveningDuration = typeof EVENING_DURATIONS[number];
export type SessionOptions =
    | { kind: 'evening'; minutes: EveningDuration; finale: 'silence' | 'sleep' }
    | { kind: 'focus'; workMinutes: number; breakMinutes: number };

export type ScenarioKind = SessionOptions['kind'];

const EVENING_TITLE = t('scene.eveningLamp.name');

function localizeScenario<Stage extends SessionStage, Authored extends { stages: readonly Stage[] }>(
    authored: Authored, name: string, stageNames: readonly string[],
) {
    return { ...authored, name, stages: authored.stages.map((stage, index) => ({ ...stage, name: stageNames[index] })) };
}

const eveningScenario = localizeScenario(authoredEvening, EVENING_TITLE, [
    t('scenario.evening.stage.keys'),
    t('scenario.evening.stage.fading'),
    t('scenario.evening.stage.background'),
]);
const focusScenario = localizeScenario(authoredFocus, t('scenario.focus.name'), [
    t('scenario.focus.stage.work'),
    t('scenario.focus.stage.break'),
    t('scenario.focus.stage.return'),
]);

export const SCENARIO_TITLES: Record<ScenarioKind, string> = {
    evening: eveningScenario.name,
    focus: focusScenario.name,
};

interface SessionStage {
    name: string;
    scene: number;
    seconds: number;
}

interface Scenario {
    name: string;
    scenes: readonly { sceneId: string }[];
    stages: readonly SessionStage[];
    finalScene?: number;
}

export interface SessionRequest {
    scenario: Scenario;
    scenes: readonly Scene[];
    stageSeconds?: readonly number[];
    durationScale: number;
    playFinalScene: boolean;
}

const eveningBase = localizeScene(eveningScene, EVENING_TITLE);

export function createSessionRequest(options: SessionOptions, catalog: readonly Scene[]): SessionRequest {
    const scenario = options.kind === 'evening' ? eveningScenario : focusScenario;
    const bases = scenario.scenes.map(({ sceneId }) => {
        const scene = catalog.find(item => item.id === sceneId) ?? (sceneId === eveningBase.id ? eveningBase : undefined);
        if (!scene) {
            throw new Error(`Звуковая база «${sceneId}» недоступна`);
        }
        return scene;
    });
    if (options.kind === 'evening') {
        const authoredSeconds = eveningScenario.stages.reduce((total, stage) => total + stage.seconds, 0);
        return {
            scenario,
            scenes: bases,
            durationScale: options.minutes * 60 / authoredSeconds,
            playFinalScene: options.finale === 'sleep',
        };
    }
    return {
        scenario,
        scenes: bases,
        stageSeconds: [options.workMinutes * 60, options.breakMinutes * 60, options.workMinutes * 60],
        durationScale: 1,
        playFinalScene: false,
    };
}

export function getStageSeconds(request: SessionRequest, stageIndex: number): number {
    return (request.stageSeconds?.[stageIndex] ?? request.scenario.stages[stageIndex].seconds) * request.durationScale;
}

export function isSessionMinutes(value: number): boolean {
    return Number.isInteger(value) && value >= 1 && value <= MAX_SESSION_MINUTES;
}
