import React from 'react';
import { Text, View } from 'react-native';
import type { SvgProps } from 'react-native-svg';
import { t } from '../../i18n';
import type { Insets } from '../../layout/types';
import type { Scene } from '../../player/catalog';
import { MAX_LABEL_SCALE, colors } from '../../theme';
import Touchable from '../Touchable';
import BrookIcon from './icons/brook.svg';
import FocusIcon from './icons/focus.svg';
import HomeIcon from './icons/home.svg';
import MoreIcon from './icons/more.svg';
import MusicIcon from './icons/music.svg';
import NoiseIcon from './icons/noise.svg';
import NotesIcon from './icons/notes.svg';
import RainIcon from './icons/rain.svg';
import RelaxIcon from './icons/relax.svg';
import ScenariosIcon from './icons/scenarios.svg';
import SettingsIcon from './icons/settings.svg';
import SleepIcon from './icons/sleep.svg';
import SurfIcon from './icons/surf.svg';
import ThermalIcon from './icons/thermal.svg';
import ToneIcon from './icons/tone.svg';
import TrainIcon from './icons/train.svg';
import RailScenes from './RailScenes';
import styles from './styles';

export type SceneIcon = React.FC<SvgProps>;

export interface RailOptions {
    width: number;
    insets: Insets;
    hasLabels: boolean;
    isHome: boolean;
    onHomePress: () => void;
    /** Без обработчика кнопки сценариев нет. */
    onScenariosPress?: () => void;
    onSettingsPress: () => void;
}

interface SceneTabsProps {
    scenes: readonly Scene[];
    selectedId: string | null;
    /** Сцены, которым не хватило места внизу. В боковой полосе прокручиваются все. */
    hasMoreScenes?: boolean;
    isMoreSelected?: boolean;
    onSelect: (scene: Scene) => void;
    onMorePress?: () => void;
    /** Боковая полоса вместо нижней панели. */
    rail?: RailOptions;
}

interface Tab {
    key: string;
    title: string;
    accessibilityLabel?: string;
    icon: SceneIcon;
    isSelected?: boolean;
    /** «Сценарии» и «Настройки» открывают окно, а не переключают экран. */
    isButton?: boolean;
    onPress: () => void;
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
    brook: BrookIcon,
    surf: SurfIcon,
    'pink-noise': NoiseIcon,
    'sparse-notes': NotesIcon,
};

export function getSceneTabIcon(sceneId: string): SceneIcon {
    return Object.hasOwn(SCENE_ICONS, sceneId) ? SCENE_ICONS[sceneId] : SCENE_ICONS.groove;
}

/** Переход между сценами: панель внизу в вертикальном окне и полоса сбоку в горизонтальном. */
const SceneTabs: React.FC<SceneTabsProps> = ({
    scenes, selectedId, hasMoreScenes = false, isMoreSelected = false, onSelect, onMorePress, rail,
}) => {
    const hasLabels = !rail || rail.hasLabels;

    const renderTab = ({ key, title, accessibilityLabel = title, icon: Icon, isSelected = false, isButton, onPress }: Tab) => (
        <Touchable
            key={key}
            isPinned={isSelected}
            accessibilityRole={isButton ? 'button' : 'tab'}
            accessibilityLabel={accessibilityLabel}
            accessibilityState={isButton ? undefined : { selected: isSelected }}
            onPress={onPress}
            style={[
                styles.tab,
                rail && styles.railTab,
                rail && !hasLabels && styles.iconTab,
                isSelected && styles.selectedTab,
            ]}
        >
            <Icon accessible={false} color={isSelected ? colors.accent : colors.secondary} style={styles.icon} />
            {hasLabels && (
                <Text
                    numberOfLines={rail ? 2 : 1}
                    maxFontSizeMultiplier={MAX_LABEL_SCALE}
                    style={[styles.label, isSelected && styles.selectedLabel]}
                >
                    {title}
                </Text>
            )}
        </Touchable>
    );

    const sceneTabs = scenes.map(scene => renderTab({
        key: `scene-${scene.id}`,
        title: scene.shortName ?? scene.name,
        accessibilityLabel: scene.name,
        icon: getSceneTabIcon(scene.id),
        isSelected: scene.id === selectedId,
        onPress: () => onSelect(scene),
    }));

    if (!rail) {
        return (
            <View accessibilityRole="tablist" accessibilityLabel={t('tabs.accessibility')} style={styles.bar}>
                {sceneTabs}
                {hasMoreScenes && onMorePress && renderTab({
                    key: 'more',
                    title: t('tabs.more'),
                    accessibilityLabel: t('tabs.more.accessibility'),
                    icon: MoreIcon,
                    isSelected: isMoreSelected,
                    onPress: onMorePress,
                })}
            </View>
        );
    }

    const { width, insets, isHome, onHomePress, onScenariosPress, onSettingsPress } = rail;
    return (
        <View
            accessibilityRole="tablist"
            accessibilityLabel={t('tabs.accessibility')}
            style={[styles.rail, {
                width: width + insets.left,
                paddingLeft: insets.left,
                paddingTop: insets.top,
                paddingBottom: insets.bottom,
            }]}
        >
            <View style={styles.railGroup}>
                {renderTab({ key: 'home', title: t('tabs.home'), icon: HomeIcon, isSelected: isHome, onPress: onHomePress })}
            </View>
            <View style={styles.railDivider} />
            <RailScenes>{sceneTabs}</RailScenes>
            <View style={styles.railDivider} />
            <View style={styles.railGroup}>
                {onScenariosPress && renderTab({
                    key: 'scenarios', title: t('scenarios.title'), icon: ScenariosIcon, isButton: true, onPress: onScenariosPress,
                })}
                {renderTab({ key: 'settings', title: t('settings.title'), icon: SettingsIcon, isButton: true, onPress: onSettingsPress })}
            </View>
        </View>
    );
};

export default SceneTabs;
