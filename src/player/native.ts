import { AppState } from 'react-native';
import { t } from '../i18n';
import { scenes } from './catalog';
import type { Scene } from './catalog';
import type { Player, PlayerSnapshot, PlayerStatus } from './Player';
import type { Spec } from '../native/specs/NativeSoundEngine';
import { createPlayerPreferences } from './preferences';

interface EngineSnapshot {
    status: 0 | 1 | 2 | 3;
    remainingSeconds: number | null;
    rms: number;
    bells?: PlayerSnapshot['bells'];
    rhythm?: PlayerSnapshot['rhythm'] | null;
    appliedCommand: number;
    scene: {
        sceneId: string;
        name: string;
        isSessionScene?: boolean;
        knobLabels?: PlayerSnapshot['knobLabels'];
        knobs: Record<string, number>;
    } | null;
    session?: PlayerSnapshot['session'] | null;
    sessionResult?: PlayerSnapshot['sessionResult'] | null;
}

const STATUS_BY_CODE: readonly PlayerStatus[] = ['loading', 'paused', 'playing', 'fading'];
const REFRESH_MILLISECONDS = 125;
const COMMAND_TIMEOUT_MILLISECONDS = 3000;

/** Сообщения ядра написаны по-русски и нужны при отладке, пользователю показываем переведённый текст. */
function describeEngineError(reason: unknown): string {
    return __DEV__ && reason instanceof Error ? reason.message : t('error.engineUnavailable');
}

export function createNativePlayer(module: Spec, initialScene: Scene, preferences = createPlayerPreferences()): Player {
    let snapshot: PlayerSnapshot = {
        status: 'loading',
        sceneId: null,
        knobs: {},
        remainingSeconds: null,
        rms: 0,
    };
    let commands: Promise<void> = Promise.resolve();
    let interval: ReturnType<typeof setInterval> | undefined;
    let appStateSubscription: ReturnType<typeof AppState.addEventListener> | undefined;
    let latestJson: string | undefined;
    let latestEngine: EngineSnapshot | undefined;
    let hasRequestedInitialScene = false;
    let loadedScene: Scene | undefined;
    let initialSceneError: string | undefined;
    let hasReadError = false;
    const listeners = new Set<() => void>();

    const update = (next: PlayerSnapshot) => {
        snapshot = next;
        listeners.forEach(listener => listener());
    };

    const refresh = (): EngineSnapshot => {
        const json = module.readSnapshot();
        if (latestEngine && latestJson === json && !hasReadError && snapshot.error === initialSceneError) {
            return latestEngine;
        }
        const engine = JSON.parse(json) as EngineSnapshot;
        latestJson = json;
        latestEngine = engine;
        hasReadError = false;
        if (engine.scene) {
            if (!hasRequestedInitialScene && !engine.scene.isSessionScene) {
                loadedScene = scenes.find(scene => scene.id === engine.scene?.sceneId);
            }
            initialSceneError = undefined;
        }
        update({
            status: initialSceneError ? 'error' : STATUS_BY_CODE[engine.status],
            sceneId: engine.scene?.sceneId ?? null,
            sceneName: engine.scene?.name,
            isSessionScene: engine.scene?.isSessionScene,
            knobLabels: engine.scene?.knobLabels,
            knobs: engine.scene?.knobs ?? {},
            remainingSeconds: engine.remainingSeconds === null ? null : Math.ceil(engine.remainingSeconds),
            session: engine.session ?? undefined,
            sessionResult: engine.sessionResult ?? undefined,
            rms: engine.rms,
            bells: engine.bells,
            rhythm: engine.rhythm ?? undefined,
            error: initialSceneError,
        });
        return engine;
    };

    const refreshSafely = (): boolean => {
        try {
            refresh();
            return true;
        } catch (reason) {
            hasReadError = true;
            const error = describeEngineError(reason);
            if (snapshot.status !== 'error' || snapshot.error !== error) {
                update({ ...snapshot, status: 'error', rms: 0, error });
            }
            return false;
        }
    };

    const enqueue = (submit: () => number | void, confirm?: () => void): Promise<void> => {
        const pending = commands.then(async () => {
            let sequence: number | void;
            try {
                sequence = submit();
            } catch (reason) {
                throw new Error(describeEngineError(reason));
            }
            if (sequence === undefined) {
                refresh();
                return;
            }

            const deadline = Date.now() + COMMAND_TIMEOUT_MILLISECONDS;
            while (true) {
                const { appliedCommand } = refresh();
                if (((appliedCommand - sequence) >>> 0) < 0x80000000) {
                    confirm?.();
                    return;
                }
                if (Date.now() >= deadline) {
                    throw new Error(t('error.engineUnavailable'));
                }
                await new Promise<void>(resolve => setTimeout(resolve, 30));
            }
        });
        commands = pending.catch(() => {});
        return pending;
    };

    const loadScene = async (scene: Scene) => {
        hasRequestedInitialScene = true;
        initialSceneError = undefined;
        await enqueue(
            () => module.loadScene(scene.json, JSON.stringify(preferences.getKnobs(scene))),
            () => {
                loadedScene = scene;
                preferences.rememberScene(scene);
            },
        );
    };

    const syncPlayer = () => {
        if (refreshSafely() && !hasRequestedInitialScene && snapshot.status === 'loading') {
            void loadScene(preferences.getLastScene() ?? initialScene).catch(reason => {
                if (!snapshot.sceneId) {
                    initialSceneError = describeEngineError(reason);
                    update({ ...snapshot, status: 'error', rms: 0, error: initialSceneError });
                }
            });
        }
    };

    return {
        getSnapshot() {
            return snapshot;
        },
        subscribe(listener) {
            listeners.add(listener);
            if (listeners.size === 1) {
                syncPlayer();
                interval = setInterval(() => {
                    if (AppState.currentState === 'active') {
                        syncPlayer();
                    }
                }, REFRESH_MILLISECONDS);
                appStateSubscription = AppState.addEventListener('change', status => {
                    if (status === 'active') {
                        syncPlayer();
                    }
                });
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size === 0) {
                    appStateSubscription?.remove();
                    appStateSubscription = undefined;
                    clearInterval(interval);
                    interval = undefined;
                }
            };
        },
        loadScene,
        startSession(request) {
            return enqueue(() => module.startSession(JSON.stringify({
                ...request,
                scenes: request.scenes.map(scene => ({
                    scene: JSON.parse(scene.json),
                    knobs: preferences.getKnobs(scene),
                })),
            })), () => {
                hasRequestedInitialScene = true;
                loadedScene = undefined;
            });
        },
        extendStage(stage, seconds) {
            return enqueue(() => module.extendStage(stage.id, stage.stageIndex, seconds));
        },
        nextStage(stage) {
            return enqueue(() => module.nextStage(stage.id, stage.stageIndex));
        },
        endSession(id) {
            return enqueue(() => module.endSession(id));
        },
        setPlaying(isPlaying) {
            return enqueue(() => module.setPlaying(isPlaying));
        },
        setKnob(sceneId, knobId, value) {
            return enqueue(() => module.setKnob(sceneId, knobId, value), () => {
                const confirmedValue = snapshot.knobs[knobId];
                if (!snapshot.isSessionScene && loadedScene?.id === sceneId && confirmedValue !== undefined) {
                    preferences.rememberKnob(loadedScene, knobId, confirmedValue);
                }
            });
        },
        resetKnobs(sceneId) {
            return enqueue(() => module.resetKnobs(sceneId), () => {
                if (!snapshot.isSessionScene && loadedScene?.id === sceneId) {
                    preferences.forgetKnobs(loadedScene);
                }
            });
        },
        setTimer(seconds) {
            return enqueue(() => module.setTimer(seconds ?? 0));
        },
        adjustTimer(seconds) {
            return enqueue(() => {
                if (seconds > 0) return module.extendTimer(seconds);
                // Движок умеет только продлевать, поэтому меньшее время ставим заново. Прошлые команды очередь уже
                // применила, и остаток здесь свежий.
                const rest = (snapshot.remainingSeconds ?? 0) + seconds;
                return rest > 0 ? module.setTimer(rest) : undefined;
            });
        },
        setVolume(volume) {
            return enqueue(() => module.setVolume(volume));
        },
    };
}
