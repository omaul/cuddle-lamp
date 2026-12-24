import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { PanResponder, View, type HostInstance } from 'react-native';
import Animated, {
    useAnimatedStyle,
    useDerivedValue,
    useFrameCallback,
    useSharedValue,
    withTiming,
} from 'react-native-reanimated';
import { t } from '../../i18n';
import { focusStore, type ArrowKey } from '../../input/focusStore';
import { useFocusTarget } from '../../input/useFocusTarget';
import {
    DEFAULT_MOOD_INDEX,
    MOOD_COLUMN_COUNT,
    MOOD_ROW_COUNT,
    MOODS,
    getMoodCoordinates,
    getMoodIndex,
} from './moods';
import { getMoodBlend, interpolateMoodColor } from './moodBlend';
import MoodGlass from './MoodGlass';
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
type LightParameter = keyof typeof MOODS[number]['light'];

function getLightMotion(motion: typeof MOODS[number]['motion'], phase: number) {
    'worklet';
    const beat = Math.sin(phase);
    switch (motion) {
        case 'tremble': {
            const tremor = Math.sin(phase * 2.3 + Math.sin(phase * 0.63));
            return { x: tremor, y: 0.3 * beat, wave: 0.55 * beat + 0.45 * tremor };
        }
        case 'align':
            return { x: 0.36 * beat, y: 0, wave: beat * 0.35 };
        case 'surge': {
            const surge = ((1 + beat) / 2) ** 3;
            return { x: Math.cos(phase) * 0.45, y: 0.5 - 1.5 * surge, wave: surge * 2 - 1 };
        }
        case 'wander':
            return { x: Math.sin(phase * 0.73), y: Math.sin(phase * 0.49 + beat), wave: Math.sin(phase * 0.57) };
        case 'breathe':
            return { x: 0, y: -0.3 * beat, wave: beat };
        case 'float':
            return { x: 0.6 * Math.cos(phase * 0.6), y: -beat, wave: beat };
        case 'sink':
            return { x: beat * 0.15, y: 0.5 - 0.55 * Math.cos(phase), wave: -0.5 * beat };
        case 'sway':
            return { x: beat, y: -0.2 * Math.cos(phase * 2), wave: Math.cos(phase) };
        case 'flicker':
            return { x: 0.3 * Math.sin(phase * 1.7), y: -0.4 * beat, wave: 0.6 * beat + 0.4 * Math.sin(phase * 3.2) };
    }
}

interface MoodSphereProps {
    moodIndex?: number;
    size?: number;
    isMotionAllowed: boolean;
    onChangeMood: (index: number) => void;
    onAdjustingMood: (isAdjusting: boolean) => void;
    onRotationStart: (index: number) => void;
    onRotationEnd: () => void;
}

const MoodSphere: React.FC<MoodSphereProps> = ({
    moodIndex, size = SPHERE_SIZE, isMotionAllowed, onChangeMood, onAdjustingMood, onRotationStart, onRotationEnd,
}) => {
    const initialIndex = moodIndex ?? DEFAULT_MOOD_INDEX;
    const initialPosition = getMoodCoordinates(initialIndex);
    const targetPosition = useSharedValue(initialPosition);
    const drawnPosition = useSharedValue(initialPosition);
    const isDragging = useSharedValue(false);
    const touchOffset = useSharedValue({ x: 0, y: 0 });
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
        const moodBlend = getMoodBlend(row, column);
        const { surroundingMoods, rowMix, columnMix } = moodBlend;
        const weights = [
            (1 - rowMix) * (1 - columnMix), (1 - rowMix) * columnMix,
            rowMix * (1 - columnMix), rowMix * columnMix,
        ];
        const blendLight = (key: LightParameter) => {
            return surroundingMoods.reduce((value, mood, index) => value + mood.light[key] * weights[index], 0);
        };
        const heading = (column - DEFAULT_COORDINATES.column) * 0.88;
        const tilt = REST_PITCH + (row - DEFAULT_COORDINATES.row) * 0.52;
        return {
            color: interpolateMoodColor(moodBlend, 'color'),
            glowColor: interpolateMoodColor(moodBlend, 'glow'),
            foldAngle: surroundingMoods.reduce((sum, mood, index) => sum + mood.fold.angle * weights[index], 0),
            elevation: surroundingMoods.reduce((sum, mood, index) => sum + mood.fold.elevation * weights[index], 0),
            heading,
            tilt,
            spread: blendLight('spread'),
            intensity: blendLight('intensity'),
            pulse: blendLight('pulse'),
            drift: blendLight('drift'),
            shimmer: blendLight('shimmer'),
            direction: blendLight('direction'),
            speeds: surroundingMoods.map(mood => mood.light.speed),
            motions: surroundingMoods.map(mood => mood.motion),
            weights,
        };
    });
    const light = useDerivedValue(() => {
        const { heading, tilt, drift, direction, intensity, pulse, speeds, motions, weights } = visualProfile.get();
        const time = ambientTime.get() * 2 * Math.PI;
        let orbitX = 0;
        let orbitY = 0;
        let wave = 0;
        for (let index = 0; index < weights.length; index++) {
            const weight = weights[index];
            if (weight === 0) continue;
            const motion = getLightMotion(motions[index], time * speeds[index]);
            orbitX += motion.x * weight;
            orbitY += motion.y * weight;
            wave += motion.wave * weight;
        }
        const touch = isMotionAllowed ? touchOffset.get() : { x: 0, y: 0 };
        const travel = 6 + drift * 1.4;
        return {
            x: Math.sin(heading) * 16 + travel * orbitX + direction * 0.65 + touch.x * 23,
            y: Math.sin(tilt) * 19 + travel * orbitY + touch.y * 19,
            elapsed: ambientTime.get(),
            opacity: intensity + pulse * wave,
            wave,
            ripple: 0.6 * orbitX - 0.4 * orbitY,
        };
    });
    const halo = useAnimatedStyle(() => {
        const { glowColor } = visualProfile.get();
        const { opacity, wave } = light.get();
        return { tintColor: glowColor, opacity: opacity * 0.50, transform: [{ scale: 1.88 + wave * 0.04 }] };
    });

    useEffect(() => {
        ambientFrames.setActive(isMotionAllowed);
        if (!isMotionAllowed) touchOffset.set({ x: 0, y: 0 });
        return () => { ambientFrames.setActive(false); };
    }, [ambientFrames, isMotionAllowed, touchOffset]);

    useEffect(() => {
        return () => onAdjustingMood(false);
    }, [onAdjustingMood]);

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
            if (isMotionAllowed) touchOffset.set(withTiming({ x: 0, y: 0 }, { duration: 360 }));
            targetPosition.set(getMoodCoordinates(index));
        };
        const finishRotation = () => {
            onAdjustingMood(false);
            if (isDragging.get()) {
                settle(activeIndex.current);
                onRotationEnd();
            }
        };
        const responder = PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onPanResponderGrant: () => {
                focusStore.clear();
                onAdjustingMood(true);
                const origin = isMotionAllowed ? drawnPosition.get() : targetPosition.get();
                const cell = { row: Math.round(origin.row), column: Math.round(origin.column) };
                dragStart.current = { origin, cell };
            },
            onPanResponderMove: (_, { dx, dy, numberActiveTouches }) => {
                if (numberActiveTouches !== 1) return;
                const { origin, cell } = dragStart.current;
                if (!isDragging.get()) {
                    if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
                    isDragging.set(true);
                    activeIndex.current = getMoodIndex(cell.row, cell.column);
                    onRotationStart(activeIndex.current);
                }
                if (isMotionAllowed) {
                    touchOffset.set({ x: Math.tanh(dx / POINTS_PER_CELL), y: Math.tanh(dy / POINTS_PER_CELL) });
                }
                const row = Math.max(Math.max(0, cell.row - 1), Math.min(LAST_ROW, cell.row + 1, origin.row + dy / POINTS_PER_CELL));
                const column = Math.max(Math.max(0, cell.column - 1), Math.min(LAST_COLUMN, cell.column + 1, origin.column + dx / POINTS_PER_CELL));
                targetPosition.set({ row, column });
                select(getMoodIndex(Math.round(row), Math.round(column)));
            },
            onPanResponderRelease: finishRotation,
            onPanResponderTerminationRequest: () => false,
            onPanResponderTerminate: finishRotation,
        });
        const rotateTo = (index: number) => {
            onRotationStart(activeIndex.current);
            settle(index);
            onRotationEnd();
        };
        const step = (direction: number) => {
            const index = activeIndex.current + direction;
            if (index >= 0 && index < MOODS.length) rotateTo(index);
        };
        const turn = (key: ArrowKey) => {
            const { row, column } = getMoodCoordinates(activeIndex.current);
            const rowStep = Number(key === 'ArrowDown') - Number(key === 'ArrowUp');
            const columnStep = Number(key === 'ArrowRight') - Number(key === 'ArrowLeft');
            const nextRow = Math.max(0, Math.min(LAST_ROW, row + rowStep));
            const nextColumn = Math.max(0, Math.min(LAST_COLUMN, column + columnStep));
            rotateTo(getMoodIndex(nextRow, nextColumn));
        };
        return { responder, step, turn };
    }, [drawnPosition, isDragging, isMotionAllowed, onAdjustingMood, onChangeMood, onRotationEnd, onRotationStart, targetPosition, touchOffset]);

    const sphere = useRef<HostInstance>(null);
    const { isFocused } = useFocusTarget(sphere, { onArrow: gestures.turn });

    return (
        <View
            {...gestures.responder.panHandlers}
            ref={sphere}
            pointerEvents="box-only"
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={t('mood.sphere')}
            accessibilityValue={moodIndex === undefined ? undefined : { text: MOODS[moodIndex].name }}
            accessibilityActions={[{ name: 'decrement' }, { name: 'increment' }]}
            onAccessibilityAction={({ nativeEvent }) => {
                if (nativeEvent.actionName === 'increment') gestures.step(1);
                if (nativeEvent.actionName === 'decrement') gestures.step(-1);
            }}
            style={[styles.sphereArea, isFocused && styles.focused]}
        >
            <View pointerEvents="none" style={[styles.shadow, { width: size * 0.77 }]} />
            <View style={{ width: size, height: size }}>
                <Animated.Image source={require('./assets/radiance.png')} style={[styles.texture, halo]} />
                <MoodGlass size={size} visualProfile={visualProfile} light={light} />
            </View>
        </View>
    );
};

export default React.memo(MoodSphere);
