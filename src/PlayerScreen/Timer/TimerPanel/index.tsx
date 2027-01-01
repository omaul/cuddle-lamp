import React from 'react';
import { Text, View } from 'react-native';
import { t } from '../../../i18n';
import Choice from '../../../components/Choice';
import Touchable from '../../../components/Touchable';
import { MAX_LABEL_SCALE } from '../../../theme';
import TimerInput from '../TimerInput';
import { formatDuration } from '../formatDuration';
import { formatRemainingSeconds } from '../formatRemainingSeconds';
import styles from './styles';

const DEFAULT_SECONDS = 30 * 60;
const STEP_MINUTES = 5;
const STEP_SECONDS = STEP_MINUTES * 60;

interface TimerPanelProps {
    canPlay: boolean;
    /** На сколько поставлен таймер, вместе с поправками. null — выключен. */
    timerSeconds: number | null;
    remainingSeconds: number | null;
    lastTimerSeconds?: number;
    onSelect: (seconds: number | null) => void;
    /** Продлевает или сокращает идущий таймер. */
    onAdjust: (seconds: number) => void;
}

/** Экран таймера. Выключен — выбор времени, идёт — остаток и управление им. */
const TimerPanel: React.FC<TimerPanelProps> = ({
    canPlay, timerSeconds, remainingSeconds, lastTimerSeconds = DEFAULT_SECONDS, onSelect, onAdjust,
}) => {
    const renderStep = (direction: 1 | -1, isDisabled: boolean) => (
        <Touchable
            accessibilityRole="button"
            accessibilityLabel={t(direction > 0 ? 'timer.extend.accessibility' : 'timer.reduce.accessibility', { minutes: STEP_MINUTES })}
            accessibilityState={{ disabled: isDisabled }}
            disabled={isDisabled}
            onPress={() => onAdjust(direction * STEP_SECONDS)}
            style={[styles.step, isDisabled && styles.disabled]}
        >
            <View style={styles.stepLine} />
            {direction > 0 && <View style={[styles.stepLine, styles.verticalStepLine]} />}
        </Touchable>
    );

    return (
        <View style={styles.container}>
            {timerSeconds === null || remainingSeconds === null ? (
                <TimerInput canPlay={canPlay} initialSeconds={lastTimerSeconds} onSelect={onSelect} />
            ) : (
                <>
                    <View style={styles.running}>
                        <View style={styles.above}>
                            <Text maxFontSizeMultiplier={MAX_LABEL_SCALE} style={styles.total}>{formatDuration(timerSeconds)}</Text>
                        </View>
                        <View style={styles.controls}>
                            {renderStep(-1, !canPlay || remainingSeconds <= STEP_SECONDS)}
                            <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_LABEL_SCALE} style={styles.time}>
                                {formatRemainingSeconds(remainingSeconds)}
                            </Text>
                            {renderStep(1, !canPlay)}
                        </View>
                        <View style={styles.below} />
                    </View>
                    <Choice title={t('timer.turnOff')} disabled={!canPlay} onPress={() => onSelect(null)} />
                </>
            )}
        </View>
    );
};

export default TimerPanel;
