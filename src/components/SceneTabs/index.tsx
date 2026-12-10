import React from 'react';
import { Image, Pressable, Text, View, type ImageSourcePropType } from 'react-native';
import type { Scene } from '../../player/catalog';
import styles from './styles';

interface SceneTabsProps {
    scenes: readonly Scene[];
    selectedId: string | null;
    hasMoreScenes: boolean;
    isMoreSelected: boolean;
    onSelect: (scene: Scene) => void;
    onMorePress: () => void;
}

const SCENE_ICONS: Readonly<Record<string, ImageSourcePropType>> = {
    focus: require('./icons/focus.png'),
    relax: require('./icons/relax.png'),
    sleep: require('./icons/sleep.png'),
    'evening-lamp': require('./icons/sleep.png'),
    rain: require('./icons/rain.png'),
    groove: require('./icons/music.png'),
    'night-train': require('./icons/train.png'),
    solfeggio: require('./icons/tone.png'),
    'thermal-matter': require('./icons/thermal.png'),
};
const MORE_ICON: ImageSourcePropType = require('./icons/more.png');

export const MAX_SCENE_TABS = 5;

export function getSceneTabIcon(sceneId: string): ImageSourcePropType {
    return Object.hasOwn(SCENE_ICONS, sceneId) ? SCENE_ICONS[sceneId] : SCENE_ICONS.groove;
}

const SceneTabs: React.FC<SceneTabsProps> = ({
    scenes, selectedId, hasMoreScenes, isMoreSelected, onSelect, onMorePress,
}) => {
    const renderTab = (
        key: string,
        title: string,
        accessibilityLabel: string,
        icon: ImageSourcePropType,
        isSelected: boolean,
        onPress: () => void,
    ) => (
        <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityLabel={accessibilityLabel}
            accessibilityState={{ selected: isSelected }}
            onPress={onPress}
            style={({ pressed }) => [styles.tab, isSelected && styles.selectedTab, pressed && styles.pressed]}
        >
            <Image source={icon} accessible={false} style={[styles.icon, isSelected && styles.selectedIcon]} />
            <Text numberOfLines={1} style={[styles.label, isSelected && styles.selectedLabel]}>{title}</Text>
        </Pressable>
    );

    return (
        <View accessibilityRole="tablist" accessibilityLabel="Звуковые сцены" style={styles.bar}>
            {scenes.map(scene => renderTab(
                `scene-${scene.id}`,
                scene.shortName ?? scene.name,
                scene.name,
                getSceneTabIcon(scene.id),
                scene.id === selectedId,
                () => onSelect(scene),
            ))}
            {hasMoreScenes && renderTab('more', 'Ещё', 'Ещё сцены', MORE_ICON, isMoreSelected, onMorePress)}
        </View>
    );
};

export default SceneTabs;
