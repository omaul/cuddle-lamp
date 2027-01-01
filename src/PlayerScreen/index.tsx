import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, View, type HostInstance } from 'react-native';
import Reanimated, { Easing, FadeIn, FadeOut } from 'react-native-reanimated';
import { t } from '../i18n';
import type { NowPlayingDock } from '../components/NowPlayingBar';
import SceneTabs from '../components/SceneTabs';
import { splitScenes } from '../components/SceneTabs/splitScenes';
import { BAR_MAX_WIDTH, BAR_PADDING } from '../components/SceneTabs/styles';
import SceneVisual, { type SceneVisualInput } from '../components/SceneVisual';
import { focusStore } from '../input/focusStore';
import { useKeyboard } from '../input/useKeyboard';
import { useLayout } from '../layout/LayoutProvider';
import { PAGE_PADDING, getRailWidth } from '../layout/metrics';
import { getSceneType, type Scene } from '../player/catalog';
import type { PlayerSnapshot, PlayerStatus, SessionStageId } from '../player/Player';
import { ARE_SCENARIOS_VISIBLE, type SessionOptions } from '../player/sessions';
import FullscreenButton from './Fullscreen/FullscreenButton';
import FullscreenLayer from './Fullscreen/FullscreenLayer';
import { getMaterialArea, type MeasuredArea } from './Fullscreen/getMaterialArea';
import { HAS_FULLSCREEN, useFullscreen } from './Fullscreen/useFullscreen';
import Header from './Header';
import Home from './Home';
import { getPlaybackState } from './lib/getPlaybackState';
import { getSceneKnobs } from './lib/getSceneKnobs';
import { useAppMenu } from './lib/useAppMenu';
import { useMotionAllowed } from './lib/useMotionAllowed';
import { getTrainTitle, useSceneTime } from './lib/useSceneTime';
import MoreScenes from './MoreScenes';
import Panels from './Panels';
import type { Panel } from './PanelSheet/getPanelShell';
import { usePanelSheet } from './PanelSheet/usePanelSheet';
import Player from './Player';
import { confirmSceneChange } from './Session/confirmSceneChange';
import { useSessionAnnouncements } from './Session/useSessionAnnouncements';
import SceneBackdrop from './SceneBackdrop';
import styles from './styles';
import TimerBadge from './Timer/TimerBadge';

const SCREEN_ENTER = FadeIn.duration(280).easing(Easing.out(Easing.quad));
const SCREEN_EXIT = FadeOut.duration(180).easing(Easing.in(Easing.quad));

type MainView = 'home' | 'player' | 'more';

interface PlayerScreenProps {
    scenes: readonly Scene[];
    snapshot: PlayerSnapshot;
    /** На сколько поставлен таймер, вместе с поправками. */
    timerSeconds: number | null;
    /** На сколько его ставили в прошлый раз. */
    lastTimerSeconds?: number;
    lastScene?: Scene;
    isStartingScenario: boolean;
    error?: string;
    isArtworkStatic: boolean;
    onArtworkStatic: (value: boolean) => void;
    isSceneOrderDefault: boolean;
    onSceneOrder: (ids: readonly string[]) => void;
    onScene: (scene: Scene, shouldPlay?: boolean) => Promise<boolean>;
    onPlaying: (isPlaying: boolean) => void;
    onKnob: (id: string, value: number) => void;
    onResetKnobs: () => void;
    onTimer: (seconds: number | null) => void;
    onAdjustTimer: (seconds: number) => void;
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
    timerSeconds,
    lastTimerSeconds,
    lastScene,
    isStartingScenario,
    error,
    isArtworkStatic,
    onArtworkStatic,
    isSceneOrderDefault,
    onSceneOrder,
    onScene,
    onPlaying,
    onKnob,
    onResetKnobs,
    onTimer,
    onAdjustTimer,
    onStartScenario,
    onExtendStage,
    onNextStage,
    onEndSession,
    onScenario,
    onImport,
}) => {
    const layout = useLayout();
    const { kind, width, height, insets, isLandscape, isSpacious, isLargeText } = layout;
    const isMotionAllowed = useMotionAllowed();
    const sheet = usePanelSheet(isMotionAllowed);
    const { localMinute, isForeground } = useSceneTime(snapshot.sceneId, isArtworkStatic);
    const [mainView, setMainView] = useState<MainView>('home');
    const [selectedKnobBySceneId, setSelectedKnobBySceneId] = useState<Record<string, string>>({});
    const [isSelectingScene, setIsSelectingScene] = useState(false);
    const [miniPlayerDock, setMiniPlayerDock] = useState<NowPlayingDock>({ side: 'right', offsetY: 0 });
    const [hasPlayback, setHasPlayback] = useState(false);
    const [hasOpenedPlayer, setHasOpenedPlayer] = useState(false);
    const [measuredArea, setMeasuredArea] = useState<MeasuredArea>();
    const screen = useRef<HostInstance>(null);
    const visualInput = useRef<SceneVisualInput>(null);
    const isSceneSelectionPending = useRef(false);

    // Навигация своя для каждой ориентации: вертикально шапка и вкладки снизу, горизонтально полоса сбоку.
    const pagePadding = PAGE_PADDING[kind];
    const railWidth = getRailWidth(isSpacious, isLargeText);
    const screenArea = useMemo(() => ({ x: 0, y: 0, width, height }), [height, width]);
    const startInset = isLandscape ? 0 : insets.left;
    const mainWidth = width - (isLandscape ? railWidth + insets.left : 0);
    const barWidth = Math.min(BAR_MAX_WIDTH, mainWidth - startInset - insets.right - 2 * pagePadding) - 2 * BAR_PADDING;
    const { directScenes, moreScenes } = splitScenes(scenes, barWidth, isLargeText);
    const hasMoreScenes = moreScenes.length > 0;

    const isHome = mainView === 'home';
    // После поворота все сцены могут поместиться, тогда список «Ещё» уступает место плееру.
    const isShowingMoreScenes = mainView === 'more' && hasMoreScenes && !isLandscape;
    const isShowingPlayer = !isHome && !isShowingMoreScenes;
    const visibleView: MainView = isShowingMoreScenes ? 'more' : isHome ? 'home' : 'player';

    const { session } = snapshot;
    const { canPlay, isPlaying, isPlaybackOn, isStoppedSession } = getPlaybackState(snapshot);
    const fullscreen = useFullscreen(isPlaying, error);
    const { isFullscreen } = fullscreen;
    const sceneId = snapshot.sceneId ?? '';
    const scene = scenes.find(item => item.id === snapshot.sceneId);
    const sceneName = sceneId === 'night-train' ? getTrainTitle(localMinute) : snapshot.sceneName ?? scene?.name ?? t('player.defaultTitle');
    const sceneType = getSceneType(snapshot.sceneId);
    const fullscreenArea = sceneType.artwork === 'material' ? getMaterialArea(measuredArea, width, height) : screenArea;
    const artworkArea = isFullscreen ? fullscreenArea : measuredArea?.area;

    // Мини-плеер нужен, когда что-то уже играло, и остаётся на паузе, чтобы было куда вернуться.
    if ((isPlaying || session) && !hasPlayback) {
        setHasPlayback(true);
    }
    const hasMiniPlayer = hasPlayback && snapshot.sceneId !== null && snapshot.status !== 'error' && !isStoppedSession;

    // На карточке главной стоит то, что загружено в плеер. После сеанса там остаётся его звук,
    // отдельно его не включить, поэтому карточка возвращается к последней сцене.
    const nextHomeScene = isStoppedSession ? lastScene ?? scenes[0] : undefined;

    // Картинку создаём при первом входе в плеер и дальше не пересоздаём.
    if (isShowingPlayer && !hasOpenedPlayer) {
        setHasOpenedPlayer(true);
    }

    useSessionAnnouncements(snapshot, isShowingPlayer && isForeground);

    useEffect(() => {
        if (visibleView === 'home') return;
        const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
            setMainView(visibleView === 'more' ? 'player' : 'home');
            return true;
        });
        return () => subscription.remove();
    }, [visibleView]);

    useEffect(() => {
        focusStore.setScope(sheet.isVisible ? 'panel' : 'screen');
    }, [sheet.isVisible]);

    const handleStartScenario = async (options: SessionOptions) => {
        if (isSceneSelectionPending.current) return false;
        const didStart = await onStartScenario(options);
        if (didStart) {
            setMainView('player');
        }
        return didStart;
    };

    const handleSelectScene = async (nextScene: Scene, shouldPlay = false, shouldOpenPlayer = true) => {
        if (isSceneSelectionPending.current || isStartingScenario) {
            return;
        }
        // Сцену можно выбрать и с клавиатуры, пока поверх экрана открыта панель.
        if (sheet.isVisible) sheet.close();
        if (!session && !snapshot.isSessionScene && nextScene.id === snapshot.sceneId && snapshot.status !== 'error'
            && (!shouldPlay || snapshot.status === 'playing')) {
            setMainView('player');
            return;
        }
        isSceneSelectionPending.current = true;
        setIsSelectingScene(true);
        try {
            if (session && !(await confirmSceneChange(nextScene.name))) return;
            if (await onScene(nextScene, shouldPlay) && shouldOpenPlayer) {
                setMainView('player');
            }
        } finally {
            isSceneSelectionPending.current = false;
            setIsSelectingScene(false);
        }
    };

    const handleHome = () => {
        if (sheet.openPanel !== null) sheet.close();
        fullscreen.exit();
        setMainView('home');
    };

    const handleEnterFullscreen = () => {
        // После поворота «Ещё» уступает место плееру. Без этого обратный поворот вернул бы список и погасил картинку.
        setMainView('player');
        fullscreen.enter();
    };

    const handleOpenPanel = (panel: Panel) => {
        fullscreen.exit();
        sheet.start(panel);
    };

    const handleTogglePlaying = () => {
        if (!canPlay) return;
        if (isHome && nextHomeScene) handleSelectScene(nextHomeScene, true, false);
        else onPlaying(!isPlaybackOn);
    };

    useKeyboard({
        onSpace: handleTogglePlaying,
        onEscape: () => {
            if (sheet.openPanel !== null) sheet.goBack();
            else if (isFullscreen) fullscreen.exit();
            else if (isShowingMoreScenes) setMainView('player');
            else if (isShowingPlayer) handleHome();
        },
        onCommand: id => {
            if (id === 'play') handleTogglePlaying();
            else if (id === 'home') handleHome();
            else if (id === 'scenarios') handleOpenPanel('scenarios');
            else if (id === 'settings') handleOpenPanel('menu');
            else if (id === 'timer') handleOpenPanel('timer');
            else {
                const next = scenes.find(item => `scene:${item.id}` === id);
                if (next) handleSelectScene(next);
            }
        },
    });
    useAppMenu(scenes, isPlaybackOn);

    const timerBadge = isShowingPlayer && timerSeconds !== null && snapshot.remainingSeconds !== null && (
        <TimerBadge
            timerSeconds={timerSeconds}
            remainingSeconds={snapshot.remainingSeconds}
            onPress={() => sheet.start('timer')}
        />
    );

    const isHeaderTransparent = isShowingPlayer && sceneType.controls === 'choice';
    const fullscreenButton = HAS_FULLSCREEN && isShowingPlayer && snapshot.sceneId !== null && (
        <FullscreenButton isFullscreen={false} isTransparent={isHeaderTransparent} onPress={handleEnterFullscreen} />
    );

    const renderHeader = () => (
        <Header
            isHome={isHome}
            isMenuTransparent={isHeaderTransparent}
            timer={timerBadge}
            fullscreenButton={fullscreenButton}
            isMenuExpanded={sheet.openPanel === 'menu' || sheet.parentPanel !== undefined}
            onHomePress={handleHome}
            onMenuPress={() => sheet.start('menu')}
        />
    );

    const renderArtwork = () => (
        <SceneVisual
            sceneId={snapshot.sceneId}
            isPlaying={isPlaying}
            rms={snapshot.rms}
            bells={snapshot.bells}
            rhythm={snapshot.rhythm}
            space={snapshot.knobs.space ?? 0.5}
            drive={snapshot.knobs.drive ?? 0.32}
            frequencyHz={getSceneKnobs(snapshot, scene).frequencyHz}
            trainSpeed={snapshot.knobs.speed ?? 0.48}
            localMinute={localMinute}
            isForeground={isForeground && isShowingPlayer}
            isStatic={isArtworkStatic}
            isMotionAllowed={isMotionAllowed}
            area={artworkArea}
            inputRef={visualInput}
        />
    );

    const renderMainView = () => {
        if (isHome) {
            return (
                <Home
                    header={isLandscape ? undefined : renderHeader()}
                    width={mainWidth}
                    startInset={startInset}
                    scenes={scenes}
                    snapshot={snapshot}
                    scene={scene ?? lastScene}
                    sceneName={snapshot.sceneId === null && lastScene ? lastScene.name : sceneName}
                    nextScene={nextHomeScene}
                    localMinute={localMinute}
                    isBusy={isStartingScenario || isSelectingScene}
                    isMotionAllowed={isMotionAllowed}
                    isArtworkAnimated={isForeground && isMotionAllowed && !isArtworkStatic}
                    error={error}
                    hasMiniPlayer={hasMiniPlayer}
                    miniPlayerDock={miniPlayerDock}
                    onMiniPlayerDock={setMiniPlayerDock}
                    onTogglePlaying={handleTogglePlaying}
                    onOpenPlayer={() => setMainView('player')}
                    onPlayScene={next => { handleSelectScene(next, true); }}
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
                screen={screen}
                onArea={setMeasuredArea}
                visualInput={visualInput}
                selectedKnobId={selectedKnobBySceneId[sceneId]}
                onSelectKnob={id => setSelectedKnobBySceneId(items => ({ ...items, [sceneId]: id }))}
                onKnob={onKnob}
                onResetKnobs={onResetKnobs}
                onPlaying={onPlaying}
                onExtendStage={onExtendStage}
                onNextStage={onNextStage}
                onEndSession={onEndSession}
            />
        );
    };

    const contentInsets = {
        paddingTop: insets.top + (isSpacious ? 16 : 8),
        paddingRight: insets.right + pagePadding,
        paddingBottom: insets.bottom + (isSpacious ? 16 : 8),
        paddingLeft: startInset + pagePadding,
    };

    return (
        <View
            ref={screen}
            collapsable={false}
            style={styles.screen}
            onTouchStart={isFullscreen ? fullscreen.showExit : undefined}
            onPointerMove={isFullscreen ? fullscreen.showExit : undefined}
        >
            {hasOpenedPlayer && (
                <SceneBackdrop
                    isVisible={isShowingPlayer}
                    isMotionAllowed={isMotionAllowed}
                    sceneType={sceneType}
                    area={artworkArea}
                    isFullscreen={isFullscreen}
                >
                    {renderArtwork()}
                </SceneBackdrop>
            )}
            {isFullscreen ? (
                <FullscreenLayer
                    sceneId={snapshot.sceneId}
                    area={screenArea}
                    visualInput={visualInput}
                    top={contentInsets.paddingTop}
                    right={contentInsets.paddingRight}
                    isExitVisible={fullscreen.isExitVisible}
                    isMotionAllowed={isMotionAllowed}
                    onExit={fullscreen.exit}
                />
            ) : (
                <Reanimated.View
                    entering={isMotionAllowed ? SCREEN_ENTER : undefined}
                    exiting={isMotionAllowed ? SCREEN_EXIT : undefined}
                    pointerEvents="box-none"
                    accessibilityElementsHidden={sheet.isVisible}
                    importantForAccessibility={sheet.isVisible ? 'no-hide-descendants' : 'auto'}
                    style={styles.frame}
                >
                    {isLandscape && (
                        <SceneTabs
                            scenes={scenes}
                            selectedId={isShowingPlayer ? snapshot.sceneId : null}
                            onSelect={next => { handleSelectScene(next); }}
                            rail={{
                                width: railWidth,
                                insets,
                                hasLabels: isSpacious,
                                isHome,
                                onHomePress: handleHome,
                                onScenariosPress: ARE_SCENARIOS_VISIBLE ? () => sheet.start('scenarios') : undefined,
                                onMenuPress: () => sheet.start('menu'),
                            }}
                        />
                    )}
                    <View pointerEvents="box-none" style={styles.main}>
                        <Reanimated.View
                            key={visibleView}
                            pointerEvents="box-none"
                            entering={isMotionAllowed ? SCREEN_ENTER : undefined}
                            exiting={isMotionAllowed ? SCREEN_EXIT : undefined}
                            style={[styles.mainView, isHome && styles.homeScreen]}
                        >
                            {isHome ? renderMainView() : (
                                <View pointerEvents="box-none" style={[styles.content, isSpacious && styles.spaciousContent, contentInsets]}>
                                    {!isLandscape && renderHeader()}
                                    {renderMainView()}
                                    {!isLandscape && (
                                        <SceneTabs
                                            scenes={directScenes}
                                            selectedId={isShowingMoreScenes ? null : snapshot.sceneId}
                                            hasMoreScenes={hasMoreScenes}
                                            isMoreSelected={isShowingMoreScenes || moreScenes.some(item => item.id === snapshot.sceneId)}
                                            onSelect={next => { handleSelectScene(next); }}
                                            onMorePress={() => setMainView(isShowingMoreScenes ? 'player' : 'more')}
                                        />
                                    )}
                                    {isLandscape && timerBadge && (
                                        <View
                                            pointerEvents="box-none"
                                            style={[styles.floating, {
                                                top: contentInsets.paddingTop, left: contentInsets.paddingLeft,
                                            }]}
                                        >
                                            {timerBadge}
                                        </View>
                                    )}
                                    {isLandscape && fullscreenButton && (
                                        <View
                                            style={[styles.floating, {
                                                top: contentInsets.paddingTop, right: contentInsets.paddingRight,
                                            }]}
                                        >
                                            {fullscreenButton}
                                        </View>
                                    )}
                                </View>
                            )}
                        </Reanimated.View>
                    </View>
                </Reanimated.View>
            )}
            <Panels
                sheet={sheet}
                snapshot={snapshot}
                scenes={scenes}
                isSceneOrderDefault={isSceneOrderDefault}
                onSceneOrder={onSceneOrder}
                isArtworkStatic={isArtworkStatic}
                onArtworkStatic={onArtworkStatic}
                isStartingScenario={isStartingScenario}
                error={error}
                onStartScenario={handleStartScenario}
                timerSeconds={timerSeconds}
                lastTimerSeconds={lastTimerSeconds}
                onTimer={onTimer}
                onAdjustTimer={onAdjustTimer}
                onScenario={onScenario}
                onImport={onImport}
            />
        </View>
    );
};

export default PlayerScreen;
