import React, { useState } from 'react';
import { Platform, View, type GestureResponderEvent } from 'react-native';
import type { BellNote } from '../../player/Player';
import GestureField from './GestureField';
import SceneArtwork from './SceneArtwork';
import styles from './styles';

export interface SceneVisualInput {
    handleTouches: (event: GestureResponderEvent, area: { width: number; height: number }) => void;
    handleTouchEnd: (event: GestureResponderEvent) => void;
}

interface SceneVisualProps {
    sceneId: string | null;
    isPlaying: boolean;
    rms: number;
    bells?: readonly BellNote[];
    frequencyHz?: number;
    space: number;
    trainSpeed: number;
    localMinute: number;
    isForeground: boolean;
    isStatic: boolean;
    isMotionAllowed: boolean;
    inputRef: React.Ref<SceneVisualInput>;
}

export interface SceneArtworkProps extends Omit<SceneVisualProps, 'inputRef' | 'isStatic' | 'isForeground'> {
    width: number;
    height: number;
}

export interface SceneImpulse {
    x: number;
    y: number;
    strength: number;
}

const SceneVisual: React.FC<SceneVisualProps> = ({
    sceneId, isPlaying, rms, bells, frequencyHz, space, trainSpeed, localMinute, isForeground, isStatic,
    isMotionAllowed, inputRef,
}) => {
    const [size, setSize] = useState({ width: 0, height: 0 });

    return (
        <View
            pointerEvents={Platform.OS === 'ios' && (sceneId === 'relax' || sceneId === 'thermal-matter') ? 'box-none' : 'none'}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={styles.canvas}
            onLayout={({ nativeEvent }) => {
                const { width, height } = nativeEvent.layout;
                setSize({ width, height });
            }}
        >
            {sceneId !== null && (sceneId !== 'focus' || Platform.OS === 'ios') && size.width > 0 && size.height > 0 && (
                <SceneArtwork
                    {...size}
                    {...{ sceneId, isPlaying, rms, bells, frequencyHz, space, trainSpeed, localMinute }}
                    isMotionAllowed={isForeground && isMotionAllowed && !isStatic}
                />
            )}
            {isForeground && !isStatic && size.width > 0 && size.height > 0 && (
                <GestureField {...size} {...{ inputRef, sceneId, isMotionAllowed }} />
            )}
        </View>
    );
};

export default SceneVisual;
