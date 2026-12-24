import React, { useLayoutEffect, useRef } from 'react';
import { Text, View, type HostInstance } from 'react-native';
import ScrollArea from '../../components/ScrollArea';
import type { SceneVisualInput } from '../../components/SceneVisual';
import { useLayout } from '../../layout/LayoutProvider';
import { CONTROLS_MAX_WIDTH, getSideControlsWidth } from '../../layout/metrics';
import type { Area } from '../../layout/types';
import { getSceneType, type Scene } from '../../player/catalog';
import type { PlayerSnapshot, SessionStageId } from '../../player/Player';
import { MAX_LABEL_SCALE } from '../../theme';
import { getPlaybackState } from '../lib/getPlaybackState';
import { getSceneKnobs } from '../lib/getSceneKnobs';
import { STATUS_LABELS } from '../lib/statusLabels';
import SessionPanel from '../Session/SessionPanel';
import SessionResult from '../Session/SessionResult';
import TimerRow from '../Timer/TimerRow';
import PlayButton from './PlayButton';
import SoundControls from './SoundControls';
import styles from './styles';

interface PlayerProps {
    snapshot: PlayerSnapshot;
    scene?: Scene;
    sceneName: string;
    error?: string;
    isMotionAllowed: boolean;
    /** Экран, относительно которого считается свободная зона картинки. */
    screen: React.RefObject<HostInstance | null>;
    onArea: (area: Area) => void;
    visualInput: React.RefObject<SceneVisualInput | null>;
    selectedKnobId?: string;
    onSelectKnob: (id: string) => void;
    onKnob: (id: string, value: number) => void;
    onResetKnobs: () => void;
    onPlaying: (isPlaying: boolean) => void;
    isTimerOpen: boolean;
    /** Выбор таймера, раскрытый прямо в колонке управления. */
    timerPanel?: React.ReactNode;
    onToggleTimer: () => void;
    onExtendTimer: (seconds: number) => void;
    onExtendStage: (stage: SessionStageId, seconds: number) => void;
    onNextStage: (stage: SessionStageId) => void;
    onEndSession: (id: number) => void;
}

/** Картинка сцены и управление. Раскладка расставляет блоки, тип сцены выбирает их набор. */
const Player: React.FC<PlayerProps> = ({
    snapshot,
    scene,
    sceneName,
    error,
    isMotionAllowed,
    screen,
    onArea,
    visualInput,
    selectedKnobId,
    onSelectKnob,
    onKnob,
    onResetKnobs,
    onPlaying,
    isTimerOpen,
    timerPanel,
    onToggleTimer,
    onExtendTimer,
    onExtendStage,
    onNextStage,
    onEndSession,
}) => {
    const layout = useLayout();
    const { kind, width, insets, isLandscape, isLargeText } = layout;
    const stage = useRef<HostInstance>(null);
    const stageArea = useRef<Area>({ x: 0, y: 0, width: 0, height: 0 });
    const { session } = snapshot;
    const { canPlay, sessionResult, isStoppedSession } = getPlaybackState(snapshot);
    const { knobs, hasStandaloneFrequency } = getSceneKnobs(snapshot, scene);
    const activeKnob = knobs.find(knob => knob.id === selectedKnobId) ?? knobs[0];
    const { controls } = getSceneType(snapshot.sceneId);
    // Над картинкой во весь экран подложки не нужны: их заменяет затемнение самой картинки.
    const isPlain = controls !== 'full';
    const hasPlayButton = !session && (!isStoppedSession || !snapshot.isSessionScene);
    // В просторной колонке пуск стоит рядом с таймером, в остальных — рядом с названием.
    const isPlayBesideTimer = kind === 'regularLandscape';
    // Рядом с карточкой сеанса в низком окне прокрутке не осталось бы места, поэтому прокручивается вся колонка.
    const isAllScrollable = isLargeText || (kind === 'compactLandscape' && (session !== null || sessionResult !== null));

    const measureStage = () => {
        if (!stage.current || !screen.current) return;
        stage.current.measureLayout(screen.current, (x, y, stageWidth, stageHeight) => {
            const area = { x, y, width: stageWidth, height: stageHeight };
            const prev = stageArea.current;
            if (prev.x === x && prev.y === y && prev.width === stageWidth && prev.height === stageHeight) return;
            stageArea.current = area;
            onArea(area);
        });
    };

    useLayoutEffect(measureStage);

    const renderPlayButton = () => hasPlayButton && (
        <PlayButton snapshot={snapshot} isMotionAllowed={isMotionAllowed} onPlaying={onPlaying} />
    );

    const renderHeading = () => {
        const title = session?.name ?? sceneName;
        const purpose = session && session.name !== sceneName ? sceneName : scene?.purpose;

        return (
            <View style={styles.heading}>
                <View style={styles.titles}>
                    <Text
                        accessibilityRole="header"
                        maxFontSizeMultiplier={MAX_LABEL_SCALE}
                        style={[styles.title, (kind === 'compactLandscape' || isPlain) && styles.smallTitle]}
                    >
                        {title}
                    </Text>
                    {!isPlain && !isStoppedSession && (
                        <Text accessibilityLiveRegion="polite" style={styles.status}>
                            {[purpose, STATUS_LABELS[snapshot.status]].filter(Boolean).join(' · ')}
                        </Text>
                    )}
                </View>
                {!isPlayBesideTimer && renderPlayButton()}
            </View>
        );
    };

    const renderTimer = () => (
        <View style={styles.transport}>
            <TimerRow
                snapshot={snapshot}
                isPlain={isPlain}
                isExpanded={isTimerOpen}
                onOpen={onToggleTimer}
                onExtend={onExtendTimer}
            />
            {isPlayBesideTimer && renderPlayButton()}
        </View>
    );

    // Название, пуск и этап сеанса видны всегда, остальное при нехватке места уходит в прокрутку.
    const pinnedBlocks = (
        <>
            {renderHeading()}
            {isPlayBesideTimer && renderTimer()}
            {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            {session && (
                <SessionPanel
                    session={session}
                    isPlaying={snapshot.status === 'playing'}
                    canPlay={canPlay}
                    onPlaying={onPlaying}
                    onExtendStage={onExtendStage}
                    onNextStage={onNextStage}
                    onEndSession={onEndSession}
                />
            )}
            {sessionResult && <SessionResult result={sessionResult} />}
        </>
    );

    return (
        <View pointerEvents="box-none" style={[styles.layout, isLandscape && styles.landscapeLayout]} onLayout={measureStage}>
            <View
                ref={stage}
                collapsable={false}
                style={styles.stage}
                pointerEvents={snapshot.sceneId === 'sleep' ? 'auto' : 'none'}
                onLayout={measureStage}
                onTouchStart={event => visualInput.current?.handleTouches(event, stageArea.current)}
                onTouchMove={event => visualInput.current?.handleTouches(event, stageArea.current)}
                onTouchEnd={event => visualInput.current?.handleTouchEnd(event)}
                onTouchCancel={event => visualInput.current?.handleTouchEnd(event)}
            />
            <View
                pointerEvents="box-none"
                style={[
                    styles.controls,
                    isLandscape
                        ? [styles.sideControls, { width: getSideControlsWidth(kind, width - insets.left - insets.right, isLargeText) }]
                        : { maxWidth: CONTROLS_MAX_WIDTH },
                ]}
            >
                {!isAllScrollable && <View style={styles.blocks}>{pinnedBlocks}</View>}
                {/* Таймер с полем ввода раскрывается прямо здесь, поэтому прокрутка сама уступает место клавиатуре. */}
                <ScrollArea
                    bounces={false}
                    automaticallyAdjustKeyboardInsets
                    keyboardShouldPersistTaps="handled"
                    style={styles.scroll}
                    contentContainerStyle={styles.blocks}
                >
                    {isAllScrollable && pinnedBlocks}
                    {!isPlayBesideTimer && renderTimer()}
                    {timerPanel && <View style={styles.timerPanel}>{timerPanel}</View>}
                    {activeKnob && controls !== 'transport' && !isStoppedSession && (
                        <SoundControls
                            sceneId={snapshot.sceneId ?? ''}
                            knobs={knobs}
                            activeKnob={activeKnob}
                            position={snapshot.knobs[activeKnob.id]}
                            canPlay={canPlay}
                            isStandaloneFrequency={hasStandaloneFrequency}
                            isSideBySide={kind === 'compactLandscape' && !isLargeText}
                            onSelectKnob={onSelectKnob}
                            onKnob={onKnob}
                            onReset={onResetKnobs}
                        />
                    )}
                </ScrollArea>
            </View>
        </View>
    );
};

export default Player;
