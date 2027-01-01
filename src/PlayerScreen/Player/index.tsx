import React, { useLayoutEffect, useRef } from 'react';
import { Text, View, type HostInstance } from 'react-native';
import ScrollArea from '../../components/ScrollArea';
import type { SceneVisualInput } from '../../components/SceneVisual';
import { useLayout } from '../../layout/LayoutProvider';
import { CONTROLS_MAX_WIDTH, getSideControlsWidth } from '../../layout/metrics';
import { getSceneType, type Scene } from '../../player/catalog';
import type { PlayerSnapshot, SessionStageId } from '../../player/Player';
import { MAX_LABEL_SCALE } from '../../theme';
import type { MeasuredArea } from '../Fullscreen/getMaterialArea';
import { getPlaybackState } from '../lib/getPlaybackState';
import { getSceneKnobs } from '../lib/getSceneKnobs';
import { STATUS_LABELS } from '../lib/statusLabels';
import SceneTouchArea from '../SceneTouchArea';
import SessionPanel from '../Session/SessionPanel';
import SessionResult from '../Session/SessionResult';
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
    onArea: (measured: MeasuredArea) => void;
    visualInput: React.RefObject<SceneVisualInput | null>;
    selectedKnobId?: string;
    onSelectKnob: (id: string) => void;
    onKnob: (id: string, value: number) => void;
    onResetKnobs: () => void;
    onPlaying: (isPlaying: boolean) => void;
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
    onExtendStage,
    onNextStage,
    onEndSession,
}) => {
    const layout = useLayout();
    const { kind, width, height, insets, isLandscape, isLargeText } = layout;
    const stage = useRef<HostInstance>(null);
    const measured = useRef<MeasuredArea>({ area: { x: 0, y: 0, width: 0, height: 0 }, width: 0, height: 0 });
    const { session } = snapshot;
    const { canPlay, sessionResult, isStoppedSession } = getPlaybackState(snapshot);
    const { knobs, hasStandaloneFrequency } = getSceneKnobs(snapshot, scene);
    const activeKnob = knobs.find(knob => knob.id === selectedKnobId) ?? knobs[0];
    const { controls } = getSceneType(snapshot.sceneId);
    // Над картинкой во весь экран подложки не нужны: их заменяет затемнение самой картинки.
    const isPlain = controls !== 'full';
    const hasPlayButton = !session && (!isStoppedSession || !snapshot.isSessionScene);
    // Рядом с карточкой сеанса в низком окне прокрутке не осталось бы места, поэтому прокручивается вся колонка.
    const isAllScrollable = isLargeText || (kind === 'compactLandscape' && (session !== null || sessionResult !== null));

    const measureStage = () => {
        if (!stage.current || !screen.current) return;
        stage.current.measureLayout(screen.current, (x, y, stageWidth, stageHeight) => {
            const prev = measured.current;
            const { area } = prev;
            // Вёрстка меняется раньше, чем сюда приходит новый размер окна. Тогда зона та же, а окно уже другое.
            if (area.x === x && area.y === y && area.width === stageWidth && area.height === stageHeight
                && prev.width === width && prev.height === height) return;
            measured.current = { area: { x, y, width: stageWidth, height: stageHeight }, width, height };
            onArea(measured.current);
        });
    };

    useLayoutEffect(measureStage);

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
                {hasPlayButton && (
                    <PlayButton snapshot={snapshot} isMotionAllowed={isMotionAllowed} onPlaying={onPlaying} />
                )}
            </View>
        );
    };

    // Название, пуск и этап сеанса видны всегда, остальное при нехватке места уходит в прокрутку.
    const pinnedBlocks = (
        <>
            {renderHeading()}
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
            <SceneTouchArea
                ref={stage}
                sceneId={snapshot.sceneId}
                visualInput={visualInput}
                getArea={() => measured.current.area}
                style={styles.stage}
                onLayout={measureStage}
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
                <ScrollArea bounces={false} style={styles.scroll} contentContainerStyle={styles.blocks}>
                    {isAllScrollable && pinnedBlocks}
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
