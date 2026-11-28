import React, { useCallback, useEffect, useMemo } from 'react';
import { View } from 'react-native';
import Animated, {
    useAnimatedStyle,
    useFrameCallback,
    useSharedValue,
    type FrameInfo,
    type SharedValue,
} from 'react-native-reanimated';
import { getScrollingOffset, getTrainVelocity } from './motion';
import { getWindowLighting } from './lighting';
import styles from './styles';

interface WindowProps {
    width: number;
    height: number;
    speed: number;
    localMinute: number;
    isMoving: boolean;
    isMotionAllowed: boolean;
}

interface ScrollingProps {
    width: number;
    height: number;
    distance: SharedValue<number>;
}

interface TerrainProps extends ScrollingProps {
    isNear: boolean;
    color: string;
}

interface TownLightsProps extends ScrollingProps {
    opacity: number;
}

interface PowerLineProps extends ScrollingProps {
    color: string;
}

interface PowerSpanProps {
    width: number;
    height: number;
    poleTop: number;
    nextPoleTop: number;
    color: string;
}

const REPEATS = [0, 1];
const TERRAIN_TILES = [-1, 0, 1];
const TERRAIN_PERIOD = 1.32;
const DISTANT_HILLS = [
    { left: -0.14, top: 0.54, width: 0.63 },
    { left: 0.21, top: 0.51, width: 0.88 },
    { left: 0.73, top: 0.56, width: 0.70 },
] as const;
const NEAR_HILLS = [
    { left: -0.19, top: 0.82, width: 0.65 },
    { left: 0.24, top: 0.75, width: 0.64 },
    { left: 0.70, top: 0.80, width: 0.73 },
] as const;
const LAMPS = [
    { x: 0.12, y: 0.60, size: 2.2 },
    { x: 0.14, y: 0.62, size: 1.4 },
    { x: 0.17, y: 0.59, size: 1.9 },
    { x: 0.37, y: 0.63, size: 1.6 },
    { x: 0.42, y: 0.64, size: 2.3 },
    { x: 0.66, y: 0.56, size: 1.8 },
    { x: 0.68, y: 0.58, size: 1.5 },
    { x: 0.71, y: 0.57, size: 2.2 },
    { x: 0.92, y: 0.61, size: 2.0 },
    { x: 1.09, y: 0.58, size: 2.2 },
    { x: 1.11, y: 0.59, size: 1.4 },
] as const;
const POWER_SPANS = [
    { length: 0.62, top: 0.17 },
    { length: 0.49, top: 0.19 },
    { length: 0.61, top: 0.155 },
] as const;
const POWER_PERIOD = POWER_SPANS.reduce((length, span) => length + span.length, 0);
const WIRE_SEGMENTS = Array.from({ length: 9 }, (_, index) => index);

const Terrain: React.FC<TerrainProps> = ({ width, height, distance, isNear, color }) => {
    const hills = isNear ? NEAR_HILLS : DISTANT_HILLS;
    const tileWidth = width * TERRAIN_PERIOD;
    const movement = useAnimatedStyle(() => {
        return {
            transform: [{ translateX: getScrollingOffset(distance.get(), width, isNear ? 0.74 : 0.13, TERRAIN_PERIOD) }],
        };
    });

    return (
        <Animated.View style={[styles.strip, { left: -tileWidth, width: tileWidth * TERRAIN_TILES.length, height }, movement]}>
            {TERRAIN_TILES.map(tile => (
                <View key={tile} style={{ width: tileWidth, height }}>
                    <View style={[styles.land, isNear ? styles.nearLand : styles.distantLand, { backgroundColor: color }]} />
                    {hills.map(hill => (
                        <View
                            key={hill.left}
                            style={[
                                styles.hill,
                                {
                                    backgroundColor: color,
                                    left: hill.left * tileWidth,
                                    top: hill.top * height,
                                    width: hill.width * tileWidth,
                                    borderTopLeftRadius: width * 0.18,
                                    borderTopRightRadius: width * 0.23,
                                },
                            ]}
                        />
                    ))}
                </View>
            ))}
        </Animated.View>
    );
};

const TownLights: React.FC<TownLightsProps> = ({ width, height, distance, opacity }) => {
    const tileWidth = width * TERRAIN_PERIOD;
    const movement = useAnimatedStyle(() => {
        return { transform: [{ translateX: getScrollingOffset(distance.get(), width, 0.17, TERRAIN_PERIOD) }] };
    });
    return (
        <Animated.View style={[styles.strip, { width: tileWidth * 2, height, opacity }, movement]}>
            {REPEATS.map(tile => (
                <View key={tile} style={{ width: tileWidth, height }}>
                    {LAMPS.map(({ x, y, size }) => (
                        <View
                            key={x}
                            style={[styles.lamp, { left: x * width, top: y * height, width: size * 1.35, height: size }]}
                        />
                    ))}
                </View>
            ))}
        </Animated.View>
    );
};

const PowerSpan: React.FC<PowerSpanProps> = ({ width, height, poleTop, nextPoleTop, color }) => {
    const crossarm = Math.min(32, width * 0.19);
    const wireSpacing = Math.min(7, height * 0.031);
    return (
        <View style={{ width, height }}>
            <View style={[styles.pole, { top: poleTop, height: height * 0.91 - poleTop, backgroundColor: color }]} />
            <View style={[styles.crossarm, { top: poleTop + 4, left: -crossarm / 2, width: crossarm, backgroundColor: color }]} />
            <View style={[styles.crossarm, {
                top: poleTop + 4 + wireSpacing,
                left: -crossarm * 0.34,
                width: crossarm * 0.68,
                backgroundColor: color,
            }]} />
            {[0, 1].map(wire => WIRE_SEGMENTS.map(segment => {
                const from = segment / WIRE_SEGMENTS.length;
                const to = (segment + 1) / WIRE_SEGMENTS.length;
                const sag = width * (0.083 + wire * 0.016);
                const verticalChange = nextPoleTop - poleTop;
                const fromY = verticalChange * from + sag * 4 * from * (1 - from);
                const toY = verticalChange * to + sag * 4 * to * (1 - to);
                const deltaX = (to - from) * width;
                const deltaY = toY - fromY;
                const length = Math.hypot(deltaX, deltaY);
                return (
                    <View
                        key={`${wire}/${segment}`}
                        style={[
                            styles.wire,
                            {
                                left: from * width + (deltaX - length) / 2,
                                top: poleTop + 4 + wire * wireSpacing + (fromY + toY) / 2,
                                width: length + 0.7,
                                backgroundColor: color,
                                transform: [{ rotate: `${Math.atan2(deltaY, deltaX)}rad` }],
                            },
                        ]}
                    />
                );
            }))}
        </View>
    );
};

const PowerLine: React.FC<PowerLineProps> = ({ width, height, distance, color }) => {
    const movement = useAnimatedStyle(() => {
        return { transform: [{ translateX: getScrollingOffset(distance.get(), width, 1, POWER_PERIOD) }] };
    });
    return (
        <Animated.View style={[styles.strip, { left: -width * 0.21, width: width * POWER_PERIOD * 2, height }, movement]}>
            {REPEATS.flatMap(tile => POWER_SPANS.map((span, index) => {
                const next = POWER_SPANS[(index + 1) % POWER_SPANS.length];
                return (
                    <PowerSpan
                        key={`${tile}/${index}`}
                        width={span.length * width}
                        height={height}
                        poleTop={span.top * height}
                        nextPoleTop={next.top * height}
                        color={color}
                    />
                );
            }))}
        </Animated.View>
    );
};

const NightTrain: React.FC<WindowProps> = ({ width, height, speed, localMinute, isMoving, isMotionAllowed }) => {
    const distance = useSharedValue(0);
    const velocity = useSharedValue(0);
    const targetVelocity = useSharedValue(getTrainVelocity(speed));
    const lighting = useMemo(() => getWindowLighting(localMinute), [localMinute]);
    const advance = useCallback(({ timeSincePreviousFrame }: FrameInfo) => {
        'worklet';
        if (timeSincePreviousFrame === null) return;
        const elapsed = Math.min(timeSincePreviousFrame / 1000, 0.05);
        const target = targetVelocity.get();
        const current = velocity.get();
        const eased = target + (current - target) * Math.exp(-elapsed / 0.55);
        velocity.set(eased);
        distance.set(distance.get() + elapsed * (current + eased) * 0.5);
    }, [distance, targetVelocity, velocity]);
    const motion = useFrameCallback(advance, false);

    useEffect(() => {
        targetVelocity.set(getTrainVelocity(speed));
    }, [speed, targetVelocity]);

    useEffect(() => {
        if (!isMoving) velocity.set(0);
        if (!isMotionAllowed) distance.set(0);
        motion.setActive(isMoving);
        return () => motion.setActive(false);
    }, [distance, isMotionAllowed, isMoving, motion, velocity]);

    return (
        <>
            <View style={[styles.window, {
                backgroundColor: lighting.sky,
                backgroundImage: `linear-gradient(180deg, ${lighting.sky} 0%, ${lighting.horizon} 60%, ${lighting.foreground} 100%)`,
            }]}>
                <View style={styles.skyGlow} />
                <View style={[styles.skyStars, { opacity: lighting.stars }]}>
                    <View style={styles.firstStar} />
                    <View style={styles.secondStar} />
                    <View style={styles.thirdStar} />
                </View>
                <Terrain {...{ width, height, distance }} isNear={false} color={lighting.distance} />
                <TownLights {...{ width, height, distance }} opacity={lighting.lamps} />
                <PowerLine {...{ width, height, distance }} color={lighting.poles} />
                <Terrain {...{ width, height, distance }} isNear color={lighting.foreground} />
                <View style={styles.reflection} />
            </View>
            <View style={styles.frame} />
        </>
    );
};

export default NightTrain;
