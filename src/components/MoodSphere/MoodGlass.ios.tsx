import React, { useState } from 'react';
import Animated, { processColor, useAnimatedProps } from 'react-native-reanimated';
import MoodGlassView from '../../native/specs/MoodGlassViewNativeComponent';
import FlatMoodGlass, { type MoodGlassProps } from './FlatMoodGlass';
import styles from './styles';

const AnimatedGlass = Animated.createAnimatedComponent(MoodGlassView);

const MoodGlass: React.FC<MoodGlassProps> = (props) => {
    const [isUnavailable, setIsUnavailable] = useState(false);
    const { visualProfile, light } = props;
    const animatedProps = useAnimatedProps(() => {
        const profile = visualProfile.get();
        const motion = light.get();
        return {
            pigmentRGB: processColor(profile.color) & 0xffffff,
            glowRGB: processColor(profile.glowColor) & 0xffffff,
            yaw: profile.heading + motion.x * 0.008,
            pitch: profile.tilt + motion.y * 0.008,
            roll: -profile.foldAngle * Math.PI / 180,
            elevation: -profile.elevation,
            cloudSpread: profile.spread,
            flowTime: motion.elapsed,
            energy: motion.opacity,
            stir: motion.wave * (0.22 + profile.shimmer) + 0.12 * motion.ripple,
        };
    });
    if (isUnavailable) return <FlatMoodGlass {...props} />;

    return <AnimatedGlass animatedProps={animatedProps} style={styles.texture} onUnavailable={() => setIsUnavailable(true)} />;
};

export default MoodGlass;
