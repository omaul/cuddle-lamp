import React from 'react';
import { Text, View } from 'react-native';
import { t } from '../../../i18n';
import Choice from '../../../components/Choice';
import Touchable from '../../../components/Touchable';
import { formatRemainingSeconds } from '../formatRemainingSeconds';
import styles from './styles';

const TIMER_EXTENSION_MINUTES = 10;
const TIMERS = [
    { title: t('timer.option.off'), seconds: null },
    { title: t('common.minutes', { minutes: 15 }), seconds: 900 },
    { title: t('common.minutes', { minutes: 30 }), seconds: 1800 },
    { title: t('common.minutes', { minutes: 60 }), seconds: 3600 },
];

interface TimerMenuProps {
    canPlay: boolean;
    /** На сколько поставлен таймер, вместе с продлениями. null — выключен. */
    timerSeconds: number | null;
    remainingSeconds: number | null;
    onSelect: (seconds: number | null) => void;
    onExtend: (seconds: number) => void;
    onCustom: () => void;
}

/** Таймер сна в меню: остаток, продление и выбор длительности. */
const TimerMenu: React.FC<TimerMenuProps> = ({ canPlay, timerSeconds, remainingSeconds, onSelect, onExtend, onCustom }) => (
    <View style={styles.container}>
        <View style={styles.heading}>
            <Text accessibilityRole="header" style={styles.title}>{t('timer.title')}</Text>
            {remainingSeconds !== null && (
                <>
                    <Text style={styles.time}>{formatRemainingSeconds(remainingSeconds)}</Text>
                    <Touchable
                        accessibilityRole="button"
                        accessibilityLabel={t('timer.extend.accessibility', { minutes: TIMER_EXTENSION_MINUTES })}
                        accessibilityState={{ disabled: !canPlay }}
                        disabled={!canPlay}
                        onPress={() => onExtend(TIMER_EXTENSION_MINUTES * 60)}
                        style={styles.extend}
                    >
                        <Text style={styles.extendLabel}>{t('timer.extend', { minutes: TIMER_EXTENSION_MINUTES })}</Text>
                    </Touchable>
                </>
            )}
        </View>
        <View style={styles.choices}>
            {TIMERS.map(({ title, seconds }) => (
                <Choice
                    key={title}
                    title={title}
                    selected={seconds === timerSeconds}
                    disabled={!canPlay}
                    onPress={() => onSelect(seconds)}
                />
            ))}
            <Choice
                title={t('timer.custom')}
                selected={TIMERS.every(({ seconds }) => seconds !== timerSeconds)}
                disabled={!canPlay}
                onPress={onCustom}
            />
        </View>
    </View>
);

export default TimerMenu;
