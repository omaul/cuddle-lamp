import { orderScenes, scenes, snapKnobPosition, type Scene } from './catalog';

interface PreferencesStorage {
    read(): unknown;
    write(value: string): void;
}

type KnobValues = Readonly<Record<string, number>>;

export type PlayerPreferences = ReturnType<typeof createPlayerPreferences>;

function normalizeSceneOrder(order: readonly string[]): string[] {
    const ordered = orderScenes(scenes, order);
    if (ordered.every((scene, index) => scene === scenes[index])) {
        return [];
    }
    return ordered.map(scene => scene.id);
}

const MIN_TIMER_SECONDS = 60;
const MAX_TIMER_SECONDS = 24 * 60 * 60;

function isTimerDuration(value: unknown): value is number {
    return typeof value === 'number' && value >= MIN_TIMER_SECONDS && value <= MAX_TIMER_SECONDS;
}

export function createPlayerPreferences(storage?: PreferencesStorage) {
    let lastSceneId: string | undefined;
    let sceneOrder: readonly string[] = [];
    let timerSeconds: number | undefined;
    const knobValuesBySceneId = new Map<string, KnobValues>();
    const storedValue = storage?.read();
    if (typeof storedValue === 'string') {
        try {
            const saved = JSON.parse(storedValue);
            lastSceneId = scenes.find(scene => scene.id === saved?.lastSceneId)?.id;
            if (Array.isArray(saved?.sceneOrder)) {
                sceneOrder = normalizeSceneOrder(saved.sceneOrder.filter((id: unknown) => typeof id === 'string'));
            }
            if (isTimerDuration(saved?.timerSeconds)) {
                timerSeconds = saved.timerSeconds;
            }
            for (const scene of scenes) {
                const savedKnobs = saved?.knobValuesBySceneId?.[scene.id];
                const entries = (scene.knobs ?? []).flatMap(knob => {
                    const value = savedKnobs?.[knob.id];
                    return typeof value === 'number' && value >= 0 && value <= 1
                        ? [[knob.id, snapKnobPosition(value, knob.choices)] as const]
                        : [];
                });
                if (entries.length > 0) {
                    knobValuesBySceneId.set(scene.id, Object.fromEntries(entries));
                }
            }
        } catch {
            // Если сохранённые настройки повреждены, плеер начнёт с авторских значений.
        }
    }

    const save = () => {
        storage?.write(JSON.stringify({
            lastSceneId,
            sceneOrder,
            timerSeconds,
            knobValuesBySceneId: Object.fromEntries(knobValuesBySceneId),
        }));
    };

    return {
        getLastScene() {
            return scenes.find(scene => scene.id === lastSceneId);
        },
        getSceneOrder(): readonly string[] {
            return sceneOrder;
        },
        /** На сколько таймер ставили в прошлый раз. */
        getTimerSeconds(): number | undefined {
            return timerSeconds;
        },
        getKnobs(scene: Scene): KnobValues {
            return scenes.includes(scene) ? knobValuesBySceneId.get(scene.id) ?? {} : {};
        },
        rememberScene(scene: Scene) {
            if (scenes.includes(scene) && lastSceneId !== scene.id) {
                lastSceneId = scene.id;
                save();
            }
        },
        rememberSceneOrder(order: readonly string[]) {
            const nextOrder = normalizeSceneOrder(order);
            if (nextOrder.length !== sceneOrder.length || nextOrder.some((id, index) => id !== sceneOrder[index])) {
                sceneOrder = nextOrder;
                save();
            }
        },
        rememberTimer(seconds: number) {
            if (isTimerDuration(seconds) && seconds !== timerSeconds) {
                timerSeconds = seconds;
                save();
            }
        },
        rememberKnob(scene: Scene, knobId: string, value: number) {
            if (scenes.includes(scene)) {
                knobValuesBySceneId.set(scene.id, { ...knobValuesBySceneId.get(scene.id), [knobId]: value });
                save();
            }
        },
        forgetKnobs(scene: Scene) {
            if (scenes.includes(scene) && knobValuesBySceneId.delete(scene.id)) {
                save();
            }
        },
    };
}
