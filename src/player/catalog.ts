import { t } from '../i18n';
import focus from '../../scenes/focus.json';
import relax from '../../scenes/relax.json';
import sleep from '../../scenes/sleep.json';
import rain from '../../scenes/rain.json';
import nightTrain from '../../scenes/night-train.json';
import solfeggio from '../../scenes/solfeggio.json';
import groove from '../../scenes/groove.json';
import thermalMatter from '../../scenes/thermal-matter.json';
import brook from '../../scenes/brook.json';
import surf from '../../scenes/surf.json';
import pinkNoise from '../../scenes/pink-noise.json';
import sparseNotes from '../../scenes/sparse-notes.json';

export interface KnobChoices {
    param: string;
    values: readonly number[];
    unit: string;
}

export interface KnobLabel {
    id: string;
    name: string;
    choices?: KnobChoices;
}

export interface Scene {
    id: string;
    name: string;
    json: string;
    shortName?: string;
    purpose?: string;
    description?: string;
    knobs?: readonly (KnobLabel & { default?: number })[];
}

interface AuthoredScene {
    id: string;
    knobs?: readonly (KnobLabel & { default?: number })[];
}

const KNOB_NAMES: Readonly<Record<string, string>> = {
    brightness: t('knob.brightness'),
    density: t('knob.density'),
    space: t('knob.space'),
    window: t('knob.window'),
    intensity: t('knob.intensity'),
    drive: t('knob.drive'),
    tempo: t('knob.tempo'),
    clatter: t('knob.clatter'),
    speed: t('knob.speed'),
    frequency: t('knob.frequency'),
};

/** Переводит и сам JSON: из него движок берёт названия для экрана блокировки и уведомления. */
export function localizeScene(authored: AuthoredScene, name: string): Scene {
    const knobs = authored.knobs?.map(knob => ({
        ...knob,
        name: KNOB_NAMES[knob.id] ?? knob.name,
        // Единица измерения в сценах пока одна — герцы.
        choices: knob.choices && { ...knob.choices, unit: t('knob.unit.hertz') },
    }));
    return { id: authored.id, name, knobs, json: JSON.stringify({ ...authored, name, knobs }) };
}

export const scenes: readonly Scene[] = [
    {
        scene: localizeScene(focus, t('scene.focus.name')),
        description: t('scene.focus.description'),
    },
    {
        scene: localizeScene(relax, t('scene.relax.name')),
        description: t('scene.relax.description'),
    },
    {
        scene: localizeScene(sleep, t('scene.sleep.name')),
        description: t('scene.sleep.description'),
    },
    {
        scene: localizeScene(rain, t('scene.rain.name')),
        shortName: t('scene.rain.shortName'),
        purpose: t('scene.rain.purpose'),
        description: t('scene.rain.description'),
    },
    {
        scene: localizeScene(nightTrain, t('scene.nightTrain.name')),
        purpose: t('scene.nightTrain.purpose'),
        description: t('scene.nightTrain.description'),
    },
    {
        scene: localizeScene(solfeggio, t('scene.solfeggio.name')),
        shortName: t('scene.solfeggio.shortName'),
        description: t('scene.solfeggio.description'),
    },
    {
        scene: localizeScene(groove, t('scene.groove.name')),
        shortName: t('scene.groove.shortName'),
        purpose: t('scene.groove.purpose'),
        description: t('scene.groove.description'),
    },
    {
        scene: localizeScene(thermalMatter, t('scene.thermalMatter.name')),
        shortName: t('scene.thermalMatter.shortName'),
        description: t('scene.thermalMatter.description'),
    },
    {
        scene: localizeScene(brook, t('scene.brook.name')),
        description: t('scene.brook.description'),
    },
    {
        scene: localizeScene(surf, t('scene.surf.name')),
        description: t('scene.surf.description'),
    },
    {
        scene: localizeScene(pinkNoise, t('scene.pinkNoise.name')),
        shortName: t('scene.pinkNoise.shortName'),
        description: t('scene.pinkNoise.description'),
    },
    {
        scene: localizeScene(sparseNotes, t('scene.sparseNotes.name')),
        shortName: t('scene.sparseNotes.shortName'),
        description: t('scene.sparseNotes.description'),
    },
].map(({ scene, ...metadata }) => ({ ...scene, ...metadata }));

/** Как устроен экран сцены. Новой сцене достаточно строки здесь, условия в плеере не нужны. */
export interface SceneType {
    /** material — интерактивная поверхность, backdrop — обычный фон, framed — рисунок внутри свободной зоны. */
    artwork: 'backdrop' | 'framed' | 'material';
    /** full — все ручки, choice — выбор значения прямо поверх картинки, transport — только пуск и таймер. */
    controls: 'full' | 'choice' | 'transport';
}

const DEFAULT_SCENE_TYPE: SceneType = { artwork: 'backdrop', controls: 'full' };
const FRAMED_SCENE_TYPE: SceneType = { artwork: 'framed', controls: 'full' };
const MATERIAL_SCENE_TYPE: SceneType = { artwork: 'material', controls: 'transport' };
const SCENE_TYPES: Readonly<Record<string, SceneType>> = {
    rain: FRAMED_SCENE_TYPE,
    'night-train': FRAMED_SCENE_TYPE,
    solfeggio: { artwork: 'backdrop', controls: 'choice' },
    'thermal-matter': { artwork: 'backdrop', controls: 'transport' },
    groove: { artwork: 'material', controls: 'full' },
    brook: MATERIAL_SCENE_TYPE,
    surf: MATERIAL_SCENE_TYPE,
    'pink-noise': MATERIAL_SCENE_TYPE,
    'sparse-notes': MATERIAL_SCENE_TYPE,
};

export function getSceneType(sceneId: string | null): SceneType {
    return sceneId !== null && Object.hasOwn(SCENE_TYPES, sceneId) ? SCENE_TYPES[sceneId] : DEFAULT_SCENE_TYPE;
}

export function orderScenes(catalog: readonly Scene[], order: readonly string[]): Scene[] {
    const remainingById = new Map(catalog.map(scene => [scene.id, scene]));
    const ordered: Scene[] = [];
    for (const id of order) {
        const scene = remainingById.get(id);
        if (scene) {
            ordered.push(scene);
            remainingById.delete(id);
        }
    }
    return [...ordered, ...remainingById.values()];
}

export function readSceneMetadata(json: string): Scene {
    const data: unknown = JSON.parse(json);
    if (!data || typeof data !== 'object' ||
        !('id' in data) || typeof data.id !== 'string' ||
        !('name' in data) || typeof data.name !== 'string') {
        throw new Error('В JSON сцены должны быть строковые поля id и name');
    }
    const knobs: Scene['knobs'] = 'knobs' in data && Array.isArray(data.knobs)
        ? data.knobs.flatMap((knob: unknown) => {
            if (!knob || typeof knob !== 'object' ||
                !('id' in knob) || typeof knob.id !== 'string' ||
                !('name' in knob) || typeof knob.name !== 'string') {
                return [];
            }
            const value = 'default' in knob ? knob.default : undefined;
            const choices = 'choices' in knob ? readKnobChoices(knob.choices) : undefined;
            return [{ id: knob.id, name: knob.name, default: typeof value === 'number' ? value : undefined, choices }];
        })
        : undefined;
    return { id: data.id, name: data.name, knobs, json };
}

export function getInitialKnobs(scene: Scene): Record<string, number> {
    return Object.fromEntries((scene.knobs ?? []).map(knob => [knob.id, snapKnobPosition(knob.default ?? 0.5, knob.choices)]));
}

function readKnobChoices(data: unknown): KnobChoices | undefined {
    if (!data || typeof data !== 'object' ||
        !('param' in data) || typeof data.param !== 'string' ||
        !('unit' in data) || typeof data.unit !== 'string' ||
        !('values' in data) || !Array.isArray(data.values) || data.values.length < 2 ||
        !data.values.every(value => typeof value === 'number' && Number.isFinite(value))) {
        return undefined;
    }
    return { param: data.param, unit: data.unit, values: data.values };
}

export function getKnobChoice(choices: KnobChoices, position: number): number | undefined {
    return choices.values[Math.round(position * (choices.values.length - 1))];
}

export function snapKnobPosition(position: number, choices?: KnobChoices): number {
    if (!choices) {
        return position;
    }
    const lastIndex = choices.values.length - 1;
    return Math.round(position * lastIndex) / lastIndex;
}
