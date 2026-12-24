import React from 'react';
import { Text, View } from 'react-native';
import { t } from '../../i18n';
import Card from '../../components/Card';
import ListRow from '../../components/ListRow';
import ScrollArea from '../../components/ScrollArea';
import { getSceneTabIcon } from '../../components/SceneTabs';
import type { Scene } from '../../player/catalog';
import { colors } from '../../theme';
import styles from './styles';

interface MoreScenesProps {
    scenes: readonly Scene[];
    selectedId: string | null;
    isDisabled: boolean;
    error?: string;
    onSelect: (scene: Scene) => void;
}

/** Сцены, которым не хватило места на вкладках. */
const MoreScenes: React.FC<MoreScenesProps> = ({ scenes, selectedId, isDisabled, error, onSelect }) => {
    const renderScene = (scene: Scene, index: number) => {
        const isSelected = scene.id === selectedId;
        const SceneIcon = getSceneTabIcon(scene.id);

        return (
            <ListRow
                key={scene.id}
                title={scene.name}
                detail={scene.description}
                isSelected={isSelected}
                accessibilityHint={scene.description}
                accessibilityState={{ selected: isSelected, disabled: isDisabled }}
                disabled={isDisabled}
                onPress={() => onSelect(scene)}
                style={index > 0 && styles.divider}
                leading={
                    <SceneIcon
                        accessible={false}
                        color={isSelected ? colors.accent : colors.secondary}
                        style={styles.icon}
                    />
                }
                trailing={isSelected ? <Text style={styles.checkmark}>✓</Text> : null}
            />
        );
    };

    return (
        <View style={styles.page}>
            <Text accessibilityRole="header" style={styles.title}>{t('player.moreScenes')}</Text>
            {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <ScrollArea bounces={false} style={styles.scroll}>
                <Card>{scenes.map(renderScene)}</Card>
            </ScrollArea>
        </View>
    );
};

export default MoreScenes;
