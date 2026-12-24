import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import Choice from '../../../components/Choice';
import { colors } from '../../../theme';
import styles from './styles';

const MAX_TIMER_MINUTES = 1440;
const TIMERS = [
    { title: 'Выкл.', seconds: null },
    { title: '15 мин', seconds: 900 },
    { title: '30 мин', seconds: 1800 },
    { title: '60 мин', seconds: 3600 },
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
                    accessibilityLabel="Длительность таймера в минутах"
                    accessibilityHint={`От 1 до ${MAX_TIMER_MINUTES} минут`}
                    placeholder="Свои минуты"
                    placeholderTextColor={colors.secondary}
                    inputMode="numeric"
                    maxLength={4}
                    editable={canPlay}
                    value={minutesInput}
                    onChangeText={value => setMinutesInput(/^\d*$/.test(value) ? value : '')}
                    onSubmitEditing={handleSubmit}
                    style={styles.timerInput}
                />
                <Choice title="Установить" primary disabled={!canPlay || !isInputValid} onPress={handleSubmit} />
                {minutesInput.length > 0 && !isInputValid && (
                    <Text accessibilityLiveRegion="polite" style={styles.timerInputHint}>
                        От 1 до {MAX_TIMER_MINUTES} минут
                    </Text>
                )}
            </View>
        </>
    );
};

export default TimerPanel;
