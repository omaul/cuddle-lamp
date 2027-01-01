import React, { useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { t } from '../i18n';
import PlayerScreen from '../PlayerScreen';
import { orderScenes, readSceneMetadata, scenes } from '../player/catalog';
import type { Scene } from '../player/catalog';
import type { Player, PlayerStatus } from '../player/Player';
import type { PlayerPreferences } from '../player/preferences';
import { createSessionRequest, type SessionOptions } from '../player/sessions';

interface PlayerContainerProps {
    player: Player;
    preferences: PlayerPreferences;
    isArtworkStatic: boolean;
    onArtworkStatic: (value: boolean) => void;
    onScenario?: (status: PlayerStatus) => void;
}

const PlayerContainer: React.FC<PlayerContainerProps> = ({
    player,
    preferences,
    isArtworkStatic,
    onArtworkStatic,
    onScenario,
}) => {
    const snapshot = useSyncExternalStore(player.subscribe, player.getSnapshot);
    const [error, setError] = useState<string>();
    const [isStartingScenario, setIsStartingScenario] = useState(false);
    // Движок отдаёт только остаток, поэтому исходную длительность таймера помним здесь.
    const [requestedTimerSeconds, setRequestedTimerSeconds] = useState<number | null>(null);
    const [catalog, setCatalog] = useState<readonly Scene[]>(scenes);
    const [sceneOrder, setSceneOrder] = useState(() => preferences.getSceneOrder());
    const commandVersion = useRef(0);
    const startingScenario = useRef(false);
    const orderedScenes = useMemo(() => orderScenes(catalog, sceneOrder), [catalog, sceneOrder]);
    const isSceneOrderDefault = orderedScenes.every((scene, index) => scene === catalog[index]);

    const { remainingSeconds } = snapshot;
    if (remainingSeconds === null && requestedTimerSeconds !== null) {
        setRequestedTimerSeconds(null);
    }
    // Таймер, который сцена поставила сама, здесь неизвестен: тогда вместо длительности стоит остаток.
    const timerSeconds = remainingSeconds === null ? null : Math.max(requestedTimerSeconds ?? 0, remainingSeconds);

    const handleSceneOrder = (ids: readonly string[]) => {
        setSceneOrder(ids);
        preferences.rememberSceneOrder(ids);
    };

    const handleCommand = async (command: () => Promise<void>) => {
        const version = ++commandVersion.current;
        setError(undefined);
        try {
            await command();
            return true;
        } catch (reason) {
            if (version === commandVersion.current) {
                setError(reason instanceof Error ? reason.message : t('error.commandFailed'));
            }
            return false;
        }
    };

    const handleStartScenario = async (options: SessionOptions) => {
        if (startingScenario.current) {
            return false;
        }
        startingScenario.current = true;
        setIsStartingScenario(true);
        try {
            return await handleCommand(() => player.startSession(createSessionRequest(options, catalog)));
        } finally {
            startingScenario.current = false;
            setIsStartingScenario(false);
        }
    };

    const handleScenario = onScenario ? (status: PlayerStatus) => {
        commandVersion.current += 1;
        setError(undefined);
        onScenario(status);
    } : undefined;

    const handleImport = (json: string) => {
        void handleCommand(async () => {
            let scene: Scene;
            try {
                scene = readSceneMetadata(json);
            } catch (reason) {
                throw reason instanceof SyntaxError ? new Error('Не удалось прочитать JSON сцены') : reason;
            }
            await player.loadScene(scene);
            setCatalog(items => {
                if (items.some(item => item.id === scene.id)) {
                    return items.map(item => item.id === scene.id ? { ...item, ...scene } : item);
                }
                return [...items, scene];
            });
        });
    };

    return (
        <PlayerScreen
            scenes={orderedScenes}
            snapshot={snapshot}
            timerSeconds={timerSeconds}
            lastTimerSeconds={preferences.getTimerSeconds()}
            lastScene={preferences.getLastScene()}
            isStartingScenario={isStartingScenario}
            {...{ isArtworkStatic, onArtworkStatic }}
            isSceneOrderDefault={isSceneOrderDefault}
            onSceneOrder={handleSceneOrder}
            error={error ?? snapshot.error}
            onScene={(scene, shouldPlay) => handleCommand(async () => {
                const current = player.getSnapshot();
                if (!shouldPlay || current.sceneId !== scene.id || current.session || current.isSessionScene
                    || current.status === 'error') {
                    await player.loadScene(scene);
                }
                if (shouldPlay && player.getSnapshot().status !== 'playing') {
                    await player.setPlaying(true);
                }
            })}
            onPlaying={isPlaying => { void handleCommand(() => player.setPlaying(isPlaying)); }}
            onKnob={(id, value) => {
                if (snapshot.sceneId !== null) {
                    const sceneId = snapshot.sceneId;
                    void handleCommand(() => player.setKnob(sceneId, id, value));
                }
            }}
            onResetKnobs={() => {
                if (snapshot.sceneId !== null) {
                    const sceneId = snapshot.sceneId;
                    handleCommand(() => player.resetKnobs(sceneId));
                }
            }}
            onTimer={seconds => {
                handleCommand(async () => {
                    await player.setTimer(seconds);
                    if (seconds !== null) preferences.rememberTimer(seconds);
                    setRequestedTimerSeconds(seconds);
                });
            }}
            onAdjustTimer={seconds => {
                handleCommand(async () => {
                    await player.adjustTimer(seconds);
                    setRequestedTimerSeconds(total => total === null ? null : total + seconds);
                });
            }}
            onStartScenario={handleStartScenario}
            onExtendStage={(stage, seconds) => { void handleCommand(() => player.extendStage(stage, seconds)); }}
            onNextStage={stage => { void handleCommand(() => player.nextStage(stage)); }}
            onEndSession={id => { void handleCommand(() => player.endSession(id)); }}
            onScenario={handleScenario}
            onImport={__DEV__ && !onScenario ? handleImport : undefined}
        />
    );
};

export default PlayerContainer;
