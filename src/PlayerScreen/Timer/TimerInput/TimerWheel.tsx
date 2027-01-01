import React, { useState } from 'react';
import { View } from 'react-native';
import { t } from '../../../i18n';
import Choice from '../../../components/Choice';
import Wheel from '../../../components/Wheel';
import styles from './styles';
import type { TimerInputProps } from './types';

const MINUTE_STEP = 5;
const HOURS = Array.from({ length: 24 }, (_, hours) => t('common.hours', { hours }));
const MINUTES = Array.from({ length: 60 / MINUTE_STEP }, (_, index) => t('common.minutes', { minutes: index * MINUTE_STEP }));

/** Длительность двумя колёсами: часы и минуты. */
const TimerWheel: React.FC<TimerInputProps> = ({ canPlay, initialSeconds, onSelect }) => {
    const initialMinutes = Math.floor(initialSeconds / 60);
    const [hours, setHours] = useState(Math.floor(initialMinutes / 60));
    const [minuteIndex, setMinuteIndex] = useState(Math.floor((initialMinutes % 60) / MINUTE_STEP));
    const seconds = (hours * 60 + minuteIndex * MINUTE_STEP) * 60;

    return (
        <>
            <View style={styles.wheels}>
                <View pointerEvents="none" style={styles.selection} />
                <Wheel label={t('timer.hours')} items={HOURS} initialIndex={hours} onChange={setHours} />
                <Wheel label={t('timer.minutes')} items={MINUTES} initialIndex={minuteIndex} onChange={setMinuteIndex} />
            </View>
            <Choice title={t('timer.set')} primary disabled={!canPlay || seconds === 0} onPress={() => onSelect(seconds)} />
        </>
    );
};

export default TimerWheel;
