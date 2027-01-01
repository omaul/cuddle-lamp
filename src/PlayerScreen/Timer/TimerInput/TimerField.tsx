import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { t } from '../../../i18n';
import Choice from '../../../components/Choice';
import Field from '../../../components/Field';
import styles from './styles';
import type { TimerInputProps } from './types';

const MAX_TIMER_MINUTES = 24 * 60;

/** Длительность с клавиатуры: на Mac набрать быстрее, чем крутить колесо. */
const TimerField: React.FC<TimerInputProps> = ({ canPlay, initialSeconds, onSelect }) => {
    const initialMinutes = Math.round(initialSeconds / 60);
    const [hours, setHours] = useState(String(Math.floor(initialMinutes / 60)));
    const [minutes, setMinutes] = useState(String(initialMinutes % 60));
    // Минут можно набрать и больше 59: «90» — это полтора часа.
    const total = Number(hours) * 60 + Number(minutes);
    const canSubmit = canPlay && total >= 1 && total <= MAX_TIMER_MINUTES;

    const handleSubmit = () => {
        if (canSubmit) onSelect(total * 60);
    };

    const renderField = (label: string, value: string, onChange: (value: string) => void, autoFocus: boolean) => (
        <View style={styles.field}>
            <Text style={styles.label}>{label}</Text>
            <Field
                autoFocus={autoFocus}
                // Прошлое время выделено: его можно подтвердить клавишей Enter или сразу набрать другое.
                selectTextOnFocus
                accessibilityLabel={label}
                inputMode="numeric"
                maxLength={2}
                editable={canPlay}
                value={value}
                onChangeText={text => { if (/^\d*$/.test(text)) onChange(text); }}
                onSubmitEditing={handleSubmit}
            />
        </View>
    );

    return (
        <>
            <View style={styles.fields}>
                {renderField(t('timer.hours'), hours, setHours, false)}
                {renderField(t('timer.minutes'), minutes, setMinutes, true)}
            </View>
            <Choice title={t('timer.set')} primary disabled={!canSubmit} onPress={handleSubmit} />
        </>
    );
};

export default TimerField;
