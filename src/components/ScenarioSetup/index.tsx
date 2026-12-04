import React, { useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import {
    EVENING_DURATIONS,
    DEFAULT_EVENING_SESSION,
    DEFAULT_FOCUS_SESSION,
    MAX_SESSION_MINUTES,
    isSessionMinutes,
    type EveningDuration,
    type ScenarioKind,
    type SessionOptions,
} from '../../player/sessions';
import Choice from '../Choice';
import styles from './styles';

interface ScenarioSetupProps {
    kind: ScenarioKind;
    canStart: boolean;
    error?: string;
    onStart: (options: SessionOptions) => Promise<boolean>;
    onStarted: () => void;
}

const ScenarioSetup: React.FC<ScenarioSetupProps> = ({ kind, canStart, error, onStart, onStarted }) => {
    const [minutes, setMinutes] = useState<EveningDuration>(DEFAULT_EVENING_SESSION.minutes);
    const [finale, setFinale] = useState<'silence' | 'sleep'>(DEFAULT_EVENING_SESSION.finale);
    const [workInput, setWorkInput] = useState(String(DEFAULT_FOCUS_SESSION.workMinutes));
    const [breakInput, setBreakInput] = useState(String(DEFAULT_FOCUS_SESSION.breakMinutes));
    const [isStarting, setIsStarting] = useState(false);
    const starting = useRef(false);
    const workMinutes = Number(workInput);
    const breakMinutes = Number(breakInput);
    const hasValidDurations = isSessionMinutes(workMinutes) && isSessionMinutes(breakMinutes);

    const handleStart = async () => {
        if (!canStart || starting.current || (kind === 'focus' && !hasValidDurations)) {
            return;
        }
        starting.current = true;
        setIsStarting(true);
        try {
            const didStart = await onStart(kind === 'evening'
                ? { kind, minutes, finale }
                : { kind, workMinutes, breakMinutes });
            if (didStart) {
                onStarted();
            }
        } finally {
            starting.current = false;
            setIsStarting(false);
        }
    };

    return (
        <View style={styles.content}>
            {kind === 'evening' ? (
                <>
                    <Text style={styles.label}>Длительность</Text>
                    <View style={styles.choices}>
                        {EVENING_DURATIONS.map(value => (
                            <Choice
                                key={value}
                                title={`${value} мин`}
                                selected={minutes === value}
                                disabled={isStarting}
                                onPress={() => setMinutes(value)}
                            />
                        ))}
                    </View>
                    <Text style={styles.label}>После сценария</Text>
                    <View style={styles.choices}>
                        <Choice title="Тишина" selected={finale === 'silence'} disabled={isStarting} onPress={() => setFinale('silence')} />
                        <Choice title="Сон" selected={finale === 'sleep'} disabled={isStarting} onPress={() => setFinale('sleep')} />
                    </View>
                </>
            ) : (
                <>
                    <View style={styles.durations}>
                        <View style={styles.field}>
                            <Text style={styles.label}>Работа, мин</Text>
                            <TextInput
                                accessibilityLabel="Длительность каждого рабочего блока в минутах"
                                editable={!isStarting}
                                inputMode="numeric"
                                maxLength={4}
                                onChangeText={value => setWorkInput(value.replace(/\D/g, ''))}
                                style={styles.input}
                                value={workInput}
                            />
                        </View>
                        <View style={styles.field}>
                            <Text style={styles.label}>Перерыв, мин</Text>
                            <TextInput
                                accessibilityLabel="Длительность перерыва в минутах"
                                editable={!isStarting}
                                inputMode="numeric"
                                maxLength={4}
                                onChangeText={value => setBreakInput(value.replace(/\D/g, ''))}
                                style={styles.input}
                                value={breakInput}
                            />
                        </View>
                    </View>
                    {!hasValidDurations && <Text style={styles.label}>От 1 до {MAX_SESSION_MINUTES} минут</Text>}
                </>
            )}
            {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <Choice
                title={isStarting ? 'Запуск…' : 'Запустить'}
                primary
                disabled={!canStart || isStarting || (kind === 'focus' && !hasValidDurations)}
                onPress={() => void handleStart()}
            />
        </View>
    );
};

export default ScenarioSetup;
