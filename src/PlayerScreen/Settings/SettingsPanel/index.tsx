import React from 'react';
import { Text, View } from 'react-native';
import { t } from '../../../i18n';
import Chevron from '../../../components/Chevron';
import ListRow from '../../../components/ListRow';
import Toggle from '../../../components/Toggle';
import type { Panel } from '../../PanelSheet/getPanelShell';
import styles from './styles';

interface SettingsPanelProps {
    isArtworkStatic: boolean;
    onArtworkStatic: (value: boolean) => void;
    hasAppIcons: boolean;
    hasTools: boolean;
    onOpen: (panel: Panel) => void;
}

const SettingsPanel: React.FC<SettingsPanelProps> = ({
    isArtworkStatic,
    onArtworkStatic,
    hasAppIcons,
    hasTools,
    onOpen,
}) => (
    <>
        <ListRow title={t('sceneOrder.title')} onPress={() => onOpen('sceneOrder')} />
        {hasAppIcons && <ListRow title={t('appIcon.title')} onPress={() => onOpen('appIcon')} />}
        <ListRow
            title={t('settings.staticArtwork')}
            trailing={
                <Toggle
                    accessibilityLabel={t('settings.staticArtwork')}
                    value={isArtworkStatic}
                    onChange={onArtworkStatic}
                />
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
