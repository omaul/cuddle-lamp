import React from 'react';
import { t } from '../../i18n';
import type { NowPlayingDock } from '../../components/NowPlayingBar';
import SessionHome from '../../components/SessionHome';
import type { Scene } from '../../player/catalog';
import type { PlayerSnapshot } from '../../player/Player';
import { getPlaybackState } from '../lib/getPlaybackState';
import { getSceneKnobs } from '../lib/getSceneKnobs';
import { formatRemainingSeconds } from '../Timer/formatRemainingSeconds';

function getHeroSubtitle({ session, remainingSeconds }: PlayerSnapshot): string | undefined {
    if (session) return `${session.stageName} · ${formatRemainingSeconds(session.remainingSeconds)}`;
    if (remainingSeconds !== null) return `${t('timer.title')} · ${formatRemainingSeconds(remainingSeconds)}`;
    return undefined;
}

interface HomeProps {
    /** Шапки нет, когда «Главная» и настройки стоят в боковой полосе. */
    header?: React.ReactElement;
    /** Ширина окна без боковой полосы. */
    width: number;
    /** Системный отступ слева. С боковой полосой он уже учтён в ней. */
    startInset: number;
    scenes: readonly Scene[];
    snapshot: PlayerSnapshot;
    /** Сцена на карточке: загруженная или, пока звук не готов, последняя сохранённая. */
    scene?: Scene;
    sceneName: string;
    /** Сцена, которую карточка предлагает вместо закончившегося сеанса. */
    nextScene?: Scene;
    localMinute: number;
    isBusy: boolean;
    isMotionAllowed: boolean;
    isArtworkAnimated: boolean;
    error?: string;
    hasMiniPlayer: boolean;
    miniPlayerDock: NowPlayingDock;
    onMiniPlayerDock: (dock: NowPlayingDock) => void;
    onTogglePlaying: () => void;
    onOpenPlayer: () => void;
    onPlayScene: (scene: Scene) => void;
}

/** Главный экран: последнее, что слушали, и все сцены. */
const Home: React.FC<HomeProps> = ({
    header,
    width,
    startInset,
    scenes,
    snapshot,
    scene,
    sceneName,
    nextScene,
    localMinute,
    isBusy,
    isMotionAllowed,
    isArtworkAnimated,
    error,
    hasMiniPlayer,
    miniPlayerDock,
    onMiniPlayerDock,
    onTogglePlaying,
    onOpenPlayer,
    onPlayScene,
}) => {
    const { canPlay, isPlaying, phase } = getPlaybackState(snapshot);
    const knobs: PlayerSnapshot['knobs'] = nextScene ? {} : snapshot.knobs;

    return (
        <SessionHome
            header={header}
            width={width}
            startInset={startInset}
            hero={{
                title: nextScene?.name ?? snapshot.session?.name ?? sceneName,
                subtitle: nextScene ? undefined : getHeroSubtitle(snapshot),
                hint: nextScene ? t('home.scene.hint') : t('player.open.hint'),
                artwork: {
                    sceneId: nextScene?.id ?? snapshot.sceneId ?? scene?.id ?? '',
                    isPlaying: isPlaying && !nextScene,
                    rms: snapshot.rms,
                    bells: snapshot.bells,
                    rhythm: nextScene ? undefined : snapshot.rhythm,
                    space: knobs.space ?? 0.5,
                    drive: knobs.drive ?? 0.32,
                    trainSpeed: knobs.speed ?? 0.48,
                    frequencyHz: getSceneKnobs(snapshot, scene).frequencyHz,
                    localMinute,
                    isMotionAllowed: isArtworkAnimated,
                },
                phase: nextScene ? 'paused' : phase,
                isDisabled: isBusy || !canPlay,
                isMotionAllowed,
                onOpen: () => nextScene ? onPlayScene(nextScene) : onOpenPlayer(),
                onTogglePlaying,
            }}
            miniPlayer={hasMiniPlayer ? { dock: miniPlayerDock, onDock: onMiniPlayerDock } : undefined}
            scenes={scenes}
            localMinute={localMinute}
            activeSceneId={isPlaying ? snapshot.sceneId : null}
            isBusy={isBusy}
            isLoading={snapshot.status === 'loading'}
            error={error}
            onSelectScene={onPlayScene}
        />
    );
};

export default Home;
