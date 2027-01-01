import React, { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';
import { useLayout } from '../../layout/LayoutProvider';
import type { Area } from '../../layout/types';
import type { SceneType } from '../../player/catalog';
import styles, { getGlow } from './styles';

interface SceneBackdropProps {
    isVisible: boolean;
    isMotionAllowed: boolean;
    sceneType: SceneType;
    /** Свободная зона: в её середине подсвечена подложка под фигурой. */
    area?: Area;
    /** Управления поверх картинки нет, затемнять её не для чего. */
    isFullscreen: boolean;
    children: React.ReactNode;
}

/**
 * Картинка сцены под всем экраном. Плавно появляется и гаснет вместе с плеером и не создаётся заново,
 * когда меняется раскладка.
 */
const SceneBackdrop: React.FC<SceneBackdropProps> = ({
    isVisible, isMotionAllowed, sceneType, area, isFullscreen, children,
}) => {
    const { width, height, isLandscape, isLargeText } = useLayout();
    const [opacity] = useState(() => new Animated.Value(0));
    // Управление без подложек лежит прямо на картинке, поэтому текст под ним затемнён.
    const hasScrim = !isFullscreen && (sceneType.controls !== 'full' || sceneType.artwork === 'material');
    const scrim = isLandscape ? styles.sideScrim : styles.scrim;
    const glowX = area ? 100 * (area.x + area.width / 2) / width : 50;
    const glowY = area ? 100 * (area.y + area.height / 2) / height : 40;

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
        <Animated.View
            pointerEvents={isVisible ? 'box-none' : 'none'}
            style={[styles.artwork, sceneType.controls === 'choice' && getGlow(glowX, glowY), { opacity }]}
        >
            {children}
            {hasScrim && (
                <View pointerEvents="none" style={[scrim, isLargeText && !isLandscape && styles.scrimLargeText]} />
            )}
        </Animated.View>
    );
};

export default SceneBackdrop;
