import React, { useEffect, useRef, useState } from 'react';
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
import type { Area } from '../layout/types';
import { getSceneType, type Scene } from '../player/catalog';
import type { PlayerSnapshot, PlayerStatus, SessionStageId } from '../player/Player';
import { ARE_SCENARIOS_VISIBLE, type SessionOptions } from '../player/sessions';
import Header from './Header';
import Home from './Home';
import { getPlaybackState } from './lib/getPlaybackState';
import { getSceneKnobs } from './lib/getSceneKnobs';
import { useAppMenu } from './lib/useAppMenu';
import { useMotionAllowed } from './lib/useMotionAllowed';
import { getTrainTitle, useSceneTime } from './lib/useSceneTime';
import MoreScenes from './MoreScenes';
import Panels from './Panels';
import { usePanelSheet } from './PanelSheet/usePanelSheet';
import Player from './Player';
import { confirmSceneChange } from './Session/confirmSceneChange';
import { useSessionAnnouncements } from './Session/useSessionAnnouncements';
import SceneBackdrop from './SceneBackdrop';
import type { CompactNavigation } from './Settings/ToolsPanel';
import styles from './styles';
import TimerPanel from './Timer/TimerPanel';

const SCREEN_ENTER = FadeIn.duration(280).easing(Easing.out(Easing.quad));
const SCREEN_EXIT = FadeOut.duration(180).easing(Easing.in(Easing.quad));

type MainView = 'home' | 'player' | 'more';

/** Без сценариев в меню остались бы одни настройки, поэтому кнопка в шапке открывает их сразу. */
const MENU_PANEL = ARE_SCENARIOS_VISIBLE ? 'menu' : 'settings';

interface PlayerScreenProps {
    scenes: readonly Scene[];
    snapshot: PlayerSnapshot;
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
    const layout = useLayout();
    const { kind, width, insets, isLandscape, isSpacious, isLargeText } = layout;
    const isMotionAllowed = useMotionAllowed();
    const sheet = usePanelSheet(isMotionAllowed);
    const { localMinute, isForeground } = useSceneTime(snapshot.sceneId, isArtworkStatic);
    const [mainView, setMainView] = useState<MainView>('home');
    const [selectedKnobBySceneId, setSelectedKnobBySceneId] = useState<Record<string, string>>({});
    const [isSelectingScene, setIsSelectingScene] = useState(false);
    const [miniPlayerDock, setMiniPlayerDock] = useState<NowPlayingDock>({ side: 'right', offsetY: 0 });
    const [hasPlayback, setHasPlayback] = useState(false);
    const [hasOpenedPlayer, setHasOpenedPlayer] = useState(false);
    const [minutesInput, setMinutesInput] = useState('');
    const [compactNavigation, setCompactNavigation] = useState<CompactNavigation>('rail');
    const [artworkArea, setArtworkArea] = useState<Area>();
    const screen = useRef<HostInstance>(null);
    const visualInput = useRef<SceneVisualInput>(null);
    const isSceneSelectionPending = useRef(false);

    // Полоса сбоку нужна в горизонтальном окне. На телефоне сравниваем её с кнопками поверх картинки.
    const hasRail = isLandscape && (isSpacious || compactNavigation === 'rail');
    const pagePadding = PAGE_PADDING[kind];
    const railWidth = getRailWidth(isSpacious, isLargeText);
    const startInset = hasRail ? 0 : insets.left;
    const mainWidth = width - (hasRail ? railWidth + insets.left : 0);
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
    const sceneId = snapshot.sceneId ?? '';
    const scene = scenes.find(item => item.id === snapshot.sceneId);
    const sceneName = sceneId === 'night-train' ? getTrainTitle(localMinute) : snapshot.sceneName ?? scene?.name ?? t('player.defaultTitle');
    const sceneType = getSceneType(snapshot.sceneId);
    const isTimerInline = sheet.shell === 'inline';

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
        setMainView('home');
    };

    const handleToggleTimer = () => {
        if (sheet.openPanel === 'timer') sheet.close();
        else sheet.start('timer');
    };

    const handleSelectTimer = (seconds: number | null) => {
        onTimer(seconds);
        setMinutesInput('');
        sheet.close();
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
            else if (isShowingMoreScenes) setMainView('player');
            else if (isShowingPlayer) handleHome();
        },
        onCommand: id => {
            if (id === 'play') handleTogglePlaying();
            else if (id === 'home') handleHome();
            else if (id === 'settings' || id === 'scenarios') sheet.start(id);
            else if (id === 'timer') {
                if (isShowingPlayer) sheet.start('timer');
            } else {
                const next = scenes.find(item => `scene:${item.id}` === id);
                if (next) handleSelectScene(next);
            }
        },
    });
    useAppMenu(scenes, isPlaybackOn);

    const renderHeader = () => (
        <Header
            isHome={isHome}
            isFloating={isLandscape && !isHome}
            isMenuTransparent={isShowingPlayer && sceneType.controls === 'choice'}
            menuTitle={t(ARE_SCENARIOS_VISIBLE ? 'player.menu' : 'settings.title')}
            isMenuExpanded={sheet.openPanel === MENU_PANEL || sheet.parentPanel !== undefined}
            onHomePress={handleHome}
            onMenuPress={() => sheet.start(MENU_PANEL)}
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

    const timerPanel = (
        <TimerPanel
            canPlay={canPlay}
            isTimerOff={snapshot.remainingSeconds === null}
            minutesInput={minutesInput}
            onMinutesInput={setMinutesInput}
            onSelect={handleSelectTimer}
        />
    );

    const renderMainView = () => {
        if (isHome) {
            return (
                <Home
                    header={hasRail ? undefined : renderHeader()}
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
                onArea={setArtworkArea}
                visualInput={visualInput}
                selectedKnobId={selectedKnobBySceneId[sceneId]}
                onSelectKnob={id => setSelectedKnobBySceneId(items => ({ ...items, [sceneId]: id }))}
                onKnob={onKnob}
                onResetKnobs={onResetKnobs}
                onPlaying={onPlaying}
                isTimerOpen={sheet.openPanel === 'timer'}
                timerPanel={isTimerInline ? timerPanel : undefined}
                onToggleTimer={handleToggleTimer}
                onExtendTimer={onExtendTimer}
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
        <View ref={screen} collapsable={false} style={styles.screen}>
            {hasOpenedPlayer && (
                <SceneBackdrop
                    isVisible={isShowingPlayer}
                    isMotionAllowed={isMotionAllowed}
                    sceneType={sceneType}
                    area={artworkArea}
                >
                    {renderArtwork()}
                </SceneBackdrop>
            )}
            <View
                pointerEvents="box-none"
                accessibilityElementsHidden={sheet.isVisible}
                importantForAccessibility={sheet.isVisible ? 'no-hide-descendants' : 'auto'}
                style={styles.frame}
            >
                {hasRail && (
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
                            onSettingsPress: () => sheet.start('settings'),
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
                                {isLandscape && !hasRail && (
                                    <View
                                        pointerEvents="box-none"
                                        style={[styles.floatingHeader, {
                                            top: contentInsets.paddingTop, left: contentInsets.paddingLeft,
                                        }]}
                                    >
                                        {renderHeader()}
                                    </View>
                                )}
                            </View>
                        )}
                    </Reanimated.View>
                </View>
            </View>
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
                onTimer={onTimer}
                timerPanel={timerPanel}
                compactNavigation={compactNavigation}
                onCompactNavigation={setCompactNavigation}
                onScenario={onScenario}
                onImport={onImport}
            />
        </View>
    );
};

export default PlayerScreen;
