import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { t } from '../../../i18n';
import Choice from '../../../components/Choice';
import Field from '../../../components/Field';
import styles from './styles';

const MAX_TIMER_MINUTES = 1440;

interface CustomTimerProps {
    canPlay: boolean;
    onSelect: (seconds: number) => void;
}

/** Своя длительность таймера. Отдельный экран меню, чтобы поле не закрывала клавиатура. */
const CustomTimer: React.FC<CustomTimerProps> = ({ canPlay, onSelect }) => {
    const [minutesInput, setMinutesInput] = useState('');
    const minutes = Number(minutesInput);
    const isInputValid = minutes >= 1 && minutes <= MAX_TIMER_MINUTES;

    const handleSubmit = () => {
        if (canPlay && isInputValid) {
            onSelect(minutes * 60);
        }
    };

    return (
        <View style={styles.container}>
            <Field
                autoFocus
                accessibilityLabel={t('timer.custom.accessibility')}
                accessibilityHint={t('common.minutesRange', { max: MAX_TIMER_MINUTES })}
                inputMode="numeric"
                maxLength={4}
                editable={canPlay}
                value={minutesInput}
                onChangeText={value => setMinutesInput(/^\d*$/.test(value) ? value : '')}
                onSubmitEditing={handleSubmit}
                style={styles.input}
            />
            <Choice title={t('timer.set')} primary disabled={!canPlay || !isInputValid} onPress={handleSubmit} />
            {minutesInput.length > 0 && !isInputValid && (
                <Text accessibilityLiveRegion="polite" style={styles.hint}>
                    {t('common.minutesRange', { max: MAX_TIMER_MINUTES })}
                </Text>
            )}
        </View>
    );
};

export default CustomTimer;
