import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { t } from '../../i18n';
import { useLayout } from '../../layout/LayoutProvider';
import { PAGE_PADDING } from '../../layout/metrics';
import { getInitialKnobs, getKnobChoice, type Scene } from '../../player/catalog';
import SceneArtwork from '../SceneVisual/SceneArtwork';
import ScrollArea from '../ScrollArea';
import Touchable from '../Touchable';
import { COLUMN_GAP, getHomeMetrics } from './getHomeMetrics';
import { getSceneBackground } from './getSceneBackground';
import SceneHero, { type SceneHeroProps } from './SceneHero';
import ScrollingHome, { type MiniPlayerOptions } from './ScrollingHome';
import styles from './styles';

const CONTENT_BOTTOM_PADDING = 24;

interface SessionHomeProps {
    header?: React.ReactNode;
    width: number;
    startInset: number;
    hero: Omit<SceneHeroProps, 'height'>;
    miniPlayer?: MiniPlayerOptions;
    scenes: readonly Scene[];
    localMinute: number;
    activeSceneId?: string | null;
    isBusy: boolean;
    isLoading: boolean;
    error?: string;
    onSelectScene: (scene: Scene) => void;
}

interface SceneTileArtworkProps {
    scene: Scene;
    localMinute: number;
}

const SceneTileArtwork = React.memo<SceneTileArtworkProps>(({ scene, localMinute }) => {
    const [size, setSize] = useState({ width: 0, height: 0 });
    const knobs = useMemo(() => getInitialKnobs(scene), [scene]);
    const frequencyChoices = scene.knobs?.find(knob => knob.id === 'frequency')?.choices;
    const frequencyHz = frequencyChoices ? getKnobChoice(frequencyChoices, knobs.frequency) : undefined;

    return (
        <View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={styles.sceneArtwork}
            onLayout={({ nativeEvent: { layout: { width, height } } }) => {
                setSize({ width, height });
            }}
        >
            {size.width > 0 && size.height > 0 && (
                <SceneArtwork
                    {...size}
                    sceneId={scene.id}
                    localMinute={localMinute}
                    isPlaying={false}
                    isMotionAllowed={false}
                    rms={0}
                    space={knobs.space ?? 0.5}
                    drive={knobs.drive ?? 0.32}
                    frequencyHz={frequencyHz}
                    trainSpeed={knobs.speed ?? 0.48}
                />
            )}
        </View>
    );
});

const SessionHome: React.FC<SessionHomeProps> = ({
    header,
    width,
    startInset,
    hero,
    miniPlayer,
    scenes,
    localMinute,
    activeSceneId,
    isBusy,
    isLoading,
    error,
    onSelectScene,
}) => {
    const layout = useLayout();
    const { kind, insets, isLandscape, isSpacious } = layout;
    const areActionsDisabled = isBusy || isLoading;
    const pagePadding = PAGE_PADDING[kind];
    const contentWidth = width - startInset - insets.right - 2 * pagePadding;
    const { heroWidth, heroHeight, hasFourColumns } = getHomeMetrics(layout, contentWidth);

    const sceneSections = (
        <View style={styles.sceneSections}>
            {(isLoading || error) && (
                <View style={styles.status}>
                    {isLoading && <Text accessibilityLiveRegion="polite" style={styles.secondary}>{t('home.loading')}</Text>}
                    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
                </View>
            )}
            <View style={styles.section}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>{t('home.scenes')}</Text>
                <View style={styles.sceneGrid}>
                    {scenes.map(scene => {
                        const isPlaying = scene.id === activeSceneId;
                        const backgroundColor = getSceneBackground(scene.id);
                        return (
                            <View key={scene.id} style={[styles.sceneColumn, hasFourColumns && styles.fourColumns]}>
                                <Touchable
                                    accessibilityRole="button"
                                    accessibilityLabel={scene.name}
                                    accessibilityHint={t('home.scene.hint')}
                                    accessibilityState={{ selected: isPlaying, disabled: areActionsDisabled }}
                                    disabled={areActionsDisabled}
                                    onPress={() => onSelectScene(scene)}
                                    style={[
                                        styles.sceneTile, isSpacious && styles.spaciousTile, hasFourColumns && styles.fourColumnsTile,
                                        { backgroundColor }, isPlaying && styles.activeTile,
                                    ]}
                                >
                                    <SceneTileArtwork {...{ scene, localMinute }} />
                                    <View style={styles.sceneCaption}>
                                        <Text style={styles.sceneLabel}>{scene.shortName ?? scene.name}</Text>
                                    </View>
                                </Touchable>
                            </View>
                        );
                    })}
                </View>
            </View>
        </View>
    );

    const contentPadding = {
        paddingTop: isSpacious ? 16 : 8,
        paddingRight: insets.right + pagePadding,
        paddingBottom: CONTENT_BOTTOM_PADDING + insets.bottom,
    };

    if (!isLandscape) {
        return (
            <View style={[styles.home, { paddingTop: insets.top }]}>
                <ScrollingHome
                    header={header}
                    hero={{ ...hero, height: heroHeight }}
                    miniPlayer={miniPlayer}
                    startInset={startInset}
                    contentStyle={[styles.content, isSpacious && styles.growing, contentPadding, { paddingLeft: startInset + pagePadding }]}
                >
                    {sceneSections}
                </ScrollingHome>
            </View>
        );
    }

    // Карточка стоит на месте, прокручиваются только сцены: управление звуком всегда на виду.
    return (
        <View style={[styles.home, { paddingTop: insets.top, paddingLeft: startInset + pagePadding }]}>
            {header && <View style={{ paddingTop: contentPadding.paddingTop, paddingRight: contentPadding.paddingRight }}>{header}</View>}
            <View style={[styles.columns, { gap: COLUMN_GAP[isSpacious ? 'regularLandscape' : 'compactLandscape'] }]}>
                <View
                    style={[isSpacious && styles.centered, {
                        width: heroWidth, paddingTop: contentPadding.paddingTop, paddingBottom: insets.bottom + 8,
                    }]}
                >
                    <SceneHero {...hero} height={heroHeight} />
                </View>
                <ScrollArea
                    alwaysBounceVertical
                    scrollIndicatorInsets={{ bottom: insets.bottom }}
                    style={styles.home}
                    contentContainerStyle={[isSpacious && styles.growing, isSpacious && styles.centered, contentPadding]}
                >
                    {sceneSections}
                </ScrollArea>
            </View>
        </View>
    );
};

export default SessionHome;
