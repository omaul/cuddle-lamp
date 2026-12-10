import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import Animated, {
    Easing,
    cancelAnimation,
    interpolate,
    useAnimatedStyle,
    useSharedValue,
    withDelay,
    withRepeat,
    withTiming,
    type SharedValue,
} from 'react-native-reanimated';
import type { PlayerStatus } from '../../player/Player';
import styles from './styles';

export type PlaybackPhase = 'playing' | 'fading' | 'paused';

interface PlayPauseIconProps {
    phase: PlaybackPhase;
    size: number;
    color: string;
    isMotionAllowed: boolean;
}

interface RoundedTriangleProps {
    unit: number;
    color: string;
}

interface DotProps {
    angle: number;
    form: SharedValue<number>;
    play: SharedValue<number>;
    unit: number;
    color: string;
}

// Геометрия в квадрате 20×20 с центром в (10, 10). Полоски паузы сжимаются в две точки,
// точки кружат, пока звук затихает, а потом сходятся в центре, и из них вырастает «плей».
const BAR_OFFSET = 5;
const BAR_WIDTH = 5;
const BAR_LENGTH = 19;
const ORBIT_RADIUS = 5;
const DOT_SIZE = 4.5;
// Сходясь, точки наливаются в одну каплю почти с треугольник — из неё и проявляется «плей».
const MERGED_DOT_SIZE = 12;
// Доля перехода к «плею», за которую точки успевают сойтись.
const MERGE_SHARE = 0.55;
const FORM_MS = 560;
const SPIN_MS = 2400;
const SWAP_MS = 480;
const MERGE_MS = 680;
const CALM_EASING = Easing.inOut(Easing.quad);
// Скруглённый «плей» собран CSS-приёмом: три скошенных квадрата со скруглённым углом
// складываются в равносторонний треугольник со скруглёнными вершинами. Сторона квадрата
// подобрана так, чтобы треугольник был высотой ~17.5 из 20, сдвиг — для оптического центра.
const TRIANGLE_SIDE = 9.9;
const TRIANGLE_RADIUS = 0.3 * TRIANGLE_SIDE;
const TRIANGLE_SHIFT = 1.2;
// Точки кружат хотя бы столько, даже если звук затих почти сразу.
const MIN_ORBIT_MS = 900;

export function getPlaybackPhase(status: PlayerStatus): PlaybackPhase {
    if (status === 'playing') return 'playing';
    if (status === 'fading') return 'fading';
    return 'paused';
}

const Dot: React.FC<DotProps> = ({ angle, form, play, unit, color }) => {
    const radians = angle * Math.PI / 180;

    const dotStyle = useAnimatedStyle(() => {
        const merge = Math.min(1, play.value / MERGE_SHARE);
        // Растут в основном под конец сближения, когда уже касаются друг друга.
        const dotSize = interpolate(merge ** 1.5, [0, 1], [DOT_SIZE, MERGED_DOT_SIZE]);
        const radius = interpolate(form.value, [0, 1], [BAR_OFFSET, ORBIT_RADIUS]) * (1 - merge);
        const width = interpolate(form.value, [0, 1], [BAR_WIDTH, dotSize]);
        const length = interpolate(form.value, [0, 1], [BAR_LENGTH, dotSize]);
        return {
            left: (10 + radius * Math.cos(radians) - width / 2) * unit,
            top: (10 + radius * Math.sin(radians) - length / 2) * unit,
            width: width * unit,
            height: length * unit,
            borderRadius: interpolate(form.value, [0, 1], [1.75, dotSize / 2]) * unit,
            opacity: 1 - Math.min(1, Math.max(0, (play.value - 0.5) / 0.4)),
            transform: [{ rotate: `${angle}deg` }],
        };
    });

    return <Animated.View style={[styles.dot, { backgroundColor: color }, dotStyle]} />;
};

const RoundedTriangle: React.FC<RoundedTriangleProps> = ({ unit, color }) => {
    const side = TRIANGLE_SIDE * unit;
    const piece = { width: side, height: side, borderTopRightRadius: TRIANGLE_RADIUS * unit, backgroundColor: color };

    return (
        <View style={[styles.layer, { transform: [{ translateX: TRIANGLE_SHIFT * unit }, { rotate: '90deg' }] }]}>
            <View
                style={[styles.piece, piece, {
                    top: 10 * unit - side / 2,
                    left: 10 * unit - side / 2,
                    transform: [{ rotate: '-60deg' }, { skewX: '-30deg' }, { scaleY: 0.866 }],
                }]}
            >
                <View
                    style={[styles.piece, piece, {
                        transform: [{ rotate: '-135deg' }, { skewX: '-45deg' }, { scaleX: 1.414 }, { scaleY: 0.707 }, { translateY: -side / 2 }],
                    }]}
                />
                <View
                    style={[styles.piece, piece, {
                        transform: [{ rotate: '135deg' }, { skewY: '-45deg' }, { scaleX: 0.707 }, { scaleY: 1.414 }, { translateX: side / 2 }],
                    }]}
                />
            </View>
        </View>
    );
};

const PlayPauseIcon: React.FC<PlayPauseIconProps> = ({ phase, size, color, isMotionAllowed }) => {
    const form = useSharedValue(phase === 'fading' ? 1 : 0);
    const play = useSharedValue(phase === 'paused' ? 1 : 0);
    const spin = useSharedValue(0);
    const fadingStartedAt = useRef(0);
    const unit = size / 20;

    const orbitStyle = useAnimatedStyle(() => ({
        transform: [{ rotate: `${spin.value}deg` }],
    }));
    const triangleStyle = useAnimatedStyle(() => {
        const appear = Math.max(0, (play.value - 0.45) / 0.55);
        return {
            opacity: appear,
            transform: [{ scale: 0.65 + 0.35 * appear }],
        };
    });

    // Переходы считаются от того, что сейчас на экране, а не от прошлой фазы: при частых нажатиях
    // каждая анимация плавно разворачивается из текущего положения, без скачков.
    useEffect(() => {
        cancelAnimation(form);
        cancelAnimation(play);
        cancelAnimation(spin);
        if (!isMotionAllowed) {
            spin.value = 0;
            form.value = phase === 'fading' ? 1 : 0;
            play.value = phase === 'paused' ? 1 : 0;
            return;
        }
        if (phase === 'fading') {
            fadingStartedAt.current = Date.now();
            form.value = withTiming(1, { duration: FORM_MS, easing: CALM_EASING });
            play.value = withTiming(0, { duration: SWAP_MS, easing: CALM_EASING });
            const spinDelay = form.value < 0.5 ? FORM_MS * 0.4 : 0;
            spin.value = withDelay(
                spinDelay,
                withRepeat(withTiming(spin.value + 360, { duration: SPIN_MS, easing: Easing.linear }), -1, false),
            );
            return;
        }
        if (phase === 'paused') {
            // Если точки уже кружат, даём им докружить минимальное время, иначе сразу сходимся.
            const isOrbiting = form.value > 0.5 && play.value < 0.5;
            const delay = isOrbiting ? Math.max(0, MIN_ORBIT_MS - (Date.now() - fadingStartedAt.current)) : 0;
            if (!isOrbiting) {
                spin.value = withTiming(Math.round(spin.value / 180) * 180, { duration: MERGE_MS, easing: CALM_EASING });
            } else {
                spin.value = withRepeat(withTiming(spin.value + 360, { duration: SPIN_MS, easing: Easing.linear }), -1, false);
            }
            play.value = withDelay(delay, withTiming(1, { duration: MERGE_MS, easing: CALM_EASING }, isFinished => {
                // Пока точки невидимы, возвращаем их к полоскам паузы для следующего запуска.
                if (isFinished) {
                    cancelAnimation(spin);
                    spin.value = 0;
                    form.value = 0;
                }
            }));
            return;
        }
        // Доворачиваем точки к ближайшему положению, где полоски встают вертикально.
        spin.value = withTiming(Math.round(spin.value / 180) * 180, { duration: SWAP_MS, easing: CALM_EASING });
        form.value = withTiming(0, { duration: SWAP_MS, easing: CALM_EASING });
        play.value = withTiming(0, { duration: SWAP_MS, easing: CALM_EASING });
    }, [form, isMotionAllowed, phase, play, spin]);

    return (
        <View pointerEvents="none" style={{ width: size, height: size }}>
            <Animated.View style={[styles.layer, orbitStyle]}>
                <Dot angle={0} form={form} play={play} unit={unit} color={color} />
                <Dot angle={180} form={form} play={play} unit={unit} color={color} />
            </Animated.View>
            <Animated.View style={[styles.layer, triangleStyle]}>
                <RoundedTriangle unit={unit} color={color} />
            </Animated.View>
        </View>
    );
};

export default PlayPauseIcon;
