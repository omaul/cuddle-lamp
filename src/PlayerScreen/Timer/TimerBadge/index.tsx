import React from 'react';
import { Text } from 'react-native';
import { t } from '../../../i18n';
import Touchable from '../../../components/Touchable';
import { MAX_LABEL_SCALE } from '../../../theme';
import { formatRemainingSeconds } from '../formatRemainingSeconds';
import styles from './styles';

interface TimerBadgeProps {
    /** На сколько таймер поставлен, вместе с продлениями. */
    timerSeconds: number;
    remainingSeconds: number;
    onPress: () => void;
}

/** Идущий таймер в плеере: сверху, на сколько поставлен, снизу остаток. Открывает меню, где таймер настраивают. */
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
                {t('common.minutes', { minutes: Math.ceil(timerSeconds / 60) })}
            </Text>
            <Text maxFontSizeMultiplier={MAX_LABEL_SCALE} style={styles.time}>{time}</Text>
        </Touchable>
    );
};

export default TimerBadge;
