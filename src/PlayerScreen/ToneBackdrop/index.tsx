import React, { useEffect, useState } from 'react';
import { Animated, View, useWindowDimensions } from 'react-native';
import styles from './styles';

const LARGE_FONT_SCALE = 1.35;

interface ToneBackdropProps {
    isVisible: boolean;
    isMotionAllowed: boolean;
    children: React.ReactNode;
}

/** Картинка сцены с тонами под всем экраном. Плавно появляется и гаснет вместе с плеером. */
const ToneBackdrop: React.FC<ToneBackdropProps> = ({ isVisible, isMotionAllowed, children }) => {
    const { fontScale } = useWindowDimensions();
    const [opacity] = useState(() => new Animated.Value(0));

    useEffect(() => {
        const toValue = isVisible ? 1 : 0;
        if (!isMotionAllowed) {
            opacity.setValue(toValue);
            return;
        }
        const transition = Animated.timing(opacity, {
            toValue,
            duration: isVisible ? 280 : 180,
            useNativeDriver: true,
        });
        transition.start();
        return () => transition.stop();
    }, [isMotionAllowed, isVisible, opacity]);

    return (
        <Animated.View pointerEvents="none" style={[styles.artwork, { opacity }]}>
            {children}
            <View style={[styles.scrim, fontScale > LARGE_FONT_SCALE && styles.scrimLargeText]} />
        </Animated.View>
    );
};

export default ToneBackdrop;
