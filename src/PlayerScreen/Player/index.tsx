import React, { useRef } from 'react';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import type { SceneVisualInput } from '../../components/SceneVisual';
import type { Scene } from '../../player/catalog';
import type { PlayerSnapshot, SessionStageId } from '../../player/Player';
import { useScreenLayout } from '../../useScreenLayout';
import { getPlaybackState } from '../lib/getPlaybackState';
import { getSceneKnobs } from '../lib/getSceneKnobs';
import { isThermalScene, isToneScene } from '../lib/sceneKind';
import { STATUS_LABELS } from '../lib/statusLabels';
import SessionPanel from '../Session/SessionPanel';
import SessionResult from '../Session/SessionResult';
import TimerRow from '../Timer/TimerRow';
import PlayButton from './PlayButton';
import SoundControls from './SoundControls';
import styles from './styles';

const WIDE_ASPECT_RATIO = 1.25;

interface PlayerProps {
    snapshot: PlayerSnapshot;
    scene?: Scene;
    sceneName: string;
    error?: string;
    isMotionAllowed: boolean;
    /** Картинка, которая рисуется не под всем экраном, а над управлением. */
    artwork: React.ReactNode;
    visualInput: React.RefObject<SceneVisualInput | null>;
    selectedKnobId?: string;
    onSelectKnob: (id: string) => void;
    onKnob: (id: string, value: number) => void;
    onResetKnobs: () => void;
    onPlaying: (isPlaying: boolean) => void;
    isTimerOpen: boolean;
    onOpenTimer: () => void;
    onExtendTimer: (seconds: number) => void;
    onExtendStage: (stage: SessionStageId, seconds: number) => void;
    onNextStage: (stage: SessionStageId) => void;
    onEndSession: (id: number) => void;
}

/** Управление текущей сценой: сеанс, таймер, запуск и ручки звука. */
const Player: React.FC<PlayerProps> = ({
    snapshot,
    scene,
    sceneName,
    error,
    isMotionAllowed,
    artwork,
    visualInput,
    selectedKnobId,
    onSelectKnob,
    onKnob,
    onResetKnobs,
    onPlaying,
    isTimerOpen,
    onOpenTimer,
    onExtendTimer,
    onExtendStage,
    onNextStage,
    onEndSession,
}) => {
    const { width, height } = useWindowDimensions();
    const { isWide, isSplit } = useScreenLayout();
    const visualArea = useRef({ width: 0, height: 0 });
    const { session } = snapshot;
    const { canPlay, sessionResult, isStoppedSession } = getPlaybackState(snapshot);
    const { knobs, hasStandaloneFrequency } = getSceneKnobs(snapshot, scene);
    const activeKnob = knobs.find(knob => knob.id === selectedKnobId) ?? knobs[0];
    const isTone = isToneScene(snapshot.sceneId);
    // У сцены с тонами запуск стоит под выбором частоты и виден всегда, у остальных — над ручками.
    const isTransportLast = isTone && !sessionResult;
    const hasPlayButton = isTransportLast || (!session && (!isStoppedSession || !snapshot.isSessionScene));

    const renderError = () => error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>;

    const renderSessionResult = () => sessionResult && <SessionResult result={sessionResult} />;

    const renderPlayButton = () => (
        <PlayButton snapshot={snapshot} isMotionAllowed={isMotionAllowed} onPlaying={onPlaying} />
    );

    const renderTransport = () => (
        <View style={styles.transport}>
            <TimerRow snapshot={snapshot} isExpanded={isTimerOpen} onOpen={onOpenTimer} onExtend={onExtendTimer} />
            {hasPlayButton && renderPlayButton()}
        </View>
    );

    const renderHeading = () => {
        const title = session?.name ?? sceneName;
        const purpose = session && session.name !== sceneName ? sceneName : scene?.purpose;

        return (
            <View style={[styles.heading, isTone && styles.toneHeading]}>
                <Text accessibilityRole="header" style={[styles.title, isTone && styles.toneTitle]}>{title}</Text>
                {!isTone && !isStoppedSession && (
                    <Text accessibilityLiveRegion="polite" style={styles.status}>
                        {[purpose, STATUS_LABELS[snapshot.status]].filter(Boolean).join(' · ')}
                    </Text>
                )}
            </View>
        );
    };

    const renderControls = () => (
        <>
            {!isTone && renderHeading()}
            {renderError()}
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
            {renderSessionResult()}
            {!isTransportLast && renderTransport()}
            {activeKnob && !isStoppedSession && (
                <SoundControls
                    sceneId={snapshot.sceneId ?? ''}
                    knobs={knobs}
                    activeKnob={activeKnob}
                    position={snapshot.knobs[activeKnob.id]}
                    canPlay={canPlay}
                    isStandaloneFrequency={hasStandaloneFrequency}
                    onSelectKnob={onSelectKnob}
                    onKnob={onKnob}
                    onReset={onResetKnobs}
                />
            )}
            {isTransportLast && renderTransport()}
        </>
    );

    if (isThermalScene(snapshot.sceneId)) {
        return (
            <>
                <View pointerEvents="none" style={styles.visualSpace} />
                {renderError()}
                {renderSessionResult()}
                <View pointerEvents="box-none" style={[styles.thermalTransport, isWide && styles.controlsWide]}>
                    <Text accessibilityRole="header" style={styles.thermalTitle}>{sceneName}</Text>
                    {renderPlayButton()}
                </View>
            </>
        );
    }

    if (isTone) {
        const isLandscape = width > height * WIDE_ASPECT_RATIO;
        const landscapeStyle = isLandscape && styles.toneControlsWide;

        return (
            <>
                {renderHeading()}
                <ScrollView
                    bounces={false}
                    style={[styles.toneControls, isWide ? styles.controlsWide : landscapeStyle, isSplit && styles.toneControlsSplit]}
                    contentContainerStyle={styles.toneControlsContent}
                >
                    {renderControls()}
                </ScrollView>
            </>
        );
    }

    return (
        <View pointerEvents="box-none" style={[styles.layout, isSplit && styles.layoutSplit]}>
            <View
                style={styles.visualSpace}
                pointerEvents={snapshot.sceneId === 'sleep' ? 'auto' : 'none'}
                onLayout={({ nativeEvent }) => {
                    visualArea.current = nativeEvent.layout;
                }}
                onTouchStart={event => visualInput.current?.handleTouches(event, visualArea.current)}
                onTouchMove={event => visualInput.current?.handleTouches(event, visualArea.current)}
                onTouchEnd={event => visualInput.current?.handleTouchEnd(event)}
                onTouchCancel={event => visualInput.current?.handleTouchEnd(event)}
            >
                {artwork}
            </View>
            <ScrollView
                bounces={false}
                style={[styles.controls, isWide && styles.controlsWide, isSplit && styles.controlsSplit]}
                contentContainerStyle={[styles.controlsContent, isSplit && styles.controlsContentSplit]}
            >
                {renderControls()}
            </ScrollView>
        </View>
    );
};

export default Player;
