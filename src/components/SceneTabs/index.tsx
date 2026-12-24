import React from 'react';
import { Pressable, Text, View } from 'react-native';
import type { SvgProps } from 'react-native-svg';
import { t } from '../../i18n';
import type { Scene } from '../../player/catalog';
import { colors } from '../../theme';
import FocusIcon from './icons/focus.svg';
import MoreIcon from './icons/more.svg';
import MusicIcon from './icons/music.svg';
import RainIcon from './icons/rain.svg';
import RelaxIcon from './icons/relax.svg';
import SleepIcon from './icons/sleep.svg';
import ThermalIcon from './icons/thermal.svg';
import ToneIcon from './icons/tone.svg';
import TrainIcon from './icons/train.svg';
import styles from './styles';

export type SceneIcon = React.FC<SvgProps>;

interface SceneTabsProps {
    scenes: readonly Scene[];
    selectedId: string | null;
    hasMoreScenes: boolean;
    isMoreSelected: boolean;
    onSelect: (scene: Scene) => void;
    onMorePress: () => void;
}

const SCENE_ICONS: Readonly<Record<string, SceneIcon>> = {
    focus: FocusIcon,
    relax: RelaxIcon,
    sleep: SleepIcon,
    'evening-lamp': SleepIcon,
    rain: RainIcon,
    groove: MusicIcon,
    'night-train': TrainIcon,
    solfeggio: ToneIcon,
    'thermal-matter': ThermalIcon,
};

export const MAX_SCENE_TABS = 5;

export function getSceneTabIcon(sceneId: string): SceneIcon {
    return Object.hasOwn(SCENE_ICONS, sceneId) ? SCENE_ICONS[sceneId] : SCENE_ICONS.groove;
}

const SceneTabs: React.FC<SceneTabsProps> = ({
    scenes, selectedId, hasMoreScenes, isMoreSelected, onSelect, onMorePress,
}) => {
    const renderTab = (
        key: string,
        title: string,
        accessibilityLabel: string,
        Icon: SceneIcon,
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
            <Icon accessible={false} color={isSelected ? colors.accent : colors.secondary} style={styles.icon} />
            <Text numberOfLines={1} style={[styles.label, isSelected && styles.selectedLabel]}>{title}</Text>
        </Pressable>
    );

    return (
        <View accessibilityRole="tablist" accessibilityLabel={t('tabs.accessibility')} style={styles.bar}>
            {scenes.map(scene => renderTab(
                `scene-${scene.id}`,
                scene.shortName ?? scene.name,
                scene.name,
                getSceneTabIcon(scene.id),
                scene.id === selectedId,
                () => onSelect(scene),
            ))}
            {hasMoreScenes && renderTab('more', t('tabs.more'), t('tabs.more.accessibility'), MoreIcon, isMoreSelected, onMorePress)}
        </View>
    );
};

export default SceneTabs;
