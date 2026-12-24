import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
    cancelAnimation,
    Easing,
    type SharedValue,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';
import type { Area } from '../../layout/types';
import NightTrain from './NightTrain';
import styles from './styles';

type VignetteScene = 'rain' | 'groove' | 'night-train';

interface VignetteProps {
    sceneId: VignetteScene;
    width: number;
    height: number;
    isMotionAllowed: boolean;
    isPlaying: boolean;
    rms: number;
    trainSpeed: number;
    localMinute: number;
    area?: Area;
}

interface ArtworkProps {
    width: number;
    height: number;
    motion: SharedValue<number>;
}

interface RippleProps extends ArtworkProps {
    ripple: { x: number; y: number; radius: number; delay: number };
}

interface PulseBarProps {
    index: number;
    width: number;
    height: number;
    motion: SharedValue<number>;
}

const RIPPLE_POSITIONS = [
    { x: 0.19, y: 0.52, radius: 0.20, delay: 0.07 },
    { x: 0.45, y: 0.39, radius: 0.23, delay: 0.58 },
    { x: 0.68, y: 0.60, radius: 0.37, delay: 0.33 },
    { x: 0.34, y: 0.72, radius: 0.32, delay: 0.80 },
    { x: 0.79, y: 0.32, radius: 0.15, delay: 0.91 },
    { x: 0.53, y: 0.79, radius: 0.19, delay: 0.49 },
] as const;
const RAIN_GRAINS = Array.from({ length: 94 }, (_, index) => {
    const x = (0.21 + index * 0.7548777) % 1;
    const y = (0.19 + index * 0.5698403) % 1;
    const light = Math.sin(index * 2.37) ** 2;
    return { x, y, light, length: index % 11 === 0 ? 4 + light * 9 : 1 + light * 1.4 };
});
const BAR_COUNT = 21;
const BAR_INDICES = Array.from({ length: BAR_COUNT }, (_, index) => index);
const BASE_FRAME_WIDTH = 342;
const MAX_FRAME_WIDTH = 960;
const BASE_BAR_WIDTH = 3;
const HEIGHT_BY_SCENE = { rain: 0.76, groove: 0.75, 'night-train': 0.66 };

export function isVignetteScene(sceneId: string | null): sceneId is VignetteScene {
    return sceneId === 'rain' || sceneId === 'groove' || sceneId === 'night-train';
}

const Ripple: React.FC<RippleProps> = ({ ripple, width, height, motion }) => {
    const radius = ripple.radius * width;
    const animation = useAnimatedStyle(() => {
        const age = (motion.get() + ripple.delay) % 1;
        return {
            opacity: Math.sin(Math.PI * age) ** 1.7 * 0.85,
            transform: [{ scale: 0.34 + 0.98 * age }, { scaleY: 0.42 }],
        };
    });

    return (
        <Animated.View
            style={[
                styles.positioned,
                {
                    left: ripple.x * width - radius,
                    top: ripple.y * height - radius,
                    width: radius * 2,
                    height: radius * 2,
                },
                animation,
            ]}
        >
            <View style={styles.rippleOuter} />
            <View style={styles.rippleMiddle} />
            <View style={styles.rippleInner} />
        </Animated.View>
    );
};

const Rain: React.FC<ArtworkProps> = ({ width, height, motion }) => {
    return (
        <>
            <View style={styles.rainGlow} />
            <View style={styles.rainHaze} />
            {RAIN_GRAINS.map(({ x, y, light, length }, index) => (
                <View
                    key={index}
                    style={[
                        styles.grain,
                        {
                            left: x * width,
                            top: y * height,
                            width: 1 + light * 0.65,
                            height: length,
                            opacity: (0.15 + light * 0.55) * Math.sin(Math.PI * x) * Math.sin(Math.PI * y),
                        },
                    ]}
                />
            ))}
            {RIPPLE_POSITIONS.map((ripple) => <Ripple key={ripple.delay} {...{ ripple, width, height, motion }} />)}
        </>
    );
};

const PulseBar: React.FC<PulseBarProps> = ({ index, width, height, motion }) => {
    const distance = Math.abs(index - (BAR_COUNT - 1) / 2) / ((BAR_COUNT - 1) / 2);
    const contour = (1 - distance) ** 0.8;
    const variation = 0.62 + 0.38 * Math.sin(index * 1.31) ** 2;
    const animation = useAnimatedStyle(() => {
        const pulse = motion.get();
        return {
            opacity: 0.36 + contour * 0.42 + pulse * 0.13,
            transform: [{ scaleY: 1 + pulse * (0.35 + contour * 0.85) }],
        };
    });
    return <Animated.View style={[styles.bar, { width, height: 4 + height * 0.29 * contour * variation }, animation]} />;
};

const Groove: React.FC<ArtworkProps> = ({ width, height, motion }) => {
    const barWidth = BASE_BAR_WIDTH * Math.max(1, width / BASE_FRAME_WIDTH);
    const halo = useAnimatedStyle(() => {
        const pulse = motion.get();
        return { opacity: 0.65 + 0.29 * pulse, transform: [{ scale: 1 + 0.08 * pulse }] };
    });

    return (
        <>
            <Animated.View style={[styles.grooveGlow, halo]} />
            <Animated.View style={[styles.orbitOuter, halo]}>
                <View style={styles.orbitMiddle} />
                <View style={styles.orbitInner} />
            </Animated.View>
            <View style={[styles.barRow, { gap: width * 0.013 }]}>
                {BAR_INDICES.map(index => <PulseBar key={index} width={barWidth} {...{ index, height, motion }} />)}
            </View>
        </>
    );
};

const SceneVignette: React.FC<VignetteProps> = ({
    sceneId, width, height, isMotionAllowed, isPlaying, rms, trainSpeed, localMinute,
    area = { x: 0, y: 0, width, height },
}) => {
    const motion = useSharedValue(0);
    const isMoving = isMotionAllowed && isPlaying;
    const isRain = sceneId === 'rain';
    const isGroove = sceneId === 'groove';
    const pulse = isMoving && isGroove ? Math.min(1, Math.max(0, (rms - 0.014) * 9)) : 0;

    useEffect(() => {
        if (!isRain) return;
        motion.set(0);
        if (!isMoving) return;
        motion.set(withRepeat(withTiming(1, { duration: 9400, easing: Easing.linear }), -1));
        return () => cancelAnimation(motion);
    }, [isRain, isMoving, motion]);

    useEffect(() => {
        if (isGroove) {
            motion.set(isMoving ? withTiming(pulse, { duration: 120 }) : 0);
        }
    }, [isGroove, isMoving, motion, pulse]);

    const Artwork = isRain ? Rain : Groove;
    const ratio = HEIGHT_BY_SCENE[sceneId];
    const frameWidth = Math.min(MAX_FRAME_WIDTH, area.width * 0.96, area.height * 0.95 / ratio);
    const frameHeight = frameWidth * ratio;
    return (
        <View style={[styles.positioned, {
            width: frameWidth,
            height: frameHeight,
            left: area.x + (area.width - frameWidth) / 2,
            top: area.y + (area.height - frameHeight) * 0.49,
        }]}>
            {sceneId === 'night-train' ? (
                <NightTrain
                    width={frameWidth}
                    height={frameHeight}
                    speed={trainSpeed}
                    localMinute={localMinute}
                    isMoving={isMoving}
                    isMotionAllowed={isMotionAllowed}
                />
            ) : (
                <Artwork width={frameWidth} height={frameHeight} motion={motion} />
            )}
        </View>
    );
};

export default SceneVignette;
