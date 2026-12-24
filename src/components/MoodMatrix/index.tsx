import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import Animated, { Easing, interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { getMoodBlend, interpolateMoodColor } from '../MoodSphere/moodBlend';
import {
    DEFAULT_MOOD_INDEX,
    getMoodCoordinates,
    getMoodIndex,
    MOOD_COLUMN_COUNT,
    MOOD_MATRIX,
    MOOD_ROW_COUNT,
    MOODS,
} from '../MoodSphere/moods';
import Touchable from '../Touchable';
import styles, { MARKER_SIZE } from './styles';

const DRAG_DURATION = 65;
const SETTLE_DURATION = 210;
const RELEASE_DURATION = 150;
const MARKER_MARGIN = 4;
const MARKER_EASING = Easing.out(Easing.cubic);
const MARKER_FILL = [styles.matrix.backgroundColor, '#504135'];
const MOOD_CENTERS = MOODS.map((_, index) => {
    const { row, column } = getMoodCoordinates(index);
    return { x: (column + 0.5) / MOOD_COLUMN_COUNT, y: (row + 0.5) / MOOD_ROW_COUNT };
});

interface MoodMatrixProps {
    moodIndex?: number;
    isMotionAllowed: boolean;
    onChangeMood: (index: number) => void;
    onAdjustingMood: (isAdjusting: boolean) => void;
}

const MoodMatrix: React.FC<MoodMatrixProps> = ({ moodIndex, isMotionAllowed, onChangeMood, onAdjustingMood }) => {
    const [{ width, height }, setSurfaceSize] = useState({ width: 0, height: 0 });
    const touchMoodIndex = useRef<number>(undefined);
    const markerPosition = useSharedValue(MOOD_CENTERS[moodIndex ?? DEFAULT_MOOD_INDEX]);
    const markerPress = useSharedValue(0);

    const marker = useAnimatedStyle(() => {
        const { x, y } = markerPosition.get();
        const press = markerPress.get();
        const halfSize = MARKER_SIZE / 2;
        const inset = halfSize + MARKER_MARGIN;
        const markerX = Math.max(inset, Math.min(width - inset, x * width));
        const markerY = Math.max(inset, Math.min(height - inset, y * height));
        const moodBlend = getMoodBlend(y * MOOD_ROW_COUNT - 0.5, x * MOOD_COLUMN_COUNT - 0.5);
        return {
            borderColor: interpolateMoodColor(moodBlend, 'glow'),
            backgroundColor: interpolateColor(press, [0, 1], MARKER_FILL),
            opacity: moodIndex === undefined ? 0.6 + press * 0.4 : 1,
            transform: [
                { translateX: markerX - halfSize },
                { translateY: markerY - halfSize },
                { scale: isMotionAllowed ? 1 + press * 0.12 : 1 },
            ],
        };
    });

    const moveMarker = useCallback((position: { x: number; y: number }, duration: number) => {
        markerPosition.set(isMotionAllowed ? withTiming(position, { duration, easing: MARKER_EASING }) : position);
    }, [isMotionAllowed, markerPosition]);

    useEffect(() => {
        if (touchMoodIndex.current === undefined) {
            moveMarker(MOOD_CENTERS[moodIndex ?? DEFAULT_MOOD_INDEX], SETTLE_DURATION);
        }
    }, [moodIndex, moveMarker]);

    useEffect(() => {
        return () => onAdjustingMood(false);
    }, [onAdjustingMood]);

    const handleTouchPosition = ({ nativeEvent }: GestureResponderEvent) => {
        const { locationX, locationY, touches } = nativeEvent;
        if (width <= 0 || height <= 0 || touches.length !== 1) return;

        const x = Math.max(0, Math.min(1, locationX / width));
        const y = Math.max(0, Math.min(1, locationY / height));
        moveMarker({ x, y }, DRAG_DURATION);
        const row = Math.min(MOOD_ROW_COUNT - 1, Math.floor(y * MOOD_ROW_COUNT));
        const column = Math.min(MOOD_COLUMN_COUNT - 1, Math.floor(x * MOOD_COLUMN_COUNT));
        const index = getMoodIndex(row, column);
        const prevIndex = touchMoodIndex.current ?? moodIndex;
        touchMoodIndex.current = index;
        if (index !== prevIndex) onChangeMood(index);
    };

    const handleTouchStart = (event: GestureResponderEvent) => {
        markerPress.set(1);
        onAdjustingMood(true);
        handleTouchPosition(event);
    };

    const handleTouchEnd = () => {
        markerPress.set(isMotionAllowed ? withTiming(0, { duration: RELEASE_DURATION, easing: MARKER_EASING }) : 0);
        const index = touchMoodIndex.current;
        touchMoodIndex.current = undefined;
        if (index !== undefined) moveMarker(MOOD_CENTERS[index], SETTLE_DURATION);
        onAdjustingMood(false);
    };

    return (
        <View style={styles.matrix}>
            {MOOD_MATRIX.map((row, rowIndex) => (
                <View key={row[0].name} style={styles.row}>
                    {row.map((mood, columnIndex) => {
                        const index = getMoodIndex(rowIndex, columnIndex);
                        const isSelected = index === moodIndex;
                        return (
                            <Touchable
                                key={mood.name}
                                accessibilityRole="button"
                                accessibilityLabel={mood.name}
                                accessibilityState={{ selected: isSelected }}
                                onPress={() => onChangeMood(index)}
                                style={styles.cell}
                            >
                                <View style={[styles.dot, { backgroundColor: mood.glow }, isSelected && styles.selectedDot]} />
                            </Touchable>
                        );
                    })}
                </View>
            ))}
            {width > 0 && height > 0 && (
                <Animated.View pointerEvents="none" style={[styles.marker, marker]}>
                    <View style={[styles.markerDot, moodIndex !== undefined && styles.selectedMarkerDot]} />
                </Animated.View>
            )}
            <View
                accessibilityElementsHidden
                importantForAccessibility="no"
                style={styles.touchSurface}
                onLayout={({ nativeEvent: { layout } }) => {
                    setSurfaceSize({ width: layout.width, height: layout.height });
                }}
                onStartShouldSetResponder={() => true}
                onResponderGrant={handleTouchStart}
                onResponderMove={handleTouchPosition}
                onResponderRelease={handleTouchEnd}
                onResponderTerminate={handleTouchEnd}
                onResponderTerminationRequest={() => false}
            />
        </View>
    );
};

export default MoodMatrix;
