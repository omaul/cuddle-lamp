import React from 'react';
import { Text } from 'react-native';
import Card from '../../../components/Card';
import type { SessionResult as Result } from '../../../player/Player';
import { getSessionResultLabel } from '../getSessionResultLabel';
import styles from './styles';

interface SessionResultProps {
    result: Result;
}

/** Чем закончился сеанс. */
const SessionResult: React.FC<SessionResultProps> = ({ result }) => (
    <Card isPadded>
        <Text accessibilityLiveRegion="polite" style={styles.label}>{getSessionResultLabel(result)}</Text>
    </Card>
);

export default SessionResult;
