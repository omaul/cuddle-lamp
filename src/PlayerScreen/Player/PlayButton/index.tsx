import React from 'react';
import { t } from '../../../i18n';
import PlayPauseIcon from '../../../components/PlayPauseIcon';
import Touchable from '../../../components/Touchable';
import { getSceneType } from '../../../player/catalog';
import type { PlayerSnapshot } from '../../../player/Player';
import { colors } from '../../../theme';
import { getPlaybackState } from '../../lib/getPlaybackState';
import { STATUS_LABELS } from '../../lib/statusLabels';
import styles from './styles';

interface PlayButtonProps {
    snapshot: PlayerSnapshot;
    isMotionAllowed: boolean;
    onPlaying: (isPlaying: boolean) => void;
}

const PlayButton: React.FC<PlayButtonProps> = ({ snapshot, isMotionAllowed, onPlaying }) => {
    const { canPlay, isPlaybackOn, phase } = getPlaybackState(snapshot);
    const { controls } = getSceneType(snapshot.sceneId);
    const isThermal = controls === 'transport';
    const isTone = controls === 'choice';

    return (
        <Touchable
            isFocusPreferred
            accessibilityRole="button"
            accessibilityLabel={t(isPlaybackOn ? 'player.pause' : 'player.play')}
            accessibilityValue={isTone || isThermal ? { text: STATUS_LABELS[snapshot.status] } : undefined}
            accessibilityState={{ disabled: !canPlay }}
            disabled={!canPlay}
            onPress={() => onPlaying(!isPlaybackOn)}
            style={[
                styles.button,
                isThermal && styles.thermalButton,
                isTone && styles.toneButton,
                !canPlay && styles.disabled,
            ]}
        >
            <PlayPauseIcon
                phase={phase}
                size={20}
                color={isTone ? colors.accent : colors.ink}
                isMotionAllowed={isMotionAllowed}
            />
        </Touchable>
    );
};

export default PlayButton;
