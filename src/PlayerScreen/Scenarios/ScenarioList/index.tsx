import React from 'react';
import { View } from 'react-native';
import { t } from '../../../i18n';
import ListRow from '../../../components/ListRow';
import { SCENARIO_TITLES, type ScenarioKind } from '../../../player/sessions';
import styles from './styles';

const SCENARIOS: readonly { kind: ScenarioKind; detail: string }[] = [
    { kind: 'evening', detail: t('scenario.evening.detail') },
    { kind: 'focus', detail: t('scenario.focus.detail') },
];

interface ScenarioListProps {
    onSelect: (kind: ScenarioKind) => void;
}

const ScenarioList: React.FC<ScenarioListProps> = ({ onSelect }) => (
    <View style={styles.list}>
        {SCENARIOS.map(({ kind, detail }) => (
            <ListRow
                key={kind}
                title={SCENARIO_TITLES[kind]}
                detail={detail}
                accessibilityHint={detail}
                onPress={() => onSelect(kind)}
                style={styles.row}
            />
        ))}
    </View>
);

export default ScenarioList;
