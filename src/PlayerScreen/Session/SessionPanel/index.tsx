import React from 'react';
import { Text, View } from 'react-native';
import Card from '../../../components/Card';
import Choice from '../../../components/Choice';
import type { PlayerSnapshot, SessionStageId } from '../../../player/Player';
import { STAGE_EXTENSION_MINUTES } from '../../../player/sessions';
import { formatRemainingSeconds } from '../../Timer/formatRemainingSeconds';
import styles from './styles';

interface SessionPanelProps {
    session: NonNullable<PlayerSnapshot['session']>;
    isPlaying: boolean;
    canPlay: boolean;
    onPlaying: (isPlaying: boolean) => void;
    onExtendStage: (stage: SessionStageId, seconds: number) => void;
    onNextStage: (stage: SessionStageId) => void;
    onEndSession: (id: number) => void;
}

/** Текущий этап сеанса, его отсчёт и команды. */
const SessionPanel: React.FC<SessionPanelProps> = ({
    session,
    isPlaying,
    canPlay,
    onPlaying,
    onExtendStage,
    onNextStage,
    onEndSession,
}) => {
    const time = formatRemainingSeconds(session.remainingSeconds);
    const stageName = session.isEntering ? `Переход · ${session.stageName}` : session.stageName;
    const isLastStage = session.stageIndex + 1 === session.stageCount;

    return (
        <Card isPadded>
            <View style={styles.status}>
                <Text accessibilityLiveRegion="polite" style={styles.stageName}>{stageName}</Text>
                <View accessible accessibilityLabel={`До конца этапа ${time}`} style={styles.stageTime}>
                    <Text style={styles.stageTimeLabel}>До конца этапа</Text>
                    <Text style={styles.stageCountdown}>{time}</Text>
                </View>
            </View>
            <View style={styles.actions}>
                <Choice
                    title={isPlaying ? 'Пауза' : 'Продолжить'}
                    primary
                    disabled={!canPlay}
                    onPress={() => onPlaying(!isPlaying)}
                />
                <Choice
                    title={`Продлить +${STAGE_EXTENSION_MINUTES} мин`}
                    disabled={!canPlay}
                    onPress={() => onExtendStage(session, STAGE_EXTENSION_MINUTES * 60)}
                />
                <Choice
                    title={isLastStage ? 'К финалу' : 'Дальше'}
                    disabled={!canPlay}
                    onPress={() => onNextStage(session)}
                />
                <Choice title="Закончить" disabled={!canPlay} onPress={() => onEndSession(session.id)} />
            </View>
        </Card>
    );
};

export default SessionPanel;
