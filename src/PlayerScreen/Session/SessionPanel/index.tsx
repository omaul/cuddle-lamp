import React from 'react';
import { Text, View } from 'react-native';
import { t } from '../../../i18n';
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
    const stageName = session.isEntering ? t('session.transition', { name: session.stageName }) : session.stageName;
    const isLastStage = session.stageIndex + 1 === session.stageCount;

    return (
        <Card isPadded>
            <View style={styles.status}>
                <Text accessibilityLiveRegion="polite" style={styles.stageName}>{stageName}</Text>
                <View accessible accessibilityLabel={t('session.untilStageEnd.accessibility', { time })} style={styles.stageTime}>
                    <Text style={styles.stageTimeLabel}>{t('session.untilStageEnd')}</Text>
                    <Text style={styles.stageCountdown}>{time}</Text>
                </View>
            </View>
            <View style={styles.actions}>
                <Choice
                    title={t(isPlaying ? 'session.pause' : 'session.resume')}
                    primary
                    disabled={!canPlay}
                    onPress={() => onPlaying(!isPlaying)}
                />
                <Choice
                    title={t('session.extend', { minutes: STAGE_EXTENSION_MINUTES })}
                    disabled={!canPlay}
                    onPress={() => onExtendStage(session, STAGE_EXTENSION_MINUTES * 60)}
                />
                <Choice
                    title={t(isLastStage ? 'session.toFinale' : 'session.next')}
                    disabled={!canPlay}
                    onPress={() => onNextStage(session)}
                />
                <Choice title={t('session.end')} disabled={!canPlay} onPress={() => onEndSession(session.id)} />
            </View>
        </Card>
    );
};

export default SessionPanel;
