import React from 'react';
import { Text, View } from 'react-native';
import { t } from '../../../i18n';
import Chevron from '../../../components/Chevron';
import Touchable from '../../../components/Touchable';
import { useLayout } from '../../../layout/LayoutProvider';
import type { PlayerSnapshot } from '../../../player/Player';
import { getTimerLabel } from '../formatRemainingSeconds';
import styles from './styles';

const TIMER_EXTENSION_MINUTES = 10;

interface TimerRowProps {
    snapshot: PlayerSnapshot;
    /** Без подложки, прямо поверх картинки. */
    isPlain: boolean;
    isExpanded: boolean;
    onOpen: () => void;
    onExtend: (seconds: number) => void;
}

/** Остаток таймера сна. Открывает панель таймера и продлевает отсчёт. */
const TimerRow: React.FC<TimerRowProps> = ({ snapshot, isPlain, isExpanded, onOpen, onExtend }) => {
    const { isLargeText } = useLayout();
    const { remainingSeconds, status } = snapshot;
    const isTimerOn = remainingSeconds !== null;
    const canExtend = status === 'playing' && remainingSeconds !== null && remainingSeconds > 0;
    const label = getTimerLabel(remainingSeconds);

    return (
        <View style={[styles.container, !isPlain && styles.card]}>
            <Touchable
                accessibilityRole="button"
                accessibilityLabel={t('timer.accessibility', { value: label })}
                accessibilityState={{ expanded: isExpanded }}
                onPress={onOpen}
                style={[styles.row, isPlain && styles.plainRow]}
            >
                <Text style={styles.title}>{isPlain && isLargeText ? t('timer.shortTitle') : t('timer.title')}</Text>
                <View style={styles.value}>
                    {(!isPlain || isTimerOn) && (
                        <Text style={[styles.label, isTimerOn && styles.accentText, isPlain && styles.plainLabel]}>
                            {label}
                        </Text>
                    )}
                    <Chevron direction={isExpanded ? 'down' : 'forward'} />
                </View>
            </Touchable>
            {(canExtend || isPlain) && (
                <Touchable
                    accessibilityRole="button"
                    accessibilityLabel={t('timer.extend.accessibility', { minutes: TIMER_EXTENSION_MINUTES })}
                    accessibilityElementsHidden={!canExtend}
                    importantForAccessibility={canExtend ? 'auto' : 'no-hide-descendants'}
                    disabled={!canExtend}
                    onPress={() => onExtend(TIMER_EXTENSION_MINUTES * 60)}
                    style={[styles.extend, !canExtend && styles.hidden]}
                >
                    <Text style={styles.accentText}>{t('timer.extend', { minutes: TIMER_EXTENSION_MINUTES })}</Text>
                </Touchable>
            )}
        </View>
    );
};

export default TimerRow;
