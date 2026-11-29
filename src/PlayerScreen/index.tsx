import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    Animated,
    BackHandler,
    Easing,
    Image,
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
import Choice from '../components/Choice';
import Knob from '../components/Knob';
import PresetPicker from '../components/PresetPicker';
import ScenarioSetup from '../components/ScenarioSetup';
import SceneOrder from '../components/SceneOrder';
import SceneTabs, { getSceneTabIcon, MAX_SCENE_TABS } from '../components/SceneTabs';
import { isVignetteScene } from '../components/SceneVignette';
import SceneVisual, { type SceneVisualInput } from '../components/SceneVisual';
import { getKnobChoice, type Scene } from '../player/catalog';
import type { PlayerSnapshot, PlayerStatus, SessionStageId } from '../player/Player';
import { SCENARIO_TITLES, STAGE_EXTENSION_MINUTES, type ScenarioKind, type SessionOptions } from '../player/sessions';
import styles from './styles';
import { getTrainTitle, useSceneTime } from './useSceneTime';

interface PlayerScreenProps {
    scenes: readonly Scene[];
    snapshot: PlayerSnapshot;
    error?: string;
    isArtworkStatic: boolean;
    onArtworkStatic: (value: boolean) => void;
    isSceneOrderDefault: boolean;
    onSceneOrder: (ids: readonly string[]) => void;
    onScene: (scene: Scene) => Promise<boolean>;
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

const STATUS_LABELS: Record<PlayerStatus, string> = {
    loading: 'Загрузка',
    paused: 'Пауза',
    playing: 'Воспроизведение',
    fading: 'Затухание',
    error: 'Ошибка',
};
const PANEL_TITLES = {
    settings: 'Настройки',
    sceneOrder: 'Порядок сцен',
    timer: 'Таймер сна',
    scenarios: 'Сценарии',
    scenarioSetup: 'Настройки сценария',
    tools: 'Инструменты разработки',
};
type Panel = keyof typeof PANEL_TITLES;
const PARENT_PANEL: Partial<Record<Panel, Panel>> = {
    sceneOrder: 'settings',
    scenarios: 'settings',
    scenarioSetup: 'scenarios',
    tools: 'settings',
};
const SCENARIOS: readonly { kind: ScenarioKind; detail: string }[] = [
    { kind: 'evening', detail: '10, 20 или 40 минут' },
    { kind: 'focus', detail: 'Рабочий блок, перерыв и возвращение к работе' },
];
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
    const { height } = useWindowDimensions();
    const { localMinute, isForeground } = useSceneTime(snapshot.sceneId, isArtworkStatic);
    const [selectedKnobBySceneId, setSelectedKnobBySceneId] = useState<Record<string, string>>({});
    const [sceneJson, setSceneJson] = useState('');
    const [timerMinutesInput, setTimerMinutesInput] = useState('');
    const [isShowingMoreScenes, setIsShowingMoreScenes] = useState(false);
    const [openPanel, setOpenPanel] = useState<Panel | null>(null);
    const [scenarioKind, setScenarioKind] = useState<ScenarioKind>('evening');
    const [sheetOffset] = useState(() => new Animated.Value(0));
    const [sheetProgress] = useState(() => new Animated.Value(0));
    const sheetTranslation = useMemo(
        () => Animated.add(sheetOffset, sheetProgress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] })),
        [height, sheetOffset, sheetProgress],
    );
    const handleClosePanel = useCallback(() => {
        Keyboard.dismiss();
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
    }, [sheetProgress]);
    const visualInput = useRef<SceneVisualInput>(null);
    const visualArea = useRef({ width: 0, height: 0 });
    const gripStartY = useRef(0);
    const pendingScene = useRef<{ id: string }>(null);
    const resetSheetOffset = useCallback(() => {
        Animated.spring(sheetOffset, { toValue: 0, useNativeDriver: true }).start();
    }, [sheetOffset]);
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
        if (!isShowingMoreScenes) return;
        const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
            setIsShowingMoreScenes(false);
            return true;
        });
        return () => subscription.remove();
    }, [isShowingMoreScenes]);
    const isScrollablePanel = openPanel === 'tools' || openPanel === 'timer'
        || openPanel === 'sceneOrder' || openPanel === 'scenarios' || openPanel === 'scenarioSetup';
    const isSceneOrderPanel = openPanel === 'sceneOrder';
    const PanelContent = isScrollablePanel && !isSceneOrderPanel ? ScrollView : View;
    const parentPanel = openPanel === null ? undefined : PARENT_PANEL[openPanel];
    const panelTitle = openPanel === null ? undefined : PANEL_TITLES[openPanel];
    const scene = scenes.find(item => item.id === snapshot.sceneId);
    const hasMoreScenes = scenes.length > MAX_SCENE_TABS;
    const directScenes = hasMoreScenes ? scenes.slice(0, MAX_SCENE_TABS - 1) : scenes;
    const moreScenes = hasMoreScenes ? scenes.slice(MAX_SCENE_TABS - 1) : [];
    const isMoreSelected = isShowingMoreScenes || moreScenes.some(item => item.id === snapshot.sceneId);
    const knobLabels = (snapshot.knobLabels ?? scene?.knobs ?? []).filter(
        (knob) => snapshot.knobs[knob.id] !== undefined,
    );
    const sceneId = snapshot.sceneId ?? '';
    const isToneScene = sceneId === 'solfeggio';
    const hasToneArtwork = Platform.OS === 'ios' && isToneScene;
    const isArtworkInVisualSpace = hasToneArtwork || isVignetteScene(sceneId);
    const sceneName = sceneId === 'night-train' ? getTrainTitle(localMinute) : snapshot.sceneName ?? scene?.name ?? 'Плеер';
    const frequencyKnob = isToneScene
        ? knobLabels.find(knob => knob.id === 'frequency' && knob.choices?.param === 'tone.frequencyHz')
        : undefined;
    const frequencyHz = frequencyKnob?.choices
        ? getKnobChoice(frequencyKnob.choices, snapshot.knobs[frequencyKnob.id])
        : undefined;
    const overlayPointerEvents = Platform.OS === 'ios' && sceneId === 'relax' ? 'box-none' : 'auto';
    const contentPointerEvents = isShowingMoreScenes ? 'auto' : overlayPointerEvents;
    const activeKnob = knobLabels.find((knob) => knob.id === selectedKnobBySceneId[sceneId]) ?? knobLabels[0];
    const hasStandaloneFrequency = frequencyKnob !== undefined && knobLabels.length === 1;
    const isPlaying = snapshot.status === 'playing' || snapshot.status === 'fading';
    const canPlay = snapshot.status !== 'loading' && snapshot.status !== 'error' && snapshot.sceneId !== null;
    const remainingSeconds = snapshot.remainingSeconds;
    const session = snapshot.session;
    const canExtendTimer = snapshot.status === 'playing' && remainingSeconds !== null && remainingSeconds > 0;
    const timerMinutes = Number(timerMinutesInput);
    const isTimerInputValid = timerMinutes >= 1 && timerMinutes <= MAX_TIMER_MINUTES;
    const hasInvalidTimerInput = timerMinutesInput.length > 0 && !isTimerInputValid;
    const timerLabel = remainingSeconds === null ? 'Выключен' : formatRemainingSeconds(remainingSeconds);

    const handleBackPanel = () => {
        if (parentPanel) {
            Keyboard.dismiss();
            setOpenPanel(parentPanel);
        } else {
            handleClosePanel();
        }
    };

    const handleSelectScenario = (kind: ScenarioKind) => {
        setScenarioKind(kind);
        setOpenPanel('scenarioSetup');
    };

    const handleSetCustomTimer = () => {
        if (canPlay && isTimerInputValid) {
            onTimer(timerMinutes * 60);
            handleClosePanel();
        }
    };

    const handleSelectScene = async (nextScene: Scene) => {
        setIsShowingMoreScenes(false);
        if (pendingScene.current?.id === nextScene.id
            || (!session && !snapshot.isSessionScene && nextScene.id === snapshot.sceneId && snapshot.status !== 'error')) {
            return;
        }
        const request = { id: nextScene.id };
        pendingScene.current = request;
        try {
            await onScene(nextScene);
        } finally {
            if (pendingScene.current === request) {
                pendingScene.current = null;
            }
        }
    };

    const renderSession = () => {
        if (!session) {
            return null;
        }
        const time = formatRemainingSeconds(session.remainingSeconds);
        const stageName = session.isEntering ? `Переход к этапу «${session.stageName}»` : session.stageName;
        const isLastStage = session.stageIndex + 1 === session.stageCount;
        return (
            <View style={[styles.panel, styles.sessionPanel]}>
                <View style={styles.sessionStatus}>
                    <Text accessibilityLiveRegion="polite" style={styles.rowTitle}>{stageName}</Text>
                    <Text accessibilityLabel={`Осталось ${time}`} style={styles.accentText}>{time}</Text>
                </View>
                <View style={styles.sessionActions}>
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
        <View style={[styles.panel, styles.timerPanel]}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Таймер сна, ${timerLabel}`}
                accessibilityState={{ expanded: openPanel === 'timer' }}
                onPress={() => {
                    setTimerMinutesInput('');
                    sheetOffset.setValue(0);
                    setOpenPanel('timer');
                }}
                style={[styles.row, styles.timerRow]}
            >
                <Text style={styles.rowTitle}>Таймер сна</Text>
                <Text style={[styles.secondary, remainingSeconds !== null && styles.accentText]}>
                    {timerLabel} ›
                </Text>
            </Pressable>
            {canExtendTimer && (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Продлить таймер на 10 минут"
                    onPress={() => onExtendTimer(TIMER_EXTENSION_SECONDS)}
                    style={({ pressed }) => [styles.inlineAction, pressed && styles.pressed]}
                >
                    <Text style={styles.accentText}>+10 мин</Text>
                </Pressable>
            )}
        </View>
    );

    const renderPlayButton = () => (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? 'Приостановить' : 'Воспроизвести'}
            accessibilityValue={isToneScene ? { text: STATUS_LABELS[snapshot.status] } : undefined}
            accessibilityState={{ disabled: !canPlay }}
            disabled={!canPlay}
            onPress={() => onPlaying(!isPlaying)}
            style={({ pressed }) => [
                styles.play,
                (pressed || !canPlay) && styles.pressed,
            ]}
        >
            {isPlaying ? (
                <View style={styles.pauseIcon}>
                    <View style={styles.pauseBar} />
                    <View style={styles.pauseBar} />
                </View>
            ) : (
                <View style={styles.playIcon} />
            )}
        </Pressable>
    );

    const artwork = (
        <SceneVisual
            sceneId={snapshot.sceneId}
            isPlaying={isPlaying}
            rms={snapshot.rms}
            bells={snapshot.bells}
            space={snapshot.knobs.space ?? 0.5}
            frequencyHz={frequencyHz}
            trainSpeed={snapshot.knobs.speed ?? 0.48}
            localMinute={localMinute}
            isForeground={isForeground}
            isStatic={isArtworkStatic}
            inputRef={visualInput}
        />
    );

    const renderMoreScenes = () => (
        <View style={styles.morePage}>
            <Text accessibilityRole="header" style={styles.moreTitle}>Ещё</Text>
            <ScrollView bounces={false} style={styles.moreScroll}>
                <View style={styles.panel}>
                    {moreScenes.map((item, index) => {
                        const isSelected = item.id === snapshot.sceneId;
                        return (
                            <Pressable
                                key={item.id}
                                accessibilityRole="button"
                                accessibilityLabel={item.name}
                                accessibilityState={{ selected: isSelected }}
                                onPress={() => void handleSelectScene(item)}
                                style={({ pressed }) => [
                                    styles.row,
                                    index > 0 && styles.moreDivider,
                                    pressed && styles.pressed,
                                ]}
                            >
                                <Image
                                    accessible={false}
                                    source={getSceneTabIcon(item.id)}
                                    style={[styles.moreIcon, isSelected && styles.moreSelectedIcon]}
                                />
                                <Text style={[styles.rowTitle, styles.moreRowTitle, isSelected && styles.accentText]}>
                                    {item.name}
                                </Text>
                                {isSelected && <Text style={[styles.secondary, styles.accentText]}>✓</Text>}
                            </Pressable>
                        );
                    })}
                </View>
            </ScrollView>
        </View>
    );

    const renderPlayerContent = () => (
        <>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="Настройки"
                accessibilityState={{ expanded: openPanel === 'settings' || parentPanel !== undefined }}
                onPress={() => {
                    sheetOffset.setValue(0);
                    setOpenPanel('settings');
                }}
                style={({ pressed }) => [styles.settingsButton, pressed && styles.pressed]}
            >
                <Text style={styles.gear}>{'⚙︎'}</Text>
            </Pressable>
            <View
                style={[styles.visualSpace, hasToneArtwork && styles.toneVisualSpace]}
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
            <View style={styles.sceneHeading}>
                <Text accessibilityRole="header" style={styles.sceneTitle}>
                    {session?.name ?? sceneName}
                </Text>
                {!isToneScene && (
                    <Text accessibilityLiveRegion="polite" style={[styles.secondary, styles.sceneStatus]}>
                        {[session && session.name !== sceneName ? sceneName : scene?.purpose, STATUS_LABELS[snapshot.status]]
                            .filter(Boolean).join(' · ')}
                    </Text>
                )}
            </View>
            {error && (
                <Text accessibilityRole="alert" style={styles.error}>
                    {error}
                </Text>
            )}
            {!isToneScene && (
                <View style={styles.transport}>
                    {renderTimer()}
                    {renderPlayButton()}
                </View>
            )}
            {renderSession()}
            {activeKnob && (
                <View style={[styles.soundPanel, hasStandaloneFrequency && styles.standalonePresetPanel]}>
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
            {isToneScene && (
                <View style={styles.transport}>
                    {renderTimer()}
                    {renderPlayButton()}
                </View>
            )}
        </>
    );

    return (
        <View style={[styles.screen, isToneScene && !isShowingMoreScenes && styles.toneScreen]}>
            {!isShowingMoreScenes && !isArtworkInVisualSpace && artwork}
            <Overlay pointerEvents={contentPointerEvents} style={styles.screen}>
                <View pointerEvents={contentPointerEvents} style={styles.content}>
                    {isShowingMoreScenes ? renderMoreScenes() : renderPlayerContent()}
                    <SceneTabs
                        scenes={directScenes}
                        selectedId={isShowingMoreScenes ? null : snapshot.sceneId}
                        hasMoreScenes={hasMoreScenes}
                        isMoreSelected={isMoreSelected}
                        onSelect={item => void handleSelectScene(item)}
                        onMorePress={() => setIsShowingMoreScenes(isShowing => !isShowing)}
                    />
                </View>
            </Overlay>
            <Modal
                transparent
                visible={openPanel !== null}
                onShow={() => {
                    Animated.timing(sheetProgress, {
                        toValue: 1,
                        duration: 280,
                        easing: Easing.out(Easing.cubic),
                        useNativeDriver: true,
                    }).start();
                }}
                onRequestClose={handleBackPanel}
            >
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    enabled={openPanel === 'timer' || openPanel === 'scenarioSetup'}
                    style={styles.modalLayout}
                >
                    <Animated.View pointerEvents="none" style={[styles.backdrop, { opacity: sheetProgress }]} />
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
                                <View style={styles.sheetHeader}>
                                    {parentPanel && (
                                        <Pressable
                                            accessibilityRole="button"
                                            accessibilityLabel="Назад"
                                            onPress={handleBackPanel}
                                            style={styles.sheetAction}
                                        >
                                            <View style={styles.backIcon} />
                                        </Pressable>
                                    )}
                                    <Text accessibilityRole="header" style={styles.sheetTitle}>
                                        {openPanel === 'scenarioSetup' ? SCENARIO_TITLES[scenarioKind] : panelTitle}
                                    </Text>
                                </View>
                            </View>
                            <PanelContent
                                style={isSceneOrderPanel ? styles.sceneOrderPanel : undefined}
                                {...(isScrollablePanel && !isSceneOrderPanel && {
                                    keyboardShouldPersistTaps: 'handled',
                                    automaticallyAdjustKeyboardInsets: openPanel === 'tools',
                                    bounces: false,
                                })}
                            >
                                {openPanel === 'settings' && (
                                    <>
                                        <Pressable
                                            accessibilityRole="button"
                                            onPress={() => setOpenPanel('scenarios')}
                                            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                                        >
                                            <Text style={styles.rowTitle}>Сценарии</Text>
                                            <View style={[styles.backIcon, styles.forwardIcon]} />
                                        </Pressable>
                                        <Pressable
                                            accessibilityRole="button"
                                            accessibilityLabel="Порядок сцен"
                                            onPress={() => setOpenPanel('sceneOrder')}
                                            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                                        >
                                            <Text style={styles.rowTitle}>Порядок сцен</Text>
                                            <View style={[styles.backIcon, styles.forwardIcon]} />
                                        </Pressable>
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
                                {openPanel === 'sceneOrder' && (
                                    <SceneOrder scenes={scenes} isDefault={isSceneOrderDefault} onReorder={onSceneOrder} />
                                )}
                                {openPanel === 'scenarios' && renderScenarios()}
                                {openPanel === 'scenarioSetup' && (
                                    <ScenarioSetup
                                        kind={scenarioKind}
                                        canStart={canPlay}
                                        error={error}
                                        onStart={onStartScenario}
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
                                        <Text style={styles.secondary}>Инструменты разработки ›</Text>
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
