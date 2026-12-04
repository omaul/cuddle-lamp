import React from 'react';
import Animated, { useAnimatedProps } from 'react-native-reanimated';
import MoodLampMaskView from '../../native/specs/MoodLampMaskViewNativeComponent';
import type { MoodLampSurfaceProps } from './MoodLampSurface';
import styles from './styles';

const AnimatedLampMask = Animated.createAnimatedComponent(MoodLampMaskView);

const MoodLampSurface: React.FC<MoodLampSurfaceProps> = ({ size, outline, children }) => {
    const animatedProps = useAnimatedProps(() => outline.get());

    return (
        <AnimatedLampMask animatedProps={animatedProps} pointerEvents="none" style={[styles.lamp, { width: size, height: size }]}>
            {children}
        </AnimatedLampMask>
    );
};

export default MoodLampSurface;
