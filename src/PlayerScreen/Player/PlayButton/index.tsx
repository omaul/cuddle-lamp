import React from 'react';
import { Pressable } from 'react-native';
import { t } from '../../../i18n';
import PlayPauseIcon from '../../../components/PlayPauseIcon';
import type { PlayerSnapshot } from '../../../player/Player';
import { colors } from '../../../theme';
import { getPlaybackState } from '../../lib/getPlaybackState';
import { isThermalScene, isToneScene } from '../../lib/sceneKind';
import { STATUS_LABELS } from '../../lib/statusLabels';
import styles from './styles';

interface PlayButtonProps {
    snapshot: PlayerSnapshot;
    isMotionAllowed: boolean;
    onPlaying: (isPlaying: boolean) => void;
}

const PlayButton: React.FC<PlayButtonProps> = ({ snapshot, isMotionAllowed, onPlaying }) => {
    const { canPlay, isPlaybackOn, phase } = getPlaybackState(snapshot);
    const isThermal = isThermalScene(snapshot.sceneId);
    const isTone = isToneScene(snapshot.sceneId);

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(isPlaybackOn ? 'player.pause' : 'player.play')}
            accessibilityValue={isTone || isThermal ? { text: STATUS_LABELS[snapshot.status] } : undefined}
            accessibilityState={{ disabled: !canPlay }}
            disabled={!canPlay}
            onPress={() => onPlaying(!isPlaybackOn)}
            style={({ pressed }) => [
                styles.button,
                isThermal && styles.thermalButton,
                isTone && styles.toneButton,
                (pressed || !canPlay) && styles.pressed,
            ]}
        >
            <PlayPauseIcon
                phase={phase}
                size={20}
                color={isTone ? colors.accent : colors.ink}
                isMotionAllowed={isMotionAllowed}
            />
        </Pressable>
    );
};

export default PlayButton;
