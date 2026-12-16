import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    AccessibilityInfo,
    Alert,
    Animated,
    BackHandler,
    Easing,
    Keyboard,
    KeyboardAvoidingView,
    Modal,
    PanResponder,
    Platform,
    Pressable,
    SafeAreaView,
    ScrollView,
    Switch,
    Text,
    TextInput,
    View,
    useWindowDimensions,
} from 'react-native';
import Reanimated, { Easing as ReanimatedEasing, FadeIn, FadeOut } from 'react-native-reanimated';
import AppIconPicker, { useAppIcon } from '../components/AppIconPicker';
import Choice from '../components/Choice';
import Knob from '../components/Knob';
import { MOODS } from '../components/MoodSphere/moods';
import PresetPicker from '../components/PresetPicker';
import NowPlayingBar, { type NowPlayingDock } from '../components/NowPlayingBar';
import PlayPauseIcon, { getPlaybackPhase } from '../components/PlayPauseIcon';
import ScenarioSetup from '../components/ScenarioSetup';
import SceneOrder from '../components/SceneOrder';
import SceneTabs, { getSceneTabIcon, MAX_SCENE_TABS } from '../components/SceneTabs';
import { isVignetteScene } from '../components/SceneVignette';
import SceneVisual, { type SceneVisualInput } from '../components/SceneVisual';
import SessionHome, { type HomeShortcut } from '../components/SessionHome';
import { getKnobChoice, type Scene } from '../player/catalog';
import type { PlayerSnapshot, PlayerStatus, SessionResult, SessionStageId } from '../player/Player';
import {
    DEFAULT_EVENING_SESSION,
    DEFAULT_FOCUS_SESSION,
    SCENARIO_TITLES,
    STAGE_EXTENSION_MINUTES,
    type ScenarioKind,
    type SessionOptions,
} from '../player/sessions';
import { colors } from '../theme';
import styles from './styles';
import { getTrainTitle, useSceneTime } from './useSceneTime';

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

const Overlay = Platform.OS === 'ios' ? SafeAreaView : View;
const SCREEN_ENTER = FadeIn.duration(280).easing(ReanimatedEasing.out(ReanimatedEasing.quad));
const SCREEN_EXIT = FadeOut.duration(180).easing(ReanimatedEasing.in(ReanimatedEasing.quad));

const STATUS_LABELS: Record<PlayerStatus, string> = {
    loading: 'Загрузка',
    paused: 'Пауза',
    playing: 'Воспроизведение',
    fading: 'Затухание',
    error: 'Ошибка',
};
type Panel = 'appIcon' | 'menu' | 'settings' | 'sceneOrder' | 'timer' | 'scenarios' | 'scenarioSetup' | 'tools';
// У меню заголовка нет: оно открывается кнопкой в шапке, и так понятно, что это меню.
const PANEL_TITLES: Partial<Record<Panel, string>> = {
    settings: 'Настройки',
    appIcon: 'Иконка приложения',
    sceneOrder: 'Порядок сцен',
    timer: 'Таймер сна',
    scenarios: 'Сценарии',
    scenarioSetup: 'Настройки сценария',
    tools: 'Инструменты разработки',
};
type MainView = 'home' | 'player' | 'more';
const PARENT_PANEL: Partial<Record<Panel, Panel>> = {
    settings: 'menu',
    appIcon: 'settings',
    sceneOrder: 'settings',
    scenarios: 'menu',
    scenarioSetup: 'scenarios',
    tools: 'settings',
};
const SCENARIOS: readonly { kind: ScenarioKind; detail: string }[] = [
    { kind: 'evening', detail: '10, 20 или 40 минут' },
    { kind: 'focus', detail: 'Рабочий блок, перерыв и возвращение к работе' },
];
const SESSION_RESULT_LABELS: Record<SessionResult['reason'], { finishing: string; finished: string }> = {
    silence: { finishing: 'Сеанс затихает', finished: 'Сеанс завершён · Тишина' },
    finalScene: { finishing: 'Переход к сцене «Сон»', finished: 'Сеанс завершён · Переход на «Сон»' },
    stopped: { finishing: 'Сеанс заканчивается', finished: 'Сеанс остановлен' },
    timer: { finishing: 'Таймер сработал, звук затихает', finished: 'Сеанс завершён по таймеру' },
    replaced: { finishing: 'Сеанс прерван сменой звука', finished: 'Сеанс прерван сменой звука' },
};
const STATUSES = Object.keys(STATUS_LABELS) as PlayerStatus[];
const MAX_TIMER_MINUTES = 1440;
const TIMER_EXTENSION_SECONDS = 10 * 60;
const TIMERS = [
    { title: 'Выкл.', seconds: null },
    { title: '15 мин', seconds: 900 },
    { title: '30 мин', seconds: 1800 },
    { title: '60 мин', seconds: 3600 },
];

export function formatRemainingSeconds(seconds: number): string {
    const rounded = Math.ceil(seconds);
    return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`;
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
    const { width, height, fontScale } = useWindowDimensions();
    const appIcon = useAppIcon();
    const [selectedKnobBySceneId, setSelectedKnobBySceneId] = useState<Record<string, string>>({});
    const [sceneJson, setSceneJson] = useState('');
    const [timerMinutesInput, setTimerMinutesInput] = useState('');
    const [mainView, setMainView] = useState<MainView>('home');
    const [homeMoodIndex, setHomeMoodIndex] = useState<number>();
    const [isSelectingScene, setIsSelectingScene] = useState(false);
    const [openPanel, setOpenPanel] = useState<Panel | null>(null);
    const [scenarioKind, setScenarioKind] = useState<ScenarioKind>('evening');
    const [areScenariosFromHome, setAreScenariosFromHome] = useState(false);
    const [hasPlayback, setHasPlayback] = useState(false);
    const [nowPlayingDock, setNowPlayingDock] = useState<NowPlayingDock>({ side: 'right', offsetY: 0 });
    const [isMotionAllowed, setIsMotionAllowed] = useState(false);
    const [sheetOffset] = useState(() => new Animated.Value(0));
    const [sheetProgress] = useState(() => new Animated.Value(0));
    const [toneOpacity] = useState(() => new Animated.Value(0));
    const { localMinute, isForeground } = useSceneTime(snapshot.sceneId, isArtworkStatic);
    const backdropOpacity = isMotionAllowed ? sheetProgress : 1;
    const sheetTranslation = useMemo(
        () => isMotionAllowed
            ? Animated.add(sheetOffset, sheetProgress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }))
            : sheetOffset,
        [height, isMotionAllowed, sheetOffset, sheetProgress],
    );
    const handleClosePanel = useCallback(() => {
        Keyboard.dismiss();
        if (!isMotionAllowed) {
            sheetProgress.setValue(0);
            setOpenPanel(null);
            return;
        }
        Animated.timing(sheetProgress, {
            toValue: 0,
            duration: 180,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
        }).start(({ finished }) => {
            if (finished) {
                setOpenPanel(null);
            }
        });
    }, [isMotionAllowed, sheetProgress]);
    const visualInput = useRef<SceneVisualInput>(null);
    const visualArea = useRef({ width: 0, height: 0 });
    const gripStartY = useRef(0);
    const isSceneSelectionPending = useRef(false);
    const announcedSessionResult = useRef<string>(null);
    const announcedStage = useRef<string>(null);
    const resetSheetOffset = useCallback(() => {
        if (!isMotionAllowed) {
            sheetOffset.setValue(0);
            return;
        }
        Animated.spring(sheetOffset, { toValue: 0, useNativeDriver: true }).start();
    }, [isMotionAllowed, sheetOffset]);
    const sheetDrag = useMemo(() => {
        return PanResponder.create({
            onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => dy > 4 && dy > Math.abs(dx),
            onPanResponderMove: (_, { dy }) => sheetOffset.setValue(Math.max(dy, 0)),
            onPanResponderRelease: (_, { dy, vy }) => {
                if (dy > 48 || (dy > 12 && vy > 0.45)) {
                    handleClosePanel();
                } else {
                    resetSheetOffset();
                }
            },
            onPanResponderTerminate: resetSheetOffset,
        });
    }, [handleClosePanel, resetSheetOffset, sheetOffset]);
    useEffect(() => {
        let isMounted = true;
        let hasPreferenceChanged = false;
        const preference = AccessibilityInfo.addEventListener('reduceMotionChanged', isReduced => {
            hasPreferenceChanged = true;
            setIsMotionAllowed(!isReduced);
        });
        AccessibilityInfo.isReduceMotionEnabled()
            .then(isReduced => {
                if (isMounted && !hasPreferenceChanged) {
                    setIsMotionAllowed(!isReduced);
                }
            })
            .catch(() => {});
        return () => {
            isMounted = false;
            preference.remove();
        };
    }, []);
    useEffect(() => {
        if (mainView === 'home') return;
        const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
            setMainView(mainView === 'more' ? 'player' : 'home');
            return true;
        });
        return () => subscription.remove();
    }, [mainView]);
    const isScrollablePanel = openPanel === 'appIcon' || openPanel === 'settings'
        || openPanel === 'tools' || openPanel === 'timer'
        || openPanel === 'sceneOrder' || openPanel === 'scenarios' || openPanel === 'scenarioSetup';
    const isSceneOrderPanel = openPanel === 'sceneOrder';
    const PanelContent = isScrollablePanel && !isSceneOrderPanel ? ScrollView : View;
    const parentPanel = openPanel === null || (openPanel === 'scenarios' && areScenariosFromHome)
        ? undefined : PARENT_PANEL[openPanel];
    const panelTitle = openPanel === null ? undefined : PANEL_TITLES[openPanel];
    const isShowingPlayer = mainView === 'player';
    const isShowingMoreScenes = mainView === 'more';
    const scene = scenes.find(item => item.id === snapshot.sceneId);
    const homeScenes = lastScene && !scenes.some(item => item.id === lastScene.id) ? [...scenes, lastScene] : scenes;
    const hasMoreScenes = scenes.length > MAX_SCENE_TABS;
    const directScenes = hasMoreScenes ? scenes.slice(0, MAX_SCENE_TABS - 1) : scenes;
    const moreScenes = hasMoreScenes ? scenes.slice(MAX_SCENE_TABS - 1) : [];
    const isMoreSelected = isShowingMoreScenes || moreScenes.some(item => item.id === snapshot.sceneId);
    const knobLabels = (snapshot.knobLabels ?? scene?.knobs ?? []).filter(
        (knob) => snapshot.knobs[knob.id] !== undefined,
    );
    const sceneId = snapshot.sceneId ?? '';
    const isThermalScene = sceneId === 'thermal-matter';
    const isToneScene = sceneId === 'solfeggio';
    const isShowingToneScene = isShowingPlayer && isToneScene;
    const isToneWide = isToneScene && width > height * 1.25;
    const hasLargeToneText = isToneScene && fontScale > 1.35;
    const isArtworkInVisualSpace = isVignetteScene(sceneId);
    const sceneName = sceneId === 'night-train' ? getTrainTitle(localMinute) : snapshot.sceneName ?? scene?.name ?? 'Плеер';
    const frequencyKnob = isToneScene
        ? knobLabels.find(knob => knob.id === 'frequency' && knob.choices?.param === 'tone.frequencyHz')
        : undefined;
    const frequencyHz = frequencyKnob?.choices
        ? getKnobChoice(frequencyKnob.choices, snapshot.knobs[frequencyKnob.id])
        : undefined;
    const overlayPointerEvents = Platform.OS === 'ios' && (sceneId === 'relax' || isThermalScene) ? 'box-none' : 'auto';
    const contentPointerEvents = isShowingPlayer ? overlayPointerEvents : 'auto';
    const activeKnob = knobLabels.find((knob) => knob.id === selectedKnobBySceneId[sceneId]) ?? knobLabels[0];
    const hasStandaloneFrequency = frequencyKnob !== undefined && knobLabels.length === 1;
    const isPlaying = snapshot.status === 'playing' || snapshot.status === 'fading';
    // Во время затухания кнопка уже означает «продолжить»: ядро плавно вернёт звук с текущей громкости.
    const playbackPhase = getPlaybackPhase(snapshot.status);
    const isPlaybackOn = playbackPhase === 'playing';
    const canPlay = snapshot.status !== 'loading' && snapshot.status !== 'error' && snapshot.sceneId !== null;
    const remainingSeconds = snapshot.remainingSeconds;
    const session = snapshot.session;
    const stageKey = session && !session.isEntering ? `${session.id}:${session.stageIndex}` : undefined;
    const sessionStageName = session?.stageName;
    const sessionResult = session ? undefined : snapshot.sessionResult;
    const resultLabels = sessionResult ? SESSION_RESULT_LABELS[sessionResult.reason] : undefined;
    const sessionResultLabel = sessionResult?.isFinishing ? resultLabels?.finishing : resultLabels?.finished;
    const sessionResultId = sessionResult?.id;
    const isStoppedSession = sessionResult !== undefined && sessionResult.reason !== 'finalScene'
        && sessionResult.reason !== 'replaced';
    const isHomeBusy = isStartingScenario || isSelectingScene;
    const canExtendTimer = snapshot.status === 'playing' && remainingSeconds !== null && remainingSeconds > 0;
    const timerMinutes = Number(timerMinutesInput);
    const isTimerInputValid = timerMinutes >= 1 && timerMinutes <= MAX_TIMER_MINUTES;
    const hasInvalidTimerInput = timerMinutesInput.length > 0 && !isTimerInputValid;
    const timerLabel = remainingSeconds === null ? 'Выключен' : formatRemainingSeconds(remainingSeconds);
    const nowPlayingSubtitle = useMemo(() => {
        if (snapshot.status === 'loading') return STATUS_LABELS.loading;
        if (session) return `${session.stageName} · ${formatRemainingSeconds(session.remainingSeconds)}`;
        if (remainingSeconds !== null) return `Таймер сна · ${timerLabel}`;
        if (!isPlaying) return STATUS_LABELS.paused;
        return undefined;
    }, [isPlaying, remainingSeconds, session, snapshot.status, timerLabel]);
    // Мини-плеер появляется, когда что-то заиграло, и остаётся на паузе, чтобы было куда вернуться.
    if ((isPlaying || session) && !hasPlayback) {
        setHasPlayback(true);
    }
    const isNowPlayingVisible = hasPlayback && snapshot.sceneId !== null && snapshot.status !== 'error' && !isStoppedSession;

    useEffect(() => {
        const opacity = isShowingToneScene ? 1 : 0;
        if (!isMotionAllowed || !isToneScene) {
            toneOpacity.setValue(opacity);
            return;
        }
        const transition = Animated.timing(toneOpacity, {
            toValue: opacity,
            duration: isShowingToneScene ? 280 : 180,
            useNativeDriver: true,
        });
        transition.start();
        return () => transition.stop();
    }, [isMotionAllowed, isShowingToneScene, isToneScene, toneOpacity]);

    useEffect(() => {
        if (Platform.OS === 'ios' && isShowingPlayer && isForeground && stageKey && sessionStageName
            && announcedStage.current !== stageKey) {
            announcedStage.current = stageKey;
            AccessibilityInfo.announceForAccessibilityWithOptions(`Этап: ${sessionStageName}`, { queue: true });
        }
    }, [isForeground, isShowingPlayer, stageKey, sessionStageName]);

    useEffect(() => {
        if (Platform.OS !== 'ios' || !isShowingPlayer || !isForeground || !sessionResultLabel) {
            return;
        }
        const announcement = `${sessionResultId}:${sessionResultLabel}`;
        if (announcement !== announcedSessionResult.current) {
            announcedSessionResult.current = announcement;
            AccessibilityInfo.announceForAccessibility(sessionResultLabel);
        }
    }, [isForeground, isShowingPlayer, sessionResultId, sessionResultLabel]);

    const handleBackPanel = () => {
        if (parentPanel) {
            Keyboard.dismiss();
            setOpenPanel(parentPanel);
        } else {
            handleClosePanel();
        }
    };

    const handleShowPanel = () => {
        if (!isMotionAllowed) {
            sheetProgress.setValue(1);
            return;
        }
        Animated.timing(sheetProgress, {
            toValue: 1,
            duration: 280,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
        }).start();
    };

    const handleSelectScenario = (kind: ScenarioKind) => {
        setScenarioKind(kind);
        sheetOffset.setValue(0);
        setOpenPanel('scenarioSetup');
    };

    const handleOpenScenarios = (fromHome: boolean) => {
        setAreScenariosFromHome(fromHome);
        sheetOffset.setValue(0);
        setOpenPanel('scenarios');
    };

    const handleOpenMenu = () => {
        sheetOffset.setValue(0);
        setOpenPanel('menu');
    };

    const handleStartScenario = async (options: SessionOptions) => {
        if (isSceneSelectionPending.current) return false;
        const didStart = await onStartScenario(options);
        if (didStart) {
            setMainView('player');
        }
        return didStart;
    };

    const handleSetCustomTimer = () => {
        if (canPlay && isTimerInputValid) {
            onTimer(timerMinutes * 60);
            handleClosePanel();
        }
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
            if (session) {
                const isConfirmed = await new Promise<boolean>(resolve => {
                    Alert.alert(
                        'Завершить сеанс и сменить сцену?',
                        `Текущий сеанс завершится. Откроется сцена «${nextScene.name}».`,
                        [
                            { text: 'Продолжить сеанс', style: 'cancel', onPress: () => resolve(false) },
                            { text: 'Сменить сцену', style: 'destructive', onPress: () => resolve(true) },
                        ],
                        { cancelable: true, onDismiss: () => resolve(false) },
                    );
                });
                if (!isConfirmed) return;
            }
            if (await onScene(nextScene, shouldPlay)) {
                setMainView('player');
            }
        } finally {
            isSceneSelectionPending.current = false;
            setIsSelectingScene(false);
        }
    };

    const renderSession = () => {
        if (!session) {
            return null;
        }
        const time = formatRemainingSeconds(session.remainingSeconds);
        const stageName = session.isEntering ? `Переход · ${session.stageName}` : session.stageName;
        const isLastStage = session.stageIndex + 1 === session.stageCount;
        const isSessionPlaying = snapshot.status === 'playing';
        return (
            <View style={[styles.panel, styles.sessionPanel]}>
                <View style={styles.sessionStatus}>
                    <Text accessibilityLiveRegion="polite" style={styles.rowTitle}>{stageName}</Text>
                    <View accessible accessibilityLabel={`До конца этапа ${time}`} style={styles.stageTime}>
                        <Text style={styles.secondary}>До конца этапа</Text>
                        <Text style={styles.stageCountdown}>{time}</Text>
                    </View>
                </View>
                <View style={styles.sessionActions}>
                    <Choice
                        title={isSessionPlaying ? 'Пауза' : 'Продолжить'}
                        primary
                        disabled={!canPlay}
                        onPress={() => onPlaying(!isSessionPlaying)}
                    />
                    <Choice
                        title={`Продлить +${STAGE_EXTENSION_MINUTES} мин`}
                        disabled={!canPlay}
                        onPress={() => onExtendStage(session, STAGE_EXTENSION_MINUTES * 60)}
                    />
                    <Choice
                        title={isLastStage ? 'К финалу' : 'Дальше'}
                        disabled={!canPlay}
                        onPress={() => onNextStage(session)}
                    />
                    <Choice title="Закончить" disabled={!canPlay} onPress={() => onEndSession(session.id)} />
                </View>
            </View>
        );
    };

    const renderSessionResult = () => {
        if (!sessionResultLabel) {
            return null;
        }
        return (
            <View style={[styles.panel, styles.sessionPanel]}>
                <Text accessibilityLiveRegion="polite" style={styles.rowTitle}>{sessionResultLabel}</Text>
            </View>
        );
    };

    const renderScenarios = () => (
        <View style={styles.scenarioList}>
            {SCENARIOS.map(({ kind, detail }) => (
                <Pressable
                    key={kind}
                    accessibilityRole="button"
                    accessibilityLabel={SCENARIO_TITLES[kind]}
                    accessibilityHint={detail}
                    onPress={() => handleSelectScenario(kind)}
                    style={({ pressed }) => [styles.row, styles.scenarioRow, pressed && styles.pressed]}
                >
                    <View style={styles.scenarioRowContent}>
                        <Text style={styles.rowTitle}>{SCENARIO_TITLES[kind]}</Text>
                        <Text style={styles.secondary}>{detail}</Text>
                    </View>
                    <View style={[styles.backIcon, styles.forwardIcon]} />
                </Pressable>
            ))}
        </View>
    );

    const renderTimer = () => (
        <View style={[styles.timerPanel, !isToneScene && styles.panel]}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Таймер сна, ${timerLabel}`}
                accessibilityState={{ expanded: openPanel === 'timer' }}
                onPress={() => {
                    setTimerMinutesInput('');
                    sheetOffset.setValue(0);
                    setOpenPanel('timer');
                }}
                style={[styles.row, styles.timerRow, isToneScene && styles.toneTimerRow]}
            >
                <Text style={styles.rowTitle}>{hasLargeToneText ? 'Таймер' : 'Таймер сна'}</Text>
                <View style={styles.timerValue}>
                    {(!isToneScene || remainingSeconds !== null) && (
                        <Text style={[styles.secondary, remainingSeconds !== null && styles.accentText, isToneScene && styles.toneTimerValue]}>
                            {timerLabel}
                        </Text>
                    )}
                    <View style={[styles.backIcon, styles.forwardIcon]} />
                </View>
            </Pressable>
            {(canExtendTimer || isToneScene) && (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Продлить таймер на 10 минут"
                    accessibilityElementsHidden={!canExtendTimer}
                    importantForAccessibility={canExtendTimer ? 'auto' : 'no-hide-descendants'}
                    disabled={!canExtendTimer}
                    onPress={() => onExtendTimer(TIMER_EXTENSION_SECONDS)}
                    style={({ pressed }) => [
                        styles.inlineAction, pressed && styles.pressed, !canExtendTimer && styles.hidden,
                    ]}
                >
                    <Text style={styles.accentText}>+10 мин</Text>
                </Pressable>
            )}
        </View>
    );

    const renderPlayButton = () => (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={isPlaybackOn ? 'Приостановить' : 'Воспроизвести'}
            accessibilityValue={isToneScene || isThermalScene ? { text: STATUS_LABELS[snapshot.status] } : undefined}
            accessibilityState={{ disabled: !canPlay }}
            disabled={!canPlay}
            onPress={() => onPlaying(!isPlaybackOn)}
            style={({ pressed }) => [
                styles.play,
                isThermalScene && styles.thermalPlay,
                isToneScene && styles.tonePlay,
                (pressed || !canPlay) && styles.pressed,
            ]}
        >
            <PlayPauseIcon
                phase={playbackPhase}
                size={20}
                color={isToneScene ? colors.accent : colors.ink}
                isMotionAllowed={isMotionAllowed}
            />
        </Pressable>
    );

    const artwork = isShowingPlayer || isToneScene ? (
        <SceneVisual
            sceneId={snapshot.sceneId}
            isPlaying={isPlaying}
            rms={snapshot.rms}
            bells={snapshot.bells}
            space={snapshot.knobs.space ?? 0.5}
            frequencyHz={frequencyHz}
            trainSpeed={snapshot.knobs.speed ?? 0.48}
            localMinute={localMinute}
            isForeground={isForeground && (!isToneScene || isShowingPlayer)}
            isStatic={isArtworkStatic}
            isMotionAllowed={isMotionAllowed}
            inputRef={visualInput}
        />
    ) : null;

    const renderSceneList = () => (
        <View style={styles.morePage}>
            <Text accessibilityRole="header" style={styles.moreTitle}>Другие сцены</Text>
            {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <ScrollView bounces={false} style={styles.moreScroll}>
                <View style={styles.panel}>
                    {moreScenes.map((item, index) => {
                        const isSelected = item.id === snapshot.sceneId;
                        const SceneIcon = getSceneTabIcon(item.id);
                        return (
                            <Pressable
                                key={item.id}
                                accessibilityRole="button"
                                accessibilityLabel={item.name}
                                accessibilityHint={item.description}
                                accessibilityState={{ selected: isSelected, disabled: isStartingScenario }}
                                disabled={isStartingScenario}
                                onPress={() => void handleSelectScene(item)}
                                style={({ pressed }) => [
                                    styles.row,
                                    index > 0 && styles.moreDivider,
                                    pressed && styles.pressed,
                                ]}
                            >
                                <SceneIcon
                                    accessible={false}
                                    color={isSelected ? colors.accent : colors.secondary}
                                    style={styles.moreIcon}
                                />
                                <View style={styles.scenarioRowContent}>
                                    <Text style={[styles.rowTitle, isSelected && styles.accentText]}>{item.name}</Text>
                                    {item.description && <Text style={styles.secondary}>{item.description}</Text>}
                                </View>
                                {isSelected && <Text style={[styles.secondary, styles.accentText]}>✓</Text>}
                            </Pressable>
                        );
                    })}
                </View>
            </ScrollView>
        </View>
    );

    const renderMenuButton = () => (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel="Меню"
            accessibilityState={{ expanded: openPanel === 'menu' || parentPanel !== undefined }}
            onPress={handleOpenMenu}
            style={({ pressed }) => [
                styles.menuButton, isShowingToneScene && styles.toneMenuButton, pressed && styles.pressed,
            ]}
        >
            <View style={styles.menuIcon}>
                <View style={styles.menuLine} />
                <View style={styles.menuLine} />
                <View style={styles.menuLine} />
            </View>
        </Pressable>
    );

    const renderMainHeader = () => (
        <View style={[styles.mainHeader, mainView === 'home' && styles.homeHeader]}>
            {mainView === 'home' ? (
                <Text accessibilityRole="header" style={styles.brand}>Cuddle Lamp</Text>
            ) : (
                <Pressable
                    accessibilityRole="button"
                    onPress={() => setMainView('home')}
                    style={({ pressed }) => [styles.homeButton, pressed && styles.pressed]}
                >
                    <View style={styles.backIcon} />
                    <Text style={styles.rowTitle}>На главную</Text>
                </Pressable>
            )}
            {renderMenuButton()}
        </View>
    );

    const renderSceneHeading = () => (
        <View style={[styles.sceneHeading, isToneScene && styles.toneHeading]}>
            <Text accessibilityRole="header" style={[styles.sceneTitle, isToneScene && styles.toneTitle]}>
                {session?.name ?? sceneName}
            </Text>
            {!isToneScene && !isStoppedSession && (
                <Text accessibilityLiveRegion="polite" style={[styles.secondary, styles.sceneStatus]}>
                    {[session && session.name !== sceneName ? sceneName : scene?.purpose, STATUS_LABELS[snapshot.status]]
                        .filter(Boolean).join(' · ')}
                </Text>
            )}
        </View>
    );

    const renderPlayerControls = () => (
        <>
            {!isToneScene && renderSceneHeading()}
            {error && (
                <Text accessibilityRole="alert" style={styles.error}>
                    {error}
                </Text>
            )}
            {renderSession()}
            {renderSessionResult()}
            {(!isToneScene || sessionResult) && (
                <View style={styles.transport}>
                    {renderTimer()}
                    {!session && (!isStoppedSession || !snapshot.isSessionScene) && renderPlayButton()}
                </View>
            )}
            {activeKnob && !isStoppedSession && (
                <View style={!hasStandaloneFrequency && styles.soundPanel}>
                    {activeKnob.choices ? (
                        <PresetPicker
                            key={`${sceneId}/${activeKnob.id}`}
                            title={activeKnob.name}
                            choices={activeKnob.choices}
                            position={snapshot.knobs[activeKnob.id]}
                            isDisabled={!canPlay}
                            isCompact={hasStandaloneFrequency}
                            onSelect={next => onKnob(activeKnob.id, next)}
                        />
                    ) : (
                        <Knob
                            key={`${sceneId}/${activeKnob.id}`}
                            title={activeKnob.name}
                            value={snapshot.knobs[activeKnob.id]}
                            disabled={!canPlay}
                            onChange={(next) => onKnob(activeKnob.id, next)}
                        />
                    )}
                    {(!activeKnob.choices || knobLabels.length > 1) && (
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.parameters}
                        >
                            {knobLabels.map((knob) => {
                                const isSelected = knob.id === activeKnob.id;
                                return (
                                    <Pressable
                                        key={knob.id}
                                        accessibilityRole="tab"
                                        accessibilityState={{ selected: isSelected }}
                                        onPress={() =>
                                            setSelectedKnobBySceneId((items) => ({
                                                ...items,
                                                [sceneId]: knob.id,
                                            }))
                                        }
                                        style={[styles.parameter, isSelected && styles.selectedParameter]}
                                    >
                                        <Text style={[styles.parameterLabel, isSelected && styles.accentText]}>
                                            {knob.name}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </ScrollView>
                    )}
                    {!hasStandaloneFrequency && (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityState={{ disabled: !canPlay }}
                            disabled={!canPlay}
                            onPress={onResetKnobs}
                            style={({ pressed }) => [styles.resetKnobs, (pressed || !canPlay) && styles.pressed]}
                        >
                            <Text style={styles.secondary}>Вернуть авторский звук</Text>
                        </Pressable>
                    )}
                </View>
            )}
            {isToneScene && !sessionResult && (
                <View style={styles.transport}>
                    {renderTimer()}
                    {renderPlayButton()}
                </View>
            )}
        </>
    );

    const renderHome = () => {
        const shortcuts: HomeShortcut[] = [
            {
                title: SCENARIO_TITLES.evening,
                iconId: 'sleep',
                disabled: !canPlay,
                onPress: () => { handleStartScenario(DEFAULT_EVENING_SESSION); },
            },
            {
                title: SCENARIO_TITLES.focus,
                iconId: 'focus',
                disabled: !canPlay,
                onPress: () => { handleStartScenario(DEFAULT_FOCUS_SESSION); },
            },
        ];

        const mood = homeMoodIndex === undefined ? undefined : MOODS[homeMoodIndex];
        const isEveningRecommendation = mood?.sceneId === 'evening-lamp';
        const recommendedScene = homeScenes.find(item => item.id === mood?.sceneId);
        const handlePlayRecommendation = () => {
            if (isEveningRecommendation) {
                if (session?.name === SCENARIO_TITLES.evening) {
                    setMainView('player');
                } else {
                    handleStartScenario(DEFAULT_EVENING_SESSION);
                }
            } else if (recommendedScene) {
                handleSelectScene(recommendedScene, true);
            }
        };

        return (
            <SessionHome
                header={renderMainHeader()}
                scenes={homeScenes}
                localMinute={localMinute}
                moodIndex={homeMoodIndex}
                isMoodMatrixEnabled={isMoodMatrixEnabled}
                recommendation={isEveningRecommendation ? SCENARIO_TITLES.evening : recommendedScene?.name}
                canPlayRecommendation={isEveningRecommendation ? canPlay : recommendedScene !== undefined}
                activeSceneId={isPlaying ? snapshot.sceneId : null}
                shortcuts={shortcuts}
                isBusy={isHomeBusy}
                isLoading={snapshot.status === 'loading'}
                isMotionAllowed={isForeground && isMotionAllowed && !isArtworkStatic}
                error={error}
                footer={isNowPlayingVisible ? (
                    <NowPlayingBar
                        title={session?.name ?? sceneName}
                        subtitle={nowPlayingSubtitle}
                        icon={getSceneTabIcon(sceneId)}
                        phase={playbackPhase}
                        canPlay={canPlay}
                        dock={nowPlayingDock}
                        isMotionAllowed={isMotionAllowed}
                        onOpen={() => setMainView('player')}
                        onTogglePlaying={() => onPlaying(!isPlaybackOn)}
                        onDock={setNowPlayingDock}
                    />
                ) : undefined}
                onChangeMood={setHomeMoodIndex}
                onPlayRecommendation={handlePlayRecommendation}
                onSelectScene={next => { handleSelectScene(next, true); }}
                onConfigureScenarios={() => handleOpenScenarios(true)}
            />
        );
    };

    const renderMainContent = () => {
        if (mainView === 'home') return renderHome();
        if (!isShowingPlayer) {
            return renderSceneList();
        }
        if (isThermalScene) {
            return (
                <>
                    <View pointerEvents="none" style={styles.visualSpace} />
                    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
                    {renderSessionResult()}
                    <View pointerEvents="box-none" style={styles.thermalTransport}>
                        <Text accessibilityRole="header" style={styles.thermalTitle}>{sceneName}</Text>
                        {renderPlayButton()}
                    </View>
                </>
            );
        }
        if (isToneScene) {
            return (
                <>
                    {renderSceneHeading()}
                    <ScrollView
                        bounces={false}
                        style={[styles.toneControls, isToneWide && styles.toneControlsWide]}
                        contentContainerStyle={styles.toneControlsContent}
                    >
                        {renderPlayerControls()}
                    </ScrollView>
                </>
            );
        }
        return (
            <>
                <View
                    style={styles.visualSpace}
                    pointerEvents={sceneId === 'sleep' ? 'auto' : 'none'}
                    onLayout={({ nativeEvent }) => {
                        visualArea.current = nativeEvent.layout;
                    }}
                    onTouchStart={(event) => visualInput.current?.handleTouches(event, visualArea.current)}
                    onTouchMove={(event) => visualInput.current?.handleTouches(event, visualArea.current)}
                    onTouchEnd={(event) => visualInput.current?.handleTouchEnd(event)}
                    onTouchCancel={(event) => visualInput.current?.handleTouchEnd(event)}
                >
                    {isArtworkInVisualSpace && artwork}
                </View>
                <ScrollView bounces={false} style={styles.playerScroll} contentContainerStyle={styles.playerScrollContent}>
                    {renderPlayerControls()}
                </ScrollView>
            </>
        );
    };

    return (
        <View style={styles.screen}>
            {isToneScene && (
                <Animated.View pointerEvents="none" style={[styles.toneArtwork, { opacity: toneOpacity }]}>
                    {artwork}
                    <View style={[styles.toneScrim, hasLargeToneText && styles.toneScrimLargeText]} />
                </Animated.View>
            )}
            <Reanimated.View
                key={mainView}
                entering={isMotionAllowed ? SCREEN_ENTER : undefined}
                exiting={isMotionAllowed ? SCREEN_EXIT : undefined}
                style={[styles.mainView, mainView === 'home' && styles.homeScreen]}
            >
                {isShowingPlayer && !isToneScene && !isArtworkInVisualSpace && artwork}
                <Overlay pointerEvents={contentPointerEvents} style={styles.screen}>
                    <View pointerEvents={contentPointerEvents} style={[styles.content, mainView === 'home' && styles.homeContent]}>
                        {mainView !== 'home' && renderMainHeader()}
                        {renderMainContent()}
                        {(isShowingPlayer || isShowingMoreScenes) && (
                            <SceneTabs
                                scenes={directScenes}
                                selectedId={isShowingMoreScenes ? null : snapshot.sceneId}
                                hasMoreScenes={hasMoreScenes}
                                isMoreSelected={isMoreSelected}
                                onSelect={item => void handleSelectScene(item)}
                                onMorePress={() => setMainView(isShowingMoreScenes ? 'player' : 'more')}
                            />
                        )}
                    </View>
                </Overlay>
            </Reanimated.View>
            <Modal
                transparent
                visible={openPanel !== null}
                onShow={handleShowPanel}
                onRequestClose={handleBackPanel}
            >
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    enabled={openPanel === 'timer' || openPanel === 'scenarioSetup'}
                    style={styles.modalLayout}
                >
                    <Animated.View pointerEvents="none" style={[styles.backdrop, { opacity: backdropOpacity }]} />
                    <Pressable
                        accessible={false}
                        importantForAccessibility="no"
                        onPress={handleClosePanel}
                        style={styles.dismissArea}
                    />
                    <Animated.View
                        style={[styles.sheet, { transform: [{ translateY: sheetTranslation }] }]}
                        accessibilityViewIsModal
                        onAccessibilityEscape={handleBackPanel}
                        {...(isScrollablePanel ? {} : sheetDrag.panHandlers)}
                    >
                        <Overlay style={styles.sheetContent}>
                            <View {...(isScrollablePanel ? sheetDrag.panHandlers : {})}>
                                <View
                                    collapsable={false}
                                    accessible
                                    accessibilityRole="button"
                                    accessibilityLabel="Закрыть"
                                    accessibilityActions={[{ name: 'activate' }]}
                                    onAccessibilityAction={handleClosePanel}
                                    onAccessibilityTap={handleClosePanel}
                                    style={styles.grabArea}
                                    onStartShouldSetResponder={() => true}
                                    onResponderGrant={({ nativeEvent }) => {
                                        gripStartY.current = nativeEvent.pageY;
                                        sheetOffset.stopAnimation();
                                    }}
                                    onResponderMove={({ nativeEvent }) => {
                                        sheetOffset.setValue(Math.max(0, nativeEvent.pageY - gripStartY.current));
                                    }}
                                    onResponderRelease={({ nativeEvent }) => {
                                        if (nativeEvent.pageY - gripStartY.current >= 24) {
                                            handleClosePanel();
                                        } else {
                                            resetSheetOffset();
                                        }
                                    }}
                                    onResponderTerminationRequest={() => false}
                                    onResponderTerminate={resetSheetOffset}
                                >
                                    <View pointerEvents="none" style={styles.grabber} />
                                </View>
                                {panelTitle && (
                                    <View style={styles.sheetHeader}>
                                        {parentPanel && (
                                            <Pressable
                                                accessibilityRole="button"
                                                accessibilityLabel="Назад"
                                                onPress={handleBackPanel}
                                                style={[styles.sheetAction, styles.sheetBackAction]}
                                            >
                                                <View style={styles.backIcon} />
                                            </Pressable>
                                        )}
                                        <Text accessibilityRole="header" style={styles.sheetTitle}>
                                            {openPanel === 'scenarioSetup' ? SCENARIO_TITLES[scenarioKind] : panelTitle}
                                        </Text>
                                    </View>
                                )}
                            </View>
                            <PanelContent
                                style={isSceneOrderPanel ? styles.sceneOrderPanel : undefined}
                                {...(isScrollablePanel && !isSceneOrderPanel && {
                                    keyboardShouldPersistTaps: 'handled',
                                    automaticallyAdjustKeyboardInsets: openPanel === 'tools',
                                    bounces: false,
                                })}
                            >
                                {openPanel === 'menu' && (
                                    <>
                                        {isThermalScene && (
                                            <View style={styles.transport}>{renderTimer()}</View>
                                        )}
                                        <Pressable
                                            accessibilityRole="button"
                                            onPress={() => handleOpenScenarios(false)}
                                            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                                        >
                                            <Text style={styles.rowTitle}>Сценарии</Text>
                                            <View style={[styles.backIcon, styles.forwardIcon]} />
                                        </Pressable>
                                        <Pressable
                                            accessibilityRole="button"
                                            onPress={() => setOpenPanel('settings')}
                                            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                                        >
                                            <Text style={styles.rowTitle}>Настройки</Text>
                                            <View style={[styles.backIcon, styles.forwardIcon]} />
                                        </Pressable>
                                    </>
                                )}
                                {openPanel === 'settings' && (
                                    <>
                                        <Pressable
                                            accessibilityRole="button"
                                            accessibilityLabel="Порядок сцен"
                                            onPress={() => setOpenPanel('sceneOrder')}
                                            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                                        >
                                            <Text style={styles.rowTitle}>Порядок сцен</Text>
                                            <View style={[styles.backIcon, styles.forwardIcon]} />
                                        </Pressable>
                                        {appIcon.currentIcon !== null && (
                                            <Pressable
                                                accessibilityRole="button"
                                                accessibilityLabel="Иконка приложения"
                                                onPress={() => setOpenPanel('appIcon')}
                                                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                                            >
                                                <Text style={styles.rowTitle}>Иконка приложения</Text>
                                                <View style={[styles.backIcon, styles.forwardIcon]} />
                                            </Pressable>
                                        )}
                                        <View style={styles.row}>
                                            <Text style={styles.rowTitle}>Матрица настроений</Text>
                                            <Switch
                                                accessibilityLabel="Матрица настроений"
                                                accessibilityHint="Заменяет шар на главном экране"
                                                value={isMoodMatrixEnabled}
                                                onValueChange={onMoodMatrix}
                                            />
                                        </View>
                                        <View style={styles.row}>
                                            <Text style={styles.rowTitle}>Статичный облик</Text>
                                            <Switch
                                                accessibilityLabel="Статичный облик"
                                                value={isArtworkStatic}
                                                onValueChange={onArtworkStatic}
                                            />
                                        </View>
                                    </>
                                )}
                                {openPanel === 'appIcon' && <AppIconPicker {...appIcon} />}
                                {openPanel === 'sceneOrder' && (
                                    <SceneOrder scenes={scenes} isDefault={isSceneOrderDefault} onReorder={onSceneOrder} />
                                )}
                                {openPanel === 'scenarios' && renderScenarios()}
                                {openPanel === 'scenarioSetup' && (
                                    <ScenarioSetup
                                        kind={scenarioKind}
                                        canStart={canPlay && !isStartingScenario}
                                        error={error}
                                        onStart={handleStartScenario}
                                        onStarted={handleClosePanel}
                                    />
                                )}
                                {__DEV__ && openPanel === 'settings' && (onScenario || onImport) && (
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel="DEV, инструменты разработки"
                                        onPress={() => setOpenPanel('tools')}
                                        style={({ pressed }) => [styles.row, styles.panel, pressed && styles.pressed]}
                                    >
                                        <Text style={styles.rowTitle}>DEV</Text>
                                        <View style={styles.timerValue}>
                                            <Text style={styles.secondary}>Инструменты разработки</Text>
                                            <View style={[styles.backIcon, styles.forwardIcon]} />
                                        </View>
                                    </Pressable>
                                )}
                                {openPanel === 'timer' && (
                                    <>
                                        <View style={styles.choices}>
                                            {TIMERS.map(({ title, seconds }) => (
                                                <Choice
                                                    key={title}
                                                    title={title}
                                                    selected={seconds === null && remainingSeconds === null}
                                                    disabled={!canPlay}
                                                    onPress={() => {
                                                        onTimer(seconds);
                                                        handleClosePanel();
                                                    }}
                                                />
                                            ))}
                                        </View>
                                        <View style={styles.customTimer}>
                                            <TextInput
                                                accessibilityLabel="Длительность таймера в минутах"
                                                accessibilityHint={`От 1 до ${MAX_TIMER_MINUTES} минут`}
                                                placeholder="Свои минуты"
                                                placeholderTextColor={styles.input.color}
                                                inputMode="numeric"
                                                maxLength={4}
                                                editable={canPlay}
                                                value={timerMinutesInput}
                                                onChangeText={value => setTimerMinutesInput(/^\d*$/.test(value) ? value : '')}
                                                onSubmitEditing={handleSetCustomTimer}
                                                style={styles.timerInput}
                                            />
                                            <Choice
                                                title="Установить"
                                                primary
                                                disabled={!canPlay || !isTimerInputValid}
                                                onPress={handleSetCustomTimer}
                                            />
                                            {hasInvalidTimerInput && (
                                                <Text accessibilityLiveRegion="polite" style={styles.timerInputHint}>
                                                    От 1 до {MAX_TIMER_MINUTES} минут
                                                </Text>
                                            )}
                                        </View>
                                    </>
                                )}
                                {__DEV__ && openPanel === 'tools' && onScenario && (
                                    <>
                                        <Text accessibilityRole="header" style={styles.heading}>
                                            Тестовые состояния
                                        </Text>
                                        <View style={styles.choices}>
                                            {STATUSES.map((status) => (
                                                <Choice
                                                    key={status}
                                                    title={STATUS_LABELS[status]}
                                                    onPress={() => onScenario(status)}
                                                />
                                            ))}
                                            <Choice
                                                title="Запуск с таймером на 5 с"
                                                onPress={() => {
                                                    onScenario('playing');
                                                    onTimer(5);
                                                }}
                                            />
                                        </View>
                                    </>
                                )}
                                {__DEV__ && openPanel === 'tools' && onImport && (
                                    <Choice
                                        title="5 с для проверки"
                                        disabled={!canPlay}
                                        onPress={() => {
                                            onTimer(5);
                                            handleClosePanel();
                                        }}
                                    />
                                )}
                                {__DEV__ && openPanel === 'tools' && onImport && (
                                    <>
                                        <Text accessibilityRole="header" style={styles.heading}>
                                            Импорт из студии
                                        </Text>
                                        <TextInput
                                            accessibilityLabel="JSON сцены"
                                            placeholder="Вставьте JSON сцены"
                                            placeholderTextColor={styles.input.color}
                                            multiline
                                            autoCorrect={false}
                                            autoCapitalize="none"
                                            spellCheck={false}
                                            style={styles.input}
                                            value={sceneJson}
                                            onChangeText={setSceneJson}
                                        />
                                        <Choice
                                            title="Загрузить сцену"
                                            disabled={sceneJson.trim().length === 0}
                                            onPress={() => {
                                                Keyboard.dismiss();
                                                handleClosePanel();
                                                onImport(sceneJson);
                                            }}
                                        />
                                    </>
                                )}
                            </PanelContent>
                        </Overlay>
                    </Animated.View>
                </KeyboardAvoidingView>
            </Modal>
        </View>
    );
};

export default PlayerScreen;
