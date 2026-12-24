import React from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { t } from '../../../i18n';
import Chevron from '../../../components/Chevron';
import type { PlayerSnapshot } from '../../../player/Player';
import { isToneScene } from '../../lib/sceneKind';
import { getTimerLabel } from '../formatRemainingSeconds';
import styles from './styles';

const TIMER_EXTENSION_MINUTES = 10;
const LARGE_FONT_SCALE = 1.35;

interface TimerRowProps {
    snapshot: PlayerSnapshot;
    isExpanded: boolean;
    onOpen: () => void;
    onExtend: (seconds: number) => void;
}

/** Остаток таймера сна. Открывает панель таймера и продлевает отсчёт. */
const TimerRow: React.FC<TimerRowProps> = ({ snapshot, isExpanded, onOpen, onExtend }) => {
    const { fontScale } = useWindowDimensions();
    const { remainingSeconds, sceneId, status } = snapshot;
    const isTone = isToneScene(sceneId);
    const isTimerOn = remainingSeconds !== null;
    const canExtend = status === 'playing' && remainingSeconds !== null && remainingSeconds > 0;
    const label = getTimerLabel(remainingSeconds);

    return (
        <View style={[styles.container, !isTone && styles.card]}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('timer.accessibility', { value: label })}
                accessibilityState={{ expanded: isExpanded }}
                onPress={onOpen}
                style={[styles.row, isTone && styles.toneRow]}
            >
                <Text style={styles.title}>{isTone && fontScale > LARGE_FONT_SCALE ? t('timer.shortTitle') : t('timer.title')}</Text>
                <View style={styles.value}>
                    {(!isTone || isTimerOn) && (
                        <Text style={[styles.label, isTimerOn && styles.accentText, isTone && styles.toneLabel]}>
                            {label}
                        </Text>
                    )}
                    <Chevron direction="forward" />
                </View>
            </Pressable>
            {(canExtend || isTone) && (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('timer.extend.accessibility', { minutes: TIMER_EXTENSION_MINUTES })}
                    accessibilityElementsHidden={!canExtend}
                    importantForAccessibility={canExtend ? 'auto' : 'no-hide-descendants'}
                    disabled={!canExtend}
                    onPress={() => onExtend(TIMER_EXTENSION_MINUTES * 60)}
                    style={({ pressed }) => [styles.extend, pressed && styles.pressed, !canExtend && styles.hidden]}
                >
                    <Text style={styles.accentText}>{t('timer.extend', { minutes: TIMER_EXTENSION_MINUTES })}</Text>
                </Pressable>
            )}
        </View>
    );
};

export default TimerRow;
