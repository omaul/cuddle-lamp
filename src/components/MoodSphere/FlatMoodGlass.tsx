import React from 'react';
import { View } from 'react-native';
import Animated, { type DerivedValue, useAnimatedStyle } from 'react-native-reanimated';
import styles, { SPHERE_SIZE } from './styles';

export interface MoodGlassProps {
    size: number;
    visualProfile: Pick<DerivedValue<{
        color: string;
        glowColor: string;
        heading: number;
        tilt: number;
        foldAngle: number;
        elevation: number;
        shimmer: number;
        spread: number;
    }>, 'get'>;
    light: DerivedValue<{ elapsed: number; x: number; y: number; opacity: number; wave: number; ripple: number }>;
}

const FlatMoodGlass: React.FC<MoodGlassProps> = ({ size, visualProfile, light }) => {
    const pigment = useAnimatedStyle(() => {
        return { backgroundColor: visualProfile.get().color };
    });
    const radiance = useAnimatedStyle(() => {
        const { glowColor, spread, elevation } = visualProfile.get();
        const { x, y, opacity, wave } = light.get();
        return {
            tintColor: glowColor,
            opacity,
            transform: [
                { translateX: x * size / SPHERE_SIZE }, { translateY: y * size / SPHERE_SIZE + elevation * size },
                { scale: spread * (1 + wave * 0.13) },
            ],
        };
    });
    const innerGlow = useAnimatedStyle(() => {
        const { glowColor, elevation, spread } = visualProfile.get();
        const { elapsed, x, y, opacity, wave } = light.get();
        return {
            tintColor: glowColor,
            opacity: 0.30 + opacity * 0.54,
            transform: [
                { translateX: size * (0.17 * Math.sin(elapsed * 0.55) - x / SPHERE_SIZE * 0.35) },
                { translateY: size * (0.12 * Math.cos(elapsed * 0.77) + elevation + y / SPHERE_SIZE * 0.35) },
                { scaleX: 0.70 + 0.12 * wave },
                { scaleY: 0.75 * spread },
            ],
        };
    });
    return (
        <Animated.View style={[styles.glass, { borderRadius: size / 2 }, pigment]}>
            <Animated.Image source={require('./assets/radiance.png')} style={[styles.texture, radiance]} />
            <Animated.Image source={require('./assets/radiance.png')} style={[styles.texture, innerGlow]} />
            <View style={styles.lighting} />
            <View style={styles.windowReflection} />
            <View style={styles.pinReflection} />
        </Animated.View>
    );
};

export default FlatMoodGlass;
