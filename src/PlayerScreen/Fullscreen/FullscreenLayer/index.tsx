import React, { useState } from 'react';
import { View } from 'react-native';
import Reanimated, { FadeIn, FadeOut } from 'react-native-reanimated';
import type { SceneVisualInput } from '../../../components/SceneVisual';
import type { Area } from '../../../layout/types';
import SceneTouchArea from '../../SceneTouchArea';
import FullscreenButton from '../FullscreenButton';
import styles from './styles';

const EXIT_ENTER = FadeIn.duration(180);
const EXIT_EXIT = FadeOut.duration(400);

interface FullscreenLayerProps {
    sceneId: string | null;
    area: Area;
    visualInput: React.RefObject<SceneVisualInput | null>;
    /** Отступы кнопки от краёв экрана. */
    top: number;
    right: number;
    isExitVisible: boolean;
    isMotionAllowed: boolean;
    onExit: () => void;
}

/** Всё, что остаётся над картинкой в полном экране: касания самой картинки и кнопка выхода. */
const FullscreenLayer: React.FC<FullscreenLayerProps> = ({
    sceneId, area, visualInput, top, right, isExitVisible, isMotionAllowed, onExit,
}) => {
    // Строка состояния прячется уже после входа. Отступ от неё держим до поворота, чтобы кнопка осталась на месте.
    const [anchor, setAnchor] = useState({ width: area.width, top });
    if (anchor.width !== area.width) setAnchor({ width: area.width, top });

    return (
        <View pointerEvents="box-none" style={styles.layer} onAccessibilityEscape={onExit}>
            <SceneTouchArea sceneId={sceneId} visualInput={visualInput} getArea={() => area} style={styles.layer} />
            {isExitVisible && (
                <Reanimated.View
                    entering={isMotionAllowed ? EXIT_ENTER : undefined}
                    exiting={isMotionAllowed ? EXIT_EXIT : undefined}
                    style={[styles.exit, { top: anchor.top, right }]}
                >
                    <FullscreenButton isFullscreen onPress={onExit} />
                </Reanimated.View>
            )}
        </View>
    );
};

export default FullscreenLayer;
