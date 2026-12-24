import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut } from 'react-native-reanimated';
import { t } from '../../i18n';
import { useLayout } from '../../layout/LayoutProvider';
import { PAGE_PADDING } from '../../layout/metrics';
import { getInitialKnobs, getKnobChoice, type Scene } from '../../player/catalog';
import MoodMatrix from '../MoodMatrix';
import MoodSphere from '../MoodSphere';
import { MOODS } from '../MoodSphere/moods';
import { getSceneTabIcon } from '../SceneTabs';
import SceneArtwork from '../SceneVisual/SceneArtwork';
import ScrollArea from '../ScrollArea';
import Touchable from '../Touchable';
import { colors } from '../../theme';
import { getHomeMetrics } from './getHomeMetrics';
import styles from './styles';

const RECOMMENDATION_DELAY_MS = 1500;
const CONTENT_BOTTOM_PADDING = 24;
// Запас снизу, чтобы в конце прокрутки плавающая плашка не закрывала последние кнопки.
const FOOTER_SPACE = 68;
const FOOTER_ROW_PADDING = 12;
const RECOMMENDATION_ENTER = FadeIn.duration(420).easing(Easing.out(Easing.quad));
const RECOMMENDATION_EXIT = FadeOut.duration(140);
const FOOTER_ENTER = FadeIn.duration(280).easing(Easing.out(Easing.quad));
const FOOTER_EXIT = FadeOut.duration(180);
type MoodPhase = 'intro' | 'rotating' | 'settling' | 'recommendation';
const SCENE_TILE_BACKGROUNDS: Readonly<Record<string, string>> = {
    focus: '#302b21',
    relax: '#332624',
    sleep: '#202737',
    'night-train': '#212d34',
    rain: '#20322e',
    groove: '#35291f',
    solfeggio: '#302730',
};

export interface HomeShortcut {
    title: string;
    iconId: string;
    disabled?: boolean;
    onPress: () => void;
}

interface SessionHomeProps {
    header?: React.ReactNode;
    width: number;
    startInset: number;
    scenes: readonly Scene[];
    localMinute: number;
    moodIndex?: number;
    isMoodMatrixEnabled: boolean;
    recommendation?: string;
    canPlayRecommendation: boolean;
    activeSceneId?: string | null;
    shortcuts: readonly HomeShortcut[];
    isBusy: boolean;
    isLoading: boolean;
    isMotionAllowed: boolean;
    error?: string;
    footer?: React.ReactNode;
    onChangeMood: (index: number) => void;
    onPlayRecommendation: () => void;
    onSelectScene: (scene: Scene) => void;
    onConfigureScenarios: () => void;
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
    scenes,
    localMinute,
    moodIndex,
    isMoodMatrixEnabled,
    recommendation,
    canPlayRecommendation,
    activeSceneId,
    shortcuts,
    isBusy,
    isLoading,
    isMotionAllowed,
    error,
    footer,
    onChangeMood,
    onPlayRecommendation,
    onSelectScene,
    onConfigureScenarios,
}) => {
    const layout = useLayout();
    const { kind, insets, isLandscape, isSpacious } = layout;
    const [moodPhase, setMoodPhase] = useState<MoodPhase>(moodIndex === undefined ? 'intro' : 'settling');
    const [isAdjustingMood, setIsAdjustingMood] = useState(false);

    const handleRotationStart = useCallback((index: number) => {
        setMoodPhase('rotating');
        onChangeMood(index);
    }, [onChangeMood]);
    const handleRotationEnd = useCallback(() => {
        setMoodPhase('settling');
    }, []);

    useEffect(() => {
        if (moodPhase !== 'settling') return;
        const timer = setTimeout(() => {
            setMoodPhase(current => current === 'settling' ? 'recommendation' : current);
        }, RECOMMENDATION_DELAY_MS);
        return () => clearTimeout(timer);
    }, [moodIndex, moodPhase]);

    const areActionsDisabled = isBusy || isLoading;
    const isRecommendationDisabled = areActionsDisabled || !canPlayRecommendation;
    const moodLabel = moodIndex === undefined ? t('mood.question') : MOODS[moodIndex].name;
    const isRecommendationVisible = isMoodMatrixEnabled || moodPhase === 'recommendation';
    const pagePadding = PAGE_PADDING[kind];
    const contentWidth = width - startInset - insets.right - 2 * pagePadding;
    const { moodWidth, gridWidth, sphereSize, hasFourColumns } = getHomeMetrics(layout, contentWidth);
    // Плашка лежит поверх прокрутки, а строка в просторном окне — под ней.
    const hasFloatingFooter = Boolean(footer) && !isSpacious;
    const bottomInset = footer && isSpacious ? 0 : insets.bottom;

    const handleMatrixMood = (index: number) => {
        onChangeMood(index);
        setMoodPhase('recommendation');
    };

    const moodSection = (
        <View style={[styles.moodSection, isMoodMatrixEnabled && styles.matrixSection, isLandscape && { width: moodWidth }]}>
            {!isMoodMatrixEnabled && <View pointerEvents="none" style={styles.sphereGlow} />}
            {isMoodMatrixEnabled ? (
                <MoodMatrix
                    moodIndex={moodIndex}
                    isMotionAllowed={isMotionAllowed}
                    onChangeMood={handleMatrixMood}
                    onAdjustingMood={setIsAdjustingMood}
                />
            ) : (
                <MoodSphere
                    {...{ moodIndex, isMotionAllowed, onChangeMood }}
                    size={sphereSize}
                    onAdjustingMood={setIsAdjustingMood}
                    onRotationStart={handleRotationStart}
                    onRotationEnd={handleRotationEnd}
                />
            )}
            <Text accessibilityRole="header" style={[styles.moodLabel, isSpacious && styles.spaciousMoodLabel]}>{moodLabel}</Text>
            <View collapsable={false} style={[styles.recommendationSlot, !isMoodMatrixEnabled && styles.sphereRecommendationSlot]}>
                {!isMoodMatrixEnabled && moodIndex === undefined && (
                    <Text style={styles.moodHint}>{t('mood.sphere.hint')}</Text>
                )}
                {isRecommendationVisible && recommendation && (
                    <Animated.View
                        entering={isMotionAllowed ? RECOMMENDATION_ENTER : undefined}
                        exiting={isMotionAllowed ? RECOMMENDATION_EXIT : undefined}
                    >
                        <Touchable
                            accessibilityRole="button"
                            accessibilityLabel={t('home.listen', { name: recommendation })}
                            accessibilityState={{ disabled: isRecommendationDisabled }}
                            disabled={isRecommendationDisabled}
                            onPress={onPlayRecommendation}
                            style={[styles.recommendationButton, isRecommendationDisabled && styles.dimmed]}
                        >
                            <View style={styles.playIcon} />
                            <Text style={styles.recommendationLabel}>{recommendation}</Text>
                        </Touchable>
                    </Animated.View>
                )}
            </View>
        </View>
    );

    const sceneSections = (
        <View style={[styles.sceneSections, isMoodMatrixEnabled && styles.matrixSceneSections, isLandscape && { width: gridWidth }]}>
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
                        const backgroundColor = SCENE_TILE_BACKGROUNDS[scene.id] ?? styles.sceneTile.backgroundColor;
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
            <View style={styles.section}>
                <View style={styles.sectionHeading}>
                    <Text accessibilityRole="header" style={styles.sectionTitle}>{t('home.scenarios')}</Text>
                    <Touchable
                        accessibilityRole="button"
                        accessibilityLabel={t('home.scenarios.configure.accessibility')}
                        accessibilityState={{ disabled: isBusy }}
                        disabled={isBusy}
                        onPress={onConfigureScenarios}
                        style={styles.configure}
                    >
                        <Text style={styles.secondary}>{t('home.scenarios.configure')}</Text>
                    </Touchable>
                </View>
                <View style={styles.shortcuts}>
                    {shortcuts.map(({ title, iconId, disabled, onPress }) => {
                        const isDisabled = areActionsDisabled || disabled;
                        const ShortcutIcon = getSceneTabIcon(iconId);
                        return (
                            <Touchable
                                key={title}
                                accessibilityRole="button"
                                accessibilityState={{ disabled: isDisabled }}
                                disabled={isDisabled}
                                onPress={onPress}
                                style={[styles.shortcut, disabled && styles.dimmed]}
                            >
                                <ShortcutIcon accessible={false} color={colors.accent} style={styles.shortcutIcon} />
                                <Text style={styles.shortcutLabel}>{title}</Text>
                            </Touchable>
                        );
                    })}
                </View>
            </View>
        </View>
    );

    return (
        <View style={[styles.home, { paddingTop: insets.top }]}>
            <View style={styles.home}>
                <ScrollArea
                    key={isMoodMatrixEnabled ? 'matrix' : 'sphere'}
                    bounces={false}
                    directionalLockEnabled
                    scrollEnabled={!isAdjustingMood}
                    scrollIndicatorInsets={{ bottom: bottomInset }}
                    contentContainerStyle={[styles.content, isSpacious && styles.spaciousContent, {
                        paddingLeft: startInset + pagePadding,
                        paddingRight: insets.right + pagePadding,
                        paddingBottom: CONTENT_BOTTOM_PADDING + bottomInset + (hasFloatingFooter ? FOOTER_SPACE : 0),
                    }]}
                >
                    {header}
                    <View style={[
                        styles.body, isMoodMatrixEnabled && styles.matrixBody, isSpacious && styles.spaciousBody,
                        isLandscape && styles.landscapeBody, isLandscape && isSpacious && styles.spaciousLandscapeBody,
                    ]}>
                        {moodSection}
                        {sceneSections}
                    </View>
                </ScrollArea>
            </View>
            {footer && (
                <Animated.View
                    key={isSpacious ? 'row' : 'bar'}
                    pointerEvents="box-none"
                    entering={isMotionAllowed ? FOOTER_ENTER : undefined}
                    exiting={isMotionAllowed ? FOOTER_EXIT : undefined}
                    style={[
                        isSpacious ? styles.footerRow : styles.floatingFooter,
                        {
                            paddingLeft: startInset + (isSpacious ? pagePadding : 0),
                            paddingRight: insets.right + (isSpacious ? pagePadding : 0),
                            paddingBottom: insets.bottom + (isSpacious ? FOOTER_ROW_PADDING : 0),
                        },
                        !isSpacious && { paddingTop: insets.top },
                    ]}
                >
                    {isSpacious ? footer : <View pointerEvents="box-none" style={styles.home}>{footer}</View>}
                </Animated.View>
            )}
        </View>
    );
};

export default SessionHome;
