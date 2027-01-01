import { getInitialKnobs, scenes, snapKnobPosition } from './catalog';
import type { Scene } from './catalog';
import type { Player, PlayerSnapshot, PlayerStatus, SessionResult } from './Player';
import { createPlayerPreferences } from './preferences';
import { getStageSeconds, type SessionRequest } from './sessions';

const PAUSE_FADE_MILLISECONDS = 1500;
const PREVIEW_TIMER_FADE_MILLISECONDS = 2000;
const LEVEL_BY_STATUS: Record<PlayerStatus, number> = {
    loading: 0,
    paused: 0,
    playing: 0.12,
    fading: 0.04,
    error: 0,
};

interface PreviewSession {
    id: number;
    request: SessionRequest;
    stageIndex: number;
    remainingMilliseconds: number;
    tickedAt: number;
}

/** Автотаймер сцены для засыпания. В сборке со звуком его ставит ядро, здесь правила те же. */
function getSceneTimerMilliseconds(scene: Scene): number | null {
    const { timerSeconds } = JSON.parse(scene.json) as { timerSeconds?: number };
    return timerSeconds === undefined ? null : timerSeconds * 1000;
}

export function createPreviewPlayer(preferences = createPlayerPreferences()): Player & { setScenario(status: PlayerStatus): void } {
    const listeners = new Set<() => void>();
    let loadedScene = preferences.getLastScene() ?? scenes[0];
    let snapshot: PlayerSnapshot = {
        status: 'paused',
        sceneId: loadedScene.id,
        knobs: { ...getInitialKnobs(loadedScene), ...preferences.getKnobs(loadedScene) },
        remainingSeconds: null,
        rms: 0,
    };
    let timerDeadline: number | null = null;
    let timerMilliseconds: number | null = null;
    let isTimerAutomatic = false;
    let isTimerDeclined = false;
    let fadeDeadline: number | null = null;
    let volume = 1;
    let interval: ReturnType<typeof setInterval> | undefined;
    let activeSession: PreviewSession | undefined;
    let nextSessionId = 0;

    const update = (fields: Partial<PlayerSnapshot>) => {
        snapshot = { ...snapshot, ...fields };
        listeners.forEach(listener => listener());
    };

    const startAutomaticTimer = () => {
        if (timerMilliseconds !== null || isTimerDeclined || activeSession || snapshot.isSessionScene) return;
        timerMilliseconds = getSceneTimerMilliseconds(loadedScene);
        if (timerMilliseconds === null) return;
        isTimerAutomatic = true;
        timerDeadline = snapshot.status === 'playing' ? Date.now() + timerMilliseconds : null;
        update({ remainingSeconds: Math.ceil(timerMilliseconds / 1000) });
    };

    const forgetAutomaticTimer = () => {
        if (isTimerAutomatic) {
            timerMilliseconds = null;
            timerDeadline = null;
            update({ remainingSeconds: null });
        }
        isTimerAutomatic = false;
        isTimerDeclined = false;
    };

    const getStageSnapshot = (session: PreviewSession): NonNullable<PlayerSnapshot['session']> => {
        return {
            id: session.id,
            name: session.request.scenario.name,
            stageIndex: session.stageIndex,
            stageName: session.request.scenario.stages[session.stageIndex].name,
            stageCount: session.request.scenario.stages.length,
            remainingSeconds: Math.ceil(session.remainingMilliseconds / 1000),
            isEntering: false,
        };
    };

    const showStage = (session: PreviewSession) => {
        const stage = session.request.scenario.stages[session.stageIndex];
        if (!snapshot.session || stage.scene !== session.request.scenario.stages[snapshot.session.stageIndex]?.scene) {
            loadedScene = session.request.scenes[stage.scene];
            update({
                sceneId: loadedScene.id,
                sceneName: loadedScene.name,
                knobs: { ...getInitialKnobs(loadedScene), ...preferences.getKnobs(loadedScene) },
                session: getStageSnapshot(session),
            });
        } else {
            update({ session: getStageSnapshot(session) });
        }
    };

    const finishSession = (now: number, useFinale: boolean) => {
        if (!activeSession) {
            return;
        }
        const { id, request } = activeSession;
        activeSession = undefined;
        const finalScene = request.scenario.finalScene;
        if (useFinale && request.playFinalScene && finalScene !== undefined) {
            loadedScene = request.scenes[finalScene];
            update({
                session: undefined,
                sessionResult: { id, reason: 'finalScene', isFinishing: false },
                sceneId: loadedScene.id,
                sceneName: loadedScene.name,
                knobs: { ...getInitialKnobs(loadedScene), ...preferences.getKnobs(loadedScene) },
            });
            return;
        }
        const isFinishing = snapshot.status === 'playing' || snapshot.status === 'fading';
        const sessionResult: SessionResult = { id, reason: useFinale ? 'silence' : 'stopped', isFinishing };
        if (isFinishing) {
            timerDeadline = null;
            fadeDeadline = now + PAUSE_FADE_MILLISECONDS;
            update({ session: undefined, sessionResult, status: 'fading', rms: 0.04 * volume });
        } else {
            update({ session: undefined, sessionResult });
        }
    };

    const advanceStage = (session: PreviewSession, now: number) => {
        if (session.stageIndex + 1 >= session.request.scenario.stages.length) {
            finishSession(now, true);
            return;
        }
        session.stageIndex += 1;
        session.remainingMilliseconds = getStageSeconds(session.request, session.stageIndex) * 1000;
        session.tickedAt = now;
        showStage(session);
    };

    const tick = () => {
        const now = Date.now();
        if (fadeDeadline !== null && now >= fadeDeadline) {
            fadeDeadline = null;
            const result = snapshot.sessionResult;
            update({
                status: 'paused',
                rms: 0,
                sessionResult: result?.isFinishing ? { ...result, isFinishing: false } : result,
            });
        } else if (timerDeadline !== null) {
            timerMilliseconds = Math.max(0, timerDeadline - now);
            const remainingSeconds = Math.ceil(timerMilliseconds / 1000);
            if (timerMilliseconds === 0) {
                const expiresAt = timerDeadline + PREVIEW_TIMER_FADE_MILLISECONDS;
                timerDeadline = null;
                timerMilliseconds = null;
                isTimerAutomatic = false;
                const isFinishing = now < expiresAt;
                const sessionResult: SessionResult | undefined = activeSession
                    ? { id: activeSession.id, reason: 'timer', isFinishing }
                    : snapshot.sessionResult;
                activeSession = undefined;
                if (isFinishing) {
                    fadeDeadline = expiresAt;
                }
                update({
                    status: isFinishing ? 'fading' : 'paused',
                    remainingSeconds: null,
                    rms: isFinishing ? 0.04 * volume : 0,
                    session: undefined,
                    sessionResult,
                });
            } else if (remainingSeconds !== snapshot.remainingSeconds) {
                update({ remainingSeconds });
            }
        }
        if (activeSession && snapshot.status === 'playing') {
            activeSession.remainingMilliseconds -= now - activeSession.tickedAt;
            activeSession.tickedAt = now;
            if (activeSession.remainingMilliseconds <= 0) {
                advanceStage(activeSession, now);
            } else {
                const stage = getStageSnapshot(activeSession);
                if (stage.remainingSeconds !== snapshot.session?.remainingSeconds) {
                    update({ session: stage });
                }
            }
        }
    };

    return {
        getSnapshot() {
            return snapshot;
        },
        subscribe(listener) {
            listeners.add(listener);
            interval ??= setInterval(tick, 100);
            tick();
            return () => {
                listeners.delete(listener);
                if (listeners.size === 0) {
                    clearInterval(interval);
                    interval = undefined;
                }
            };
        },
        async loadScene(scene) {
            const canContinue = snapshot.status === 'playing' || snapshot.status === 'fading';
            const replaced = activeSession;
            if (snapshot.sceneId !== scene.id) {
                forgetAutomaticTimer();
            }
            loadedScene = scene;
            activeSession = undefined;
            preferences.rememberScene(scene);
            update({
                sceneId: scene.id,
                sceneName: undefined,
                isSessionScene: false,
                session: undefined,
                sessionResult: replaced ? { id: replaced.id, reason: 'replaced', isFinishing: false } : undefined,
                knobs: { ...getInitialKnobs(scene), ...preferences.getKnobs(scene) },
                status: canContinue ? snapshot.status : 'paused',
                error: undefined,
            });
            startAutomaticTimer();
        },
        async startSession(request) {
            tick();
            const now = Date.now();
            forgetAutomaticTimer();
            fadeDeadline = null;
            timerDeadline = timerMilliseconds === null ? null : now + timerMilliseconds;
            const replaced = activeSession;
            activeSession = {
                request,
                id: ++nextSessionId,
                stageIndex: 0,
                remainingMilliseconds: getStageSeconds(request, 0) * 1000,
                tickedAt: now,
            };
            loadedScene = request.scenes[request.scenario.stages[0].scene];
            update({
                status: 'playing',
                sceneId: loadedScene.id,
                sceneName: loadedScene.name,
                isSessionScene: true,
                knobs: { ...getInitialKnobs(loadedScene), ...preferences.getKnobs(loadedScene) },
                session: getStageSnapshot(activeSession),
                sessionResult: replaced ? { id: replaced.id, reason: 'replaced', isFinishing: false } : undefined,
                rms: 0.12 * volume,
                error: undefined,
            });
        },
        async extendStage(stage, seconds) {
            tick();
            if (activeSession?.id === stage.id && activeSession.stageIndex === stage.stageIndex
                && Number.isFinite(seconds) && seconds > 0) {
                activeSession.remainingMilliseconds += seconds * 1000;
                update({ session: getStageSnapshot(activeSession) });
            }
        },
        async nextStage(stage) {
            tick();
            if (activeSession?.id === stage.id && activeSession.stageIndex === stage.stageIndex) {
                advanceStage(activeSession, Date.now());
            }
        },
        async endSession(id) {
            tick();
            if (activeSession?.id === id) {
                finishSession(Date.now(), false);
            }
        },
        async setPlaying(isPlaying) {
            if (!snapshot.sceneId || snapshot.status === 'error' || snapshot.status === 'loading') {
                throw new Error('Сцена пока недоступна');
            }
            tick();
            const now = Date.now();
            if (isPlaying) {
                startAutomaticTimer();
                fadeDeadline = null;
                timerDeadline = timerMilliseconds === null ? null : now + timerMilliseconds;
                if (activeSession) {
                    activeSession.tickedAt = now;
                }
                const result = snapshot.sessionResult;
                update({
                    status: 'playing',
                    rms: 0.12 * volume,
                    sessionResult: result?.reason === 'finalScene' || result?.reason === 'replaced' ? result : undefined,
                });
            } else if (snapshot.status === 'playing' || snapshot.status === 'fading') {
                timerDeadline = null;
                fadeDeadline = now + PAUSE_FADE_MILLISECONDS;
                update({ status: 'fading', rms: 0.04 * volume });
            }
        },
        async setKnob(sceneId, knobId, value) {
            if (!Number.isFinite(value)) {
                throw new Error('Положение ручки должно быть конечным числом');
            }
            if (snapshot.sceneId !== sceneId) {
                throw new Error('Сцена сменилась во время настройки');
            }
            if (!Object.hasOwn(snapshot.knobs, knobId)) {
                throw new Error('Ручка отсутствует в выбранной сцене');
            }
            const choices = loadedScene.knobs?.find(knob => knob.id === knobId)?.choices;
            const position = snapKnobPosition(Math.max(0, Math.min(value, 1)), choices);
            if (!snapshot.isSessionScene) {
                preferences.rememberKnob(loadedScene, knobId, position);
            }
            update({ knobs: { ...snapshot.knobs, [knobId]: position } });
        },
        async resetKnobs(sceneId) {
            if (snapshot.sceneId !== sceneId) {
                throw new Error('Сцена сменилась во время настройки');
            }
            if (!snapshot.isSessionScene) {
                preferences.forgetKnobs(loadedScene);
            }
            update({ knobs: getInitialKnobs(loadedScene) });
        },
        async setTimer(seconds) {
            tick();
            timerMilliseconds = seconds !== null && Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : null;
            isTimerAutomatic = false;
            isTimerDeclined = timerMilliseconds === null;
            timerDeadline = snapshot.status === 'playing' && timerMilliseconds !== null ? Date.now() + timerMilliseconds : null;
            update({ remainingSeconds: timerMilliseconds === null ? null : Math.ceil(timerMilliseconds / 1000) });
        },
        async adjustTimer(seconds) {
            tick();
            if (timerMilliseconds === null || !Number.isFinite(seconds) || timerMilliseconds + seconds * 1000 <= 0) {
                return;
            }
            const change = seconds * 1000;
            isTimerAutomatic = false;
            timerMilliseconds += change;
            if (timerDeadline !== null) {
                timerDeadline += change;
            }
            update({ remainingSeconds: Math.ceil(timerMilliseconds / 1000) });
        },
        async setVolume(nextVolume) {
            volume = Math.max(0, Math.min(nextVolume, 1));
            update({ rms: LEVEL_BY_STATUS[snapshot.status] * volume });
        },
        setScenario(status) {
            timerDeadline = null;
            timerMilliseconds = null;
            isTimerAutomatic = false;
            fadeDeadline = null;
            activeSession = undefined;
            update({
                status,
                remainingSeconds: null,
                session: undefined,
                sessionResult: undefined,
                rms: LEVEL_BY_STATUS[status] * volume,
                error: status === 'error' ? 'Не удалось открыть сцену. Выберите сцену ещё раз.' : undefined,
            });
        },
    };
}
