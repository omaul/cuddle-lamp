import React from 'react';
import { Switch, Text, View } from 'react-native';
import Chevron from '../../../components/Chevron';
import ListRow from '../../../components/ListRow';
import type { Panel } from '../../PanelSheet/usePanelSheet';
import styles from './styles';

interface SettingsPanelProps {
    isArtworkStatic: boolean;
    onArtworkStatic: (value: boolean) => void;
    isMoodMatrixEnabled: boolean;
    onMoodMatrix: (value: boolean) => void;
    hasAppIcons: boolean;
    hasTools: boolean;
    onOpen: (panel: Panel) => void;
}

const SettingsPanel: React.FC<SettingsPanelProps> = ({
    isArtworkStatic,
    onArtworkStatic,
    isMoodMatrixEnabled,
    onMoodMatrix,
    hasAppIcons,
    hasTools,
    onOpen,
}) => (
    <>
        <ListRow title="Порядок сцен" onPress={() => onOpen('sceneOrder')} />
        {hasAppIcons && <ListRow title="Иконка приложения" onPress={() => onOpen('appIcon')} />}
        <ListRow
            title="Матрица настроений"
            trailing={
                <Switch
                    accessibilityLabel="Матрица настроений"
                    accessibilityHint="Заменяет шар на главном экране"
                    value={isMoodMatrixEnabled}
                    onValueChange={onMoodMatrix}
                />
            }
        />
        <ListRow
            title="Статичный облик"
            trailing={
                <Switch accessibilityLabel="Статичный облик" value={isArtworkStatic} onValueChange={onArtworkStatic} />
            }
        />
        {hasTools && (
            <ListRow
                title="DEV"
                accessibilityLabel="DEV, инструменты разработки"
                onPress={() => onOpen('tools')}
                style={styles.tools}
                trailing={
                    <View style={styles.toolsValue}>
                        <Text style={styles.toolsLabel}>Инструменты разработки</Text>
                        <Chevron direction="forward" />
                    </View>
                }
            />
        )}
    </>
);

export default SettingsPanel;
