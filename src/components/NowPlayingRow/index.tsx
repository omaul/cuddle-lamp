import React from 'react';
import { Text, View } from 'react-native';
import type { SvgProps } from 'react-native-svg';
import { t } from '../../i18n';
import { colors } from '../../theme';
import PlayPauseIcon, { type PlaybackPhase } from '../PlayPauseIcon';
import Touchable from '../Touchable';
import styles from './styles';

interface NowPlayingRowProps {
    title: string;
    subtitle?: string;
    icon: React.ComponentType<SvgProps>;
    phase: PlaybackPhase;
    canPlay: boolean;
    isMotionAllowed: boolean;
    onOpen: () => void;
    onTogglePlaying: () => void;
}

/** Мини-плеер в просторном окне: строка под содержимым, поэтому она ничего не закрывает и её не нужно двигать. */
const NowPlayingRow: React.FC<NowPlayingRowProps> = ({
    title, subtitle, icon: Icon, phase, canPlay, isMotionAllowed, onOpen, onTogglePlaying,
}) => (
    <View style={styles.row}>
        <Touchable
            accessibilityRole="button"
            accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
            accessibilityHint={t('player.open.hint')}
            onPress={onOpen}
            style={styles.info}
        >
            <Icon accessible={false} color={colors.accent} style={styles.icon} />
            <Text style={styles.title}>{title}</Text>
            {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
        </Touchable>
        <Touchable
            accessibilityRole="button"
            accessibilityLabel={t(phase === 'playing' ? 'player.pause' : 'player.play')}
            accessibilityState={{ disabled: !canPlay }}
            disabled={!canPlay}
            onPress={onTogglePlaying}
            style={[styles.play, !canPlay && styles.disabled]}
        >
            <PlayPauseIcon phase={phase} size={16} color={colors.ink} isMotionAllowed={isMotionAllowed} />
        </Touchable>
    </View>
);

export default NowPlayingRow;
