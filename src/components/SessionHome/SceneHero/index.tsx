import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { t } from '../../../i18n';
import { MAX_LABEL_SCALE, colors } from '../../../theme';
import PlayPauseIcon, { type PlaybackPhase } from '../../PlayPauseIcon';
import type { SceneArtworkProps } from '../../SceneVisual';
import SceneArtwork from '../../SceneVisual/SceneArtwork';
import Touchable from '../../Touchable';
import { getSceneBackground } from '../getSceneBackground';
import styles from './styles';

export interface SceneHeroProps {
    title: string;
    /** Этап сеанса или остаток таймера. */
    subtitle?: string;
    hint: string;
    artwork: Omit<SceneArtworkProps, 'width' | 'height' | 'area' | 'sceneId'> & { sceneId: string };
    phase: PlaybackPhase;
    isDisabled: boolean;
    isMotionAllowed: boolean;
    height: number;
    onOpen: () => void;
    onTogglePlaying: () => void;
}

/** Последнее, что слушали, или то, что играет сейчас: живая картинка и пуск в одно касание. */
const SceneHero: React.FC<SceneHeroProps> = ({
    title, subtitle, hint, artwork, phase, isDisabled, isMotionAllowed, height, onOpen, onTogglePlaying,
}) => {
    const [size, setSize] = useState({ width: 0, height: 0 });

    return (
        <View style={[styles.hero, { height }]}>
            <Touchable
                accessibilityRole="button"
                accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
                accessibilityHint={hint}
                accessibilityState={{ disabled: isDisabled }}
                disabled={isDisabled}
                onPress={onOpen}
                style={[styles.card, { backgroundColor: getSceneBackground(artwork.sceneId) }]}
            >
                <View
                    pointerEvents="none"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    style={styles.artwork}
                    onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
                >
                    {size.width > 0 && size.height > 0 && <SceneArtwork key={artwork.sceneId} {...artwork} {...size} />}
                </View>
                <View style={styles.caption}>
                    <Text maxFontSizeMultiplier={MAX_LABEL_SCALE} style={styles.title}>{title}</Text>
                    {subtitle && <Text maxFontSizeMultiplier={MAX_LABEL_SCALE} style={styles.subtitle}>{subtitle}</Text>}
                </View>
            </Touchable>
            <Touchable
                isFocusPreferred
                accessibilityRole="button"
                accessibilityLabel={phase === 'playing' ? t('player.pause') : t('home.listen', { name: title })}
                accessibilityState={{ disabled: isDisabled }}
                disabled={isDisabled}
                onPress={onTogglePlaying}
                style={[styles.play, isDisabled && styles.disabled]}
            >
                <PlayPauseIcon phase={phase} size={22} color={colors.ink} isMotionAllowed={isMotionAllowed} />
            </Touchable>
        </View>
    );
};

export default SceneHero;
