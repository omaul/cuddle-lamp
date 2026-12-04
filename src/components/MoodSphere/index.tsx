import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { PanResponder, Pressable, View } from 'react-native';
import Animated, {
    interpolateColor,
    useAnimatedStyle,
    useDerivedValue,
    useFrameCallback,
    useSharedValue,
} from 'react-native-reanimated';
import {
    DEFAULT_MOOD_INDEX,
    MOOD_COLUMN_COUNT,
    MOOD_MATRIX,
    MOOD_ROW_COUNT,
    MOODS,
    getMoodCoordinates,
    getMoodIndex,
    type LampOutline,
} from './moods';
import MoodLampSurface from './MoodLampSurface';
import styles, { SPHERE_SIZE } from './styles';

const POINTS_PER_CELL = 140;
const DRAG_THRESHOLD = 6;
const REST_PITCH = 0.12;
const DRAG_RESPONSE_SECONDS = 0.044;
const SETTLE_RESPONSE_SECONDS = 0.115;
const POSITION_EPSILON = 0.001;
const LAST_ROW = MOOD_ROW_COUNT - 1;
const LAST_COLUMN = MOOD_COLUMN_COUNT - 1;
const DEFAULT_COORDINATES = getMoodCoordinates(DEFAULT_MOOD_INDEX);
const COLOR_RANGE = [0, 1];
type LightParameter = keyof typeof MOODS[number]['light'];

interface MoodSphereProps {
    moodIndex?: number;
    size?: number;
    isMotionAllowed: boolean;
    onChangeMood: (index: number) => void;
    onRotationStart: (index: number) => void;
    onRotationEnd: () => void;
}

const MoodSphere: React.FC<MoodSphereProps> = ({
    moodIndex, size = SPHERE_SIZE, isMotionAllowed, onChangeMood, onRotationStart, onRotationEnd,
}) => {
    const initialIndex = moodIndex ?? DEFAULT_MOOD_INDEX;
    const initialPosition = getMoodCoordinates(initialIndex);
    const targetPosition = useSharedValue(initialPosition);
    const drawnPosition = useSharedValue(initialPosition);
    const isDragging = useSharedValue(false);
    const ambientTime = useSharedValue(0);
    const activeIndex = useRef(initialIndex);
    const dragStart = useRef({ origin: initialPosition, cell: initialPosition });
    const handleFrame = useCallback(({ timeSincePreviousFrame }: { timeSincePreviousFrame: number | null }) => {
        'worklet';
        const target = targetPosition.get();
        if (timeSincePreviousFrame === null) {
            drawnPosition.set(target);
            return;
        }

        const elapsed = Math.min(timeSincePreviousFrame / 1000, 0.05);
        ambientTime.set(ambientTime.get() + elapsed);
        const drawn = drawnPosition.get();
        const rowDelta = target.row - drawn.row;
        const columnDelta = target.column - drawn.column;
        const distance = Math.max(Math.abs(rowDelta), Math.abs(columnDelta));
        if (distance === 0) return;
        if (distance < POSITION_EPSILON) {
            drawnPosition.set(target);
            return;
        }

        const response = isDragging.get() ? DRAG_RESPONSE_SECONDS : SETTLE_RESPONSE_SECONDS;
        const mix = -Math.expm1(-elapsed / response);
        drawnPosition.set({ row: drawn.row + rowDelta * mix, column: drawn.column + columnDelta * mix });
    }, [ambientTime, drawnPosition, isDragging, targetPosition]);
    const ambientFrames = useFrameCallback(handleFrame, false);
    const visualProfile = useDerivedValue(() => {
        const { row, column } = isMotionAllowed ? drawnPosition.get() : targetPosition.get();
        const top = Math.floor(row);
        const left = Math.floor(column);
        const bottom = Math.min(top + 1, LAST_ROW);
        const right = Math.min(left + 1, LAST_COLUMN);
        const rowFraction = row - top;
        const columnFraction = column - left;
        const rowMix = rowFraction ** 2 * (3 - 2 * rowFraction);
        const columnMix = columnFraction ** 2 * (3 - 2 * columnFraction);
        const surroundingMoods = [
            MOOD_MATRIX[top][left], MOOD_MATRIX[top][right],
            MOOD_MATRIX[bottom][left], MOOD_MATRIX[bottom][right],
        ];
        const weights = [
            (1 - rowMix) * (1 - columnMix), (1 - rowMix) * columnMix,
            rowMix * (1 - columnMix), rowMix * columnMix,
        ];
        const blendLight = (key: LightParameter) => {
            return surroundingMoods.reduce((value, mood, index) => value + mood.light[key] * weights[index], 0);
        };
        const blendOutline = (key: keyof LampOutline) => {
            return surroundingMoods.reduce((value, mood, index) => value + mood.shape[key] * weights[index], 0);
        };
        const topColor = interpolateColor(columnMix, COLOR_RANGE, [surroundingMoods[0].color, surroundingMoods[1].color]);
        const bottomColor = interpolateColor(columnMix, COLOR_RANGE, [surroundingMoods[2].color, surroundingMoods[3].color]);
        const heading = (column - DEFAULT_COORDINATES.column) * 0.88;
        const tilt = REST_PITCH + (row - DEFAULT_COORDINATES.row) * 0.52;
        return {
            color: interpolateColor(rowMix, COLOR_RANGE, [topColor, bottomColor]),
            heading,
            tilt,
            spread: blendLight('spread'),
            intensity: blendLight('intensity'),
            pulse: blendLight('pulse'),
            drift: blendLight('drift'),
            shimmer: blendLight('shimmer'),
            direction: blendLight('direction'),
            speeds: surroundingMoods.map(mood => mood.light.speed),
            weights,
            outline: {
                widthRatio: blendOutline('widthRatio'),
                heightRatio: blendOutline('heightRatio'),
                squareness: blendOutline('squareness'),
                lobes: blendOutline('lobes'),
                spikes: blendOutline('spikes'),
                asymmetry: blendOutline('asymmetry'),
                angle: blendOutline('angle') + heading * 0.23 + tilt * 0.08,
            },
        };
    });
    const light = useDerivedValue(() => {
        const { heading, tilt, drift, direction, intensity, pulse, speeds, weights } = visualProfile.get();
        const time = ambientTime.get() * 2 * Math.PI;
        const wave = speeds.reduce((value, speed, index) => value + Math.sin(time * speed) * weights[index], 0);
        const orbitX = speeds.reduce((value, speed, index) => value + Math.sin(time * speed * 0.74 + 0.65) * weights[index], 0);
        const orbitY = speeds.reduce((value, speed, index) => value + Math.cos(time * speed * 0.59 + 0.8) * weights[index], 0);
        const ripple = Math.sin(time * 0.37 + 0.46 * Math.sin(time * 0.18));
        const travel = 8 + drift * 1.12;
        return {
            x: Math.sin(heading) * 16 + travel * orbitX + direction * 0.65,
            y: Math.sin(tilt) * 19 + travel * orbitY * 0.75,
            opacity: intensity + pulse * wave,
            wave,
            ripple,
            depth: Math.cos(heading) * Math.cos(tilt),
        };
    });
    const outline = useDerivedValue(() => {
        return visualProfile.get().outline;
    });
    const pigment = useAnimatedStyle(() => {
        return { backgroundColor: visualProfile.get().color };
    });
    const glow = useAnimatedStyle(() => {
        const { spread } = visualProfile.get();
        const { x, y, depth, opacity, wave } = light.get();
        return {
            opacity,
            transform: [{ translateX: x }, { translateY: y }, { scale: spread * (0.99 + depth * 0.07 + wave * 0.04) }],
        };
    });
    const deepGlow = useAnimatedStyle(() => {
        const { x, y, depth, opacity, ripple } = light.get();
        return {
            opacity: 0.22 + opacity * 0.43 + ripple * 0.05,
            transform: [
                { translateX: -x * 0.55 + ripple * 10 },
                { translateY: -y * 0.42 + depth * 5 },
                { scale: 1.02 + 0.09 * ripple },
            ],
        };
    });
    const echo = useAnimatedStyle(() => {
        const { shimmer, spread } = visualProfile.get();
        const { x, y, opacity, ripple } = light.get();
        return {
            opacity: (0.07 + shimmer * 0.52 + opacity * 0.12) * (0.72 + ripple * 0.28),
            transform: [{ translateX: -x * 0.52 + ripple * 12 }, { translateY: -y * 0.58 }, { scale: spread + ripple * 0.12 }],
        };
    });

    useEffect(() => {
        ambientFrames.setActive(isMotionAllowed);
        return () => { ambientFrames.setActive(false); };
    }, [ambientFrames, isMotionAllowed]);

    const gestures = useMemo(() => {
        const select = (index: number) => {
            if (activeIndex.current !== index) {
                activeIndex.current = index;
                onChangeMood(index);
            }
        };
        const settle = (index: number) => {
            select(index);
            isDragging.set(false);
            targetPosition.set(getMoodCoordinates(index));
        };
        const finishRotation = () => {
            settle(activeIndex.current);
            onRotationEnd();
        };
        const responder = PanResponder.create({
            onMoveShouldSetPanResponder: (_, { dx, dy, numberActiveTouches }) => {
                return numberActiveTouches === 1 && Math.max(Math.abs(dx), Math.abs(dy)) >= DRAG_THRESHOLD;
            },
            onPanResponderGrant: () => {
                const origin = isMotionAllowed ? drawnPosition.get() : targetPosition.get();
                const cell = { row: Math.round(origin.row), column: Math.round(origin.column) };
                dragStart.current = { origin, cell };
                isDragging.set(true);
                targetPosition.set(origin);
                activeIndex.current = getMoodIndex(cell.row, cell.column);
                onRotationStart(activeIndex.current);
            },
            onPanResponderMove: (_, { dx, dy }) => {
                const { origin, cell } = dragStart.current;
                const row = Math.max(Math.max(0, cell.row - 1), Math.min(LAST_ROW, cell.row + 1, origin.row + dy / POINTS_PER_CELL));
                const column = Math.max(Math.max(0, cell.column - 1), Math.min(LAST_COLUMN, cell.column + 1, origin.column + dx / POINTS_PER_CELL));
                targetPosition.set({ row, column });
                select(getMoodIndex(Math.round(row), Math.round(column)));
            },
            onPanResponderRelease: finishRotation,
            onPanResponderTerminationRequest: () => false,
            onPanResponderTerminate: finishRotation,
        });
        const choose = (index: number) => {
            onRotationStart(activeIndex.current);
            settle(index);
            onRotationEnd();
        };
        const step = (direction: number) => {
            const index = activeIndex.current + direction;
            if (index >= 0 && index < MOODS.length) choose(index);
        };
        return { responder, choose, step };
    }, [drawnPosition, isDragging, isMotionAllowed, onChangeMood, onRotationEnd, onRotationStart, targetPosition]);

    return (
        <View {...gestures.responder.panHandlers} style={styles.touchArea}>
            <View
                accessible
                accessibilityRole="adjustable"
                accessibilityLabel="Шар настроения"
                accessibilityValue={moodIndex === undefined ? undefined : { text: MOODS[moodIndex].name }}
                accessibilityActions={[{ name: 'decrement' }, { name: 'increment' }]}
                onAccessibilityAction={({ nativeEvent }) => {
                    if (nativeEvent.actionName === 'increment') gestures.step(1);
                    if (nativeEvent.actionName === 'decrement') gestures.step(-1);
                }}
                style={styles.sphereArea}
            >
                <View pointerEvents="none" style={[styles.shadow, { width: size * 0.91 }]} />
                <MoodLampSurface {...{ size, outline }}>
                    <Animated.View style={[styles.glass, pigment]}>
                        <Animated.View style={[styles.deepGlow, deepGlow]} />
                        <Animated.View style={[styles.glow, glow]} />
                        <Animated.View style={[styles.echo, echo]} />
                        <View style={styles.lighting} />
                        <View style={styles.surfaceReflection} />
                    </Animated.View>
                </MoodLampSurface>
            </View>
            <View style={styles.moodMatrix}>
                {MOOD_MATRIX.map((row, rowIndex) => (
                    <View key={row[0].name} style={styles.moodRow}>
                        {row.map((mood, columnIndex) => {
                            const index = getMoodIndex(rowIndex, columnIndex);
                            const isSelected = index === (moodIndex ?? DEFAULT_MOOD_INDEX);
                            return (
                                <Pressable
                                    key={mood.name}
                                    accessibilityRole="button"
                                    accessibilityLabel={mood.name}
                                    accessibilityState={{ selected: moodIndex !== undefined && isSelected }}
                                    onPress={() => gestures.choose(index)}
                                    style={styles.moodStop}
                                >
                                    <View style={[styles.moodDot, { backgroundColor: mood.color.slice(0, 7) }, isSelected && styles.selectedMoodDot]} />
                                </Pressable>
                            );
                        })}
                    </View>
                ))}
            </View>
        </View>
    );
};

export default React.memo(MoodSphere);
