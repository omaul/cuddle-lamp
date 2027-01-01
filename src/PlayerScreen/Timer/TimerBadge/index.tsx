import React from 'react';
import { Text } from 'react-native';
import { t } from '../../../i18n';
import Touchable from '../../../components/Touchable';
import { MAX_LABEL_SCALE } from '../../../theme';
import { formatDuration } from '../formatDuration';
import { formatRemainingSeconds } from '../formatRemainingSeconds';
import styles from './styles';

interface TimerBadgeProps {
    /** На сколько таймер поставлен, вместе с поправками. */
    timerSeconds: number;
    remainingSeconds: number;
    onPress: () => void;
}

/** Идущий таймер в плеере: сверху, на сколько поставлен, снизу остаток. Открывает экран таймера. */
const TimerBadge: React.FC<TimerBadgeProps> = ({ timerSeconds, remainingSeconds, onPress }) => {
    const time = formatRemainingSeconds(remainingSeconds);

    return (
        <Touchable
            accessibilityRole="button"
            accessibilityLabel={t('timer.accessibility', { value: time })}
            onPress={onPress}
            style={styles.badge}
        >
            <Text maxFontSizeMultiplier={MAX_LABEL_SCALE} style={styles.total}>
                {formatDuration(timerSeconds)}
            </Text>
            <Text maxFontSizeMultiplier={MAX_LABEL_SCALE} style={styles.time}>{time}</Text>
        </Touchable>
    );
};

export default TimerBadge;
