import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { t } from '../../../i18n';
import Choice from '../../../components/Choice';
import { colors } from '../../../theme';
import styles from './styles';

const MAX_TIMER_MINUTES = 1440;
const TIMERS = [
    { title: t('timer.option.off'), seconds: null },
    { title: t('common.minutes', { minutes: 15 }), seconds: 900 },
    { title: t('common.minutes', { minutes: 30 }), seconds: 1800 },
    { title: t('common.minutes', { minutes: 60 }), seconds: 3600 },
];

interface TimerPanelProps {
    canPlay: boolean;
    isTimerOff: boolean;
    onSelect: (seconds: number | null) => void;
}

const TimerPanel: React.FC<TimerPanelProps> = ({ canPlay, isTimerOff, onSelect }) => {
    const [minutesInput, setMinutesInput] = useState('');
    const minutes = Number(minutesInput);
    const isInputValid = minutes >= 1 && minutes <= MAX_TIMER_MINUTES;

    const handleSubmit = () => {
        if (canPlay && isInputValid) {
            onSelect(minutes * 60);
        }
    };

    return (
        <>
            <View style={styles.choices}>
                {TIMERS.map(({ title, seconds }) => (
                    <Choice
                        key={title}
                        title={title}
                        selected={seconds === null && isTimerOff}
                        disabled={!canPlay}
                        onPress={() => onSelect(seconds)}
                    />
                ))}
            </View>
            <View style={styles.customTimer}>
                <TextInput
                    accessibilityLabel={t('timer.custom.accessibility')}
                    accessibilityHint={t('common.minutesRange', { max: MAX_TIMER_MINUTES })}
                    placeholder={t('timer.custom')}
                    placeholderTextColor={colors.secondary}
                    inputMode="numeric"
                    maxLength={4}
                    editable={canPlay}
                    value={minutesInput}
                    onChangeText={value => setMinutesInput(/^\d*$/.test(value) ? value : '')}
                    onSubmitEditing={handleSubmit}
                    style={styles.timerInput}
                />
                <Choice
                    title={t('timer.set')}
                    primary
                    disabled={!canPlay || !isInputValid}
                    onPress={handleSubmit}
                />
                {minutesInput.length > 0 && !isInputValid && (
                    <Text accessibilityLiveRegion="polite" style={styles.timerInputHint}>
                        {t('common.minutesRange', { max: MAX_TIMER_MINUTES })}
                    </Text>
                )}
            </View>
        </>
    );
};

export default TimerPanel;
