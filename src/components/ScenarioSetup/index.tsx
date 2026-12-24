import React, { useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { t } from '../../i18n';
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
                    <Text style={styles.label}>{t('scenarioSetup.duration')}</Text>
                    <View style={styles.choices}>
                        {EVENING_DURATIONS.map(value => (
                            <Choice
                                key={value}
                                title={t('common.minutes', { minutes: value })}
                                selected={minutes === value}
                                disabled={isStarting}
                                onPress={() => setMinutes(value)}
                            />
                        ))}
                    </View>
                    <Text style={styles.label}>{t('scenarioSetup.finale')}</Text>
                    <View style={styles.choices}>
                        <Choice title={t('scenarioSetup.finale.silence')} selected={finale === 'silence'} disabled={isStarting} onPress={() => setFinale('silence')} />
                        <Choice title={t('scene.sleep.name')} selected={finale === 'sleep'} disabled={isStarting} onPress={() => setFinale('sleep')} />
                    </View>
                </>
            ) : (
                <>
                    <View style={styles.durations}>
                        <View style={styles.field}>
                            <Text style={styles.label}>{t('scenarioSetup.work')}</Text>
                            <TextInput
                                accessibilityLabel={t('scenarioSetup.work.accessibility')}
                                editable={!isStarting}
                                inputMode="numeric"
                                maxLength={4}
                                onChangeText={value => setWorkInput(value.replace(/\D/g, ''))}
                                style={styles.input}
                                value={workInput}
                            />
                        </View>
                        <View style={styles.field}>
                            <Text style={styles.label}>{t('scenarioSetup.break')}</Text>
                            <TextInput
                                accessibilityLabel={t('scenarioSetup.break.accessibility')}
                                editable={!isStarting}
                                inputMode="numeric"
                                maxLength={4}
                                onChangeText={value => setBreakInput(value.replace(/\D/g, ''))}
                                style={styles.input}
                                value={breakInput}
                            />
                        </View>
                    </View>
                    {!hasValidDurations && <Text style={styles.label}>{t('common.minutesRange', { max: MAX_SESSION_MINUTES })}</Text>}
                </>
            )}
            {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <Choice
                title={t(isStarting ? 'scenarioSetup.starting' : 'scenarioSetup.start')}
                primary
                disabled={!canStart || isStarting || (kind === 'focus' && !hasValidDurations)}
                onPress={() => void handleStart()}
            />
        </View>
    );
};

export default ScenarioSetup;
