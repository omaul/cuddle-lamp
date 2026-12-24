import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, View } from 'react-native';
import Reanimated, { Easing, FadeIn, FadeOut } from 'react-native-reanimated';
import { t } from '../i18n';
import type { NowPlayingDock } from '../components/NowPlayingBar';
import SceneTabs, { MAX_SCENE_TABS } from '../components/SceneTabs';
import { isVignetteScene } from '../components/SceneVignette';
import SceneVisual, { type SceneVisualInput } from '../components/SceneVisual';
import type { Scene } from '../player/catalog';
import type { PlayerSnapshot, PlayerStatus, SessionStageId } from '../player/Player';
import type { SessionOptions } from '../player/sessions';
import { useScreenLayout } from '../useScreenLayout';
import Header from './Header';
import Home from './Home';
import { getPlaybackState } from './lib/getPlaybackState';
import { getSceneKnobs } from './lib/getSceneKnobs';
import Overlay from './lib/Overlay';
import { isThermalScene, isToneScene } from './lib/sceneKind';
import { useMotionAllowed } from './lib/useMotionAllowed';
import { getTrainTitle, useSceneTime } from './lib/useSceneTime';
import MoreScenes from './MoreScenes';
import Panels from './Panels';
import { usePanelSheet } from './PanelSheet/usePanelSheet';
import Player from './Player';
import { confirmSceneChange } from './Session/confirmSceneChange';
import { useSessionAnnouncements } from './Session/useSessionAnnouncements';
import styles from './styles';
import ToneBackdrop from './ToneBackdrop';

const SCREEN_ENTER = FadeIn.duration(280).easing(Easing.out(Easing.quad));
const SCREEN_EXIT = FadeOut.duration(180).easing(Easing.in(Easing.quad));

type MainView = 'home' | 'player' | 'more';

interface PlayerScreenProps {
    scenes: readonly Scene[];
    snapshot: PlayerSnapshot;
    lastScene?: Scene;
    isStartingScenario: boolean;
    error?: string;
    isArtworkStatic: boolean;
    onArtworkStatic: (value: boolean) => void;
    isMoodMatrixEnabled: boolean;
    onMoodMatrix: (value: boolean) => void;
    isSceneOrderDefault: boolean;
    onSceneOrder: (ids: readonly string[]) => void;
    onScene: (scene: Scene, shouldPlay?: boolean) => Promise<boolean>;
    onPlaying: (isPlaying: boolean) => void;
    onKnob: (id: string, value: number) => void;
    onResetKnobs: () => void;
    onTimer: (seconds: number | null) => void;
    onExtendTimer: (seconds: number) => void;
    onStartScenario: (options: SessionOptions) => Promise<boolean>;
    onExtendStage: (stage: SessionStageId, seconds: number) => void;
    onNextStage: (stage: SessionStageId) => void;
    onEndSession: (id: number) => void;
    onScenario?: (status: PlayerStatus) => void;
    onImport?: (json: string) => void;
}

const PlayerScreen: React.FC<PlayerScreenProps> = ({
    scenes,
    snapshot,
    lastScene,
    isStartingScenario,
    error,
    isArtworkStatic,
    onArtworkStatic,
    isMoodMatrixEnabled,
    onMoodMatrix,
    isSceneOrderDefault,
    onSceneOrder,
    onScene,
    onPlaying,
    onKnob,
    onResetKnobs,
    onTimer,
    onExtendTimer,
    onStartScenario,
    onExtendStage,
    onNextStage,
    onEndSession,
    onScenario,
    onImport,
}) => {
    const { isWide } = useScreenLayout();
    const isMotionAllowed = useMotionAllowed();
    const sheet = usePanelSheet(isMotionAllowed);
    const { localMinute, isForeground } = useSceneTime(snapshot.sceneId, isArtworkStatic);
    const [mainView, setMainView] = useState<MainView>('home');
    const [homeMoodIndex, setHomeMoodIndex] = useState<number>();
    const [nowPlayingDock, setNowPlayingDock] = useState<NowPlayingDock>({ side: 'right', offsetY: 0 });
    const [selectedKnobBySceneId, setSelectedKnobBySceneId] = useState<Record<string, string>>({});
    const [isSelectingScene, setIsSelectingScene] = useState(false);
    const [hasPlayback, setHasPlayback] = useState(false);
    const visualInput = useRef<SceneVisualInput>(null);
    const isSceneSelectionPending = useRef(false);

    const isHome = mainView === 'home';
    const isShowingPlayer = mainView === 'player';
    const isShowingMoreScenes = mainView === 'more';

    const { session } = snapshot;
    const { isPlaying, isStoppedSession } = getPlaybackState(snapshot);
    const sceneId = snapshot.sceneId ?? '';
    const scene = scenes.find(item => item.id === snapshot.sceneId);
    const sceneName = sceneId === 'night-train' ? getTrainTitle(localMinute) : snapshot.sceneName ?? scene?.name ?? t('player.defaultTitle');
    const isTone = isToneScene(sceneId);
    const isArtworkAboveControls = isVignetteScene(sceneId);

    const homeScenes = lastScene && !scenes.some(item => item.id === lastScene.id) ? [...scenes, lastScene] : scenes;
    const hasMoreScenes = scenes.length > MAX_SCENE_TABS;
    const directScenes = hasMoreScenes ? scenes.slice(0, MAX_SCENE_TABS - 1) : scenes;
    const moreScenes = hasMoreScenes ? scenes.slice(MAX_SCENE_TABS - 1) : [];

    // Мини-плеер появляется, когда что-то заиграло, и остаётся на паузе, чтобы было куда вернуться.
    if ((isPlaying || session) && !hasPlayback) {
        setHasPlayback(true);
    }
    const isNowPlayingVisible = hasPlayback && snapshot.sceneId !== null && snapshot.status !== 'error' && !isStoppedSession;

    // Под этими сценами на iOS лежит картинка, которая сама ловит касания.
    const isTouchThrough = Platform.OS === 'ios' && isShowingPlayer && (sceneId === 'relax' || isThermalScene(sceneId));
    const contentPointerEvents = isTouchThrough ? 'box-none' : 'auto';

    useSessionAnnouncements(snapshot, isShowingPlayer && isForeground);

    useEffect(() => {
        if (mainView === 'home') return;
        const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
            setMainView(mainView === 'more' ? 'player' : 'home');
            return true;
        });
        return () => subscription.remove();
    }, [mainView]);

    const handleStartScenario = async (options: SessionOptions) => {
        if (isSceneSelectionPending.current) return false;
        const didStart = await onStartScenario(options);
        if (didStart) {
            setMainView('player');
        }
        return didStart;
    };

    const handleSelectScene = async (nextScene: Scene, shouldPlay = false) => {
        if (isSceneSelectionPending.current || isStartingScenario) {
            return;
        }
        if (!session && !snapshot.isSessionScene && nextScene.id === snapshot.sceneId && snapshot.status !== 'error'
            && (!shouldPlay || snapshot.status === 'playing')) {
            setMainView('player');
            return;
        }
        isSceneSelectionPending.current = true;
        setIsSelectingScene(true);
        try {
            if (session && !(await confirmSceneChange(nextScene.name))) return;
            if (await onScene(nextScene, shouldPlay)) {
                setMainView('player');
            }
        } finally {
            isSceneSelectionPending.current = false;
            setIsSelectingScene(false);
        }
    };

    const renderHeader = () => (
        <Header
            isHome={isHome}
            isMenuTransparent={isShowingPlayer && isTone}
            isMenuExpanded={sheet.openPanel === 'menu' || sheet.parentPanel !== undefined}
            onHomePress={() => setMainView('home')}
            onMenuPress={() => sheet.open('menu')}
        />
    );

    const renderArtwork = () => (
        <SceneVisual
            sceneId={snapshot.sceneId}
            isPlaying={isPlaying}
            rms={snapshot.rms}
            bells={snapshot.bells}
            space={snapshot.knobs.space ?? 0.5}
            frequencyHz={getSceneKnobs(snapshot, scene).frequencyHz}
            trainSpeed={snapshot.knobs.speed ?? 0.48}
            localMinute={localMinute}
            isForeground={isForeground && (!isTone || isShowingPlayer)}
            isStatic={isArtworkStatic}
            isMotionAllowed={isMotionAllowed}
            inputRef={visualInput}
        />
    );

    const renderMainView = () => {
        if (isHome) {
            return (
                <Home
                    header={renderHeader()}
                    scenes={homeScenes}
                    snapshot={snapshot}
                    sceneName={sceneName}
                    localMinute={localMinute}
                    moodIndex={homeMoodIndex}
                    onChangeMood={setHomeMoodIndex}
                    isMoodMatrixEnabled={isMoodMatrixEnabled}
                    isBusy={isStartingScenario || isSelectingScene}
                    isMotionAllowed={isMotionAllowed}
                    isArtworkAnimated={isForeground && isMotionAllowed && !isArtworkStatic}
                    error={error}
                    isNowPlayingVisible={isNowPlayingVisible}
                    nowPlayingDock={nowPlayingDock}
                    onNowPlayingDock={setNowPlayingDock}
                    onPlaying={onPlaying}
                    onOpenPlayer={() => setMainView('player')}
                    onPlayScene={next => { handleSelectScene(next, true); }}
                    onStartScenario={options => { handleStartScenario(options); }}
                    onConfigureScenarios={() => sheet.openScenarios(true)}
                />
            );
        }
        if (isShowingMoreScenes) {
            return (
                <MoreScenes
                    scenes={moreScenes}
                    selectedId={snapshot.sceneId}
                    isDisabled={isStartingScenario}
                    error={error}
                    onSelect={next => { handleSelectScene(next); }}
                />
            );
        }
        return (
            <Player
                snapshot={snapshot}
                scene={scene}
                sceneName={sceneName}
                error={error}
                isMotionAllowed={isMotionAllowed}
                artwork={isArtworkAboveControls && renderArtwork()}
                visualInput={visualInput}
                selectedKnobId={selectedKnobBySceneId[sceneId]}
                onSelectKnob={id => setSelectedKnobBySceneId(items => ({ ...items, [sceneId]: id }))}
                onKnob={onKnob}
                onResetKnobs={onResetKnobs}
                onPlaying={onPlaying}
                isTimerOpen={sheet.openPanel === 'timer'}
                onOpenTimer={() => sheet.open('timer')}
                onExtendTimer={onExtendTimer}
                onExtendStage={onExtendStage}
                onNextStage={onNextStage}
                onEndSession={onEndSession}
            />
        );
    };

    return (
        <View style={styles.screen}>
            {isTone && (
                <ToneBackdrop isVisible={isShowingPlayer} isMotionAllowed={isMotionAllowed}>
                    {renderArtwork()}
                </ToneBackdrop>
            )}
            <Reanimated.View
                key={mainView}
                entering={isMotionAllowed ? SCREEN_ENTER : undefined}
                exiting={isMotionAllowed ? SCREEN_EXIT : undefined}
                style={[styles.mainView, isHome && styles.homeScreen]}
            >
                {isShowingPlayer && !isTone && !isArtworkAboveControls && renderArtwork()}
                <Overlay pointerEvents={contentPointerEvents} style={styles.screen}>
                    <View pointerEvents={contentPointerEvents} style={[styles.content, isWide && styles.wideContent, isHome && styles.homeContent]}>
                        {!isHome && renderHeader()}
                        {renderMainView()}
                        {!isHome && (
                            <SceneTabs
                                scenes={directScenes}
                                selectedId={isShowingMoreScenes ? null : snapshot.sceneId}
                                hasMoreScenes={hasMoreScenes}
                                isMoreSelected={isShowingMoreScenes || moreScenes.some(item => item.id === snapshot.sceneId)}
                                onSelect={next => { handleSelectScene(next); }}
                                onMorePress={() => setMainView(isShowingMoreScenes ? 'player' : 'more')}
                            />
                        )}
                    </View>
                </Overlay>
            </Reanimated.View>
            <Panels
                sheet={sheet}
                snapshot={snapshot}
                scenes={scenes}
                isSceneOrderDefault={isSceneOrderDefault}
                onSceneOrder={onSceneOrder}
                isArtworkStatic={isArtworkStatic}
                onArtworkStatic={onArtworkStatic}
                isMoodMatrixEnabled={isMoodMatrixEnabled}
                onMoodMatrix={onMoodMatrix}
                isStartingScenario={isStartingScenario}
                error={error}
                onStartScenario={handleStartScenario}
                onTimer={onTimer}
                onExtendTimer={onExtendTimer}
                onScenario={onScenario}
                onImport={onImport}
            />
        </View>
    );
};

export default PlayerScreen;
