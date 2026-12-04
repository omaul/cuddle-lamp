import React from 'react';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import type { LampOutline } from './moods';
import styles from './styles';

export interface MoodLampSurfaceProps {
    size: number;
    outline: SharedValue<LampOutline>;
    children: React.ReactNode;
}

const MoodLampSurface: React.FC<MoodLampSurfaceProps> = ({ size, outline, children }) => {
    const shape = useAnimatedStyle(() => {
        const { widthRatio, heightRatio, squareness } = outline.get();
        return {
            borderRadius: size * (0.5 - squareness * 0.28),
            transform: [{ scaleX: Math.min(1, widthRatio) }, { scaleY: Math.min(1, heightRatio) }],
        };
    });
    return (
        <Animated.View pointerEvents="none" style={[styles.lamp, { width: size, height: size }, styles.fallbackLamp, shape]}>
            {children}
        </Animated.View>
    );
};

export default MoodLampSurface;
