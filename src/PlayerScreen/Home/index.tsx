import React from 'react';
import { t } from '../../i18n';
import { MOODS } from '../../components/MoodSphere/moods';
import NowPlayingBar, { type NowPlayingDock } from '../../components/NowPlayingBar';
import { getSceneTabIcon } from '../../components/SceneTabs';
import SessionHome, { type HomeShortcut } from '../../components/SessionHome';
import type { Scene } from '../../player/catalog';
import type { PlayerSnapshot } from '../../player/Player';
import {
    DEFAULT_EVENING_SESSION,
    DEFAULT_FOCUS_SESSION,
    SCENARIO_TITLES,
    type SessionOptions,
} from '../../player/sessions';
import { getPlaybackState } from '../lib/getPlaybackState';
import { STATUS_LABELS } from '../lib/statusLabels';
import { formatRemainingSeconds } from '../Timer/formatRemainingSeconds';

function getNowPlayingSubtitle(snapshot: PlayerSnapshot): string | undefined {
    const { status, session, remainingSeconds } = snapshot;
    if (status === 'loading') return STATUS_LABELS.loading;
    if (session) return `${session.stageName} · ${formatRemainingSeconds(session.remainingSeconds)}`;
    if (remainingSeconds !== null) return `${t('timer.title')} · ${formatRemainingSeconds(remainingSeconds)}`;
    if (!getPlaybackState(snapshot).isPlaying) return STATUS_LABELS.paused;
    return undefined;
}

interface HomeProps {
    header: React.ReactElement;
    scenes: readonly Scene[];
    snapshot: PlayerSnapshot;
    sceneName: string;
    localMinute: number;
    moodIndex?: number;
    onChangeMood: (index: number | undefined) => void;
    isMoodMatrixEnabled: boolean;
    isBusy: boolean;
    isMotionAllowed: boolean;
    isArtworkAnimated: boolean;
    error?: string;
    isNowPlayingVisible: boolean;
    nowPlayingDock: NowPlayingDock;
    onNowPlayingDock: (dock: NowPlayingDock) => void;
    onPlaying: (isPlaying: boolean) => void;
    onOpenPlayer: () => void;
    onPlayScene: (scene: Scene) => void;
    onStartScenario: (options: SessionOptions) => void;
    onConfigureScenarios: () => void;
}

/** Главный экран: совет по настроению, быстрый запуск сценариев и мини-плеер. */
const Home: React.FC<HomeProps> = ({
    header,
    scenes,
    snapshot,
    sceneName,
    localMinute,
    moodIndex,
    onChangeMood,
    isMoodMatrixEnabled,
    isBusy,
    isMotionAllowed,
    isArtworkAnimated,
    error,
    isNowPlayingVisible,
    nowPlayingDock,
    onNowPlayingDock,
    onPlaying,
    onOpenPlayer,
    onPlayScene,
    onStartScenario,
    onConfigureScenarios,
}) => {
    const { session } = snapshot;
    const { canPlay, isPlaying, isPlaybackOn, phase } = getPlaybackState(snapshot);
    const mood = moodIndex === undefined ? undefined : MOODS[moodIndex];
    const isEveningRecommendation = mood?.sceneId === 'evening-lamp';
    const recommendedScene = scenes.find(item => item.id === mood?.sceneId);
    const shortcuts: HomeShortcut[] = [
        {
            title: SCENARIO_TITLES.evening,
            iconId: 'sleep',
            disabled: !canPlay,
            onPress: () => onStartScenario(DEFAULT_EVENING_SESSION),
        },
        {
            title: SCENARIO_TITLES.focus,
            iconId: 'focus',
            disabled: !canPlay,
            onPress: () => onStartScenario(DEFAULT_FOCUS_SESSION),
        },
    ];

    const handlePlayRecommendation = () => {
        if (!isEveningRecommendation) {
            if (recommendedScene) {
                onPlayScene(recommendedScene);
            }
            return;
        }
        if (session?.name === SCENARIO_TITLES.evening) {
            onOpenPlayer();
        } else {
            onStartScenario(DEFAULT_EVENING_SESSION);
        }
    };

    return (
        <SessionHome
            header={header}
            scenes={scenes}
            localMinute={localMinute}
            moodIndex={moodIndex}
            isMoodMatrixEnabled={isMoodMatrixEnabled}
            recommendation={isEveningRecommendation ? SCENARIO_TITLES.evening : recommendedScene?.name}
            canPlayRecommendation={isEveningRecommendation ? canPlay : recommendedScene !== undefined}
            activeSceneId={isPlaying ? snapshot.sceneId : null}
            shortcuts={shortcuts}
            isBusy={isBusy}
            isLoading={snapshot.status === 'loading'}
            isMotionAllowed={isArtworkAnimated}
            error={error}
            footer={isNowPlayingVisible ? (
                <NowPlayingBar
                    title={session?.name ?? sceneName}
                    subtitle={getNowPlayingSubtitle(snapshot)}
                    icon={getSceneTabIcon(snapshot.sceneId ?? '')}
                    phase={phase}
                    canPlay={canPlay}
                    dock={nowPlayingDock}
                    isMotionAllowed={isMotionAllowed}
                    onOpen={onOpenPlayer}
                    onTogglePlaying={() => onPlaying(!isPlaybackOn)}
                    onDock={onNowPlayingDock}
                />
            ) : undefined}
            onChangeMood={onChangeMood}
            onPlayRecommendation={handlePlayRecommendation}
            onSelectScene={onPlayScene}
            onConfigureScenarios={onConfigureScenarios}
        />
    );
};

export default Home;
