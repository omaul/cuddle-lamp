import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut } from 'react-native-reanimated';
import { t } from '../../i18n';
import { getInitialKnobs, getKnobChoice, type Scene } from '../../player/catalog';
import MoodMatrix from '../MoodMatrix';
import MoodSphere from '../MoodSphere';
import { MOODS } from '../MoodSphere/moods';
import { SPHERE_SIZE } from '../MoodSphere/styles';
import { getSceneTabIcon } from '../SceneTabs';
import SceneArtwork from '../SceneVisual/SceneArtwork';
import { colors } from '../../theme';
import { useScreenLayout } from '../../useScreenLayout';
import styles from './styles';

const RECOMMENDATION_DELAY_MS = 1500;
const CONTENT_BOTTOM_PADDING = 24;
// Запас снизу, чтобы в конце прокрутки плавающая плашка не закрывала последние кнопки.
const FOOTER_SPACE = 68;
const RECOMMENDATION_ENTER = FadeIn.duration(420).easing(Easing.out(Easing.quad));
const RECOMMENDATION_EXIT = FadeOut.duration(140);
const FOOTER_ENTER = FadeIn.duration(280).easing(Easing.out(Easing.quad));
const FOOTER_EXIT = FadeOut.duration(180);
const WIDE_SPHERE_SIZE = 300;
// С такой ширины окна плитки сцен помещаются по четыре в ряд и рядом с шаром.
const SPLIT_FOUR_COLUMNS_WIDTH = 1000;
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
    header: React.ReactNode;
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
    const { width, height, fontScale } = useWindowDimensions();
    const { isWide, isSplit } = useScreenLayout();
    const [moodPhase, setMoodPhase] = useState<MoodPhase>(moodIndex === undefined ? 'intro' : 'settling');
    const [isAdjustingMood, setIsAdjustingMood] = useState(false);
    const [bottomInset, setBottomInset] = useState(0);
    const frame = useRef<React.ComponentRef<typeof View>>(null);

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
    const isSphereLandscape = !isWide && width > height && !isMoodMatrixEnabled;
    const hasFourColumns = isWide && (!isSplit || width >= SPLIT_FOUR_COLUMNS_WIDTH);
    const isRecommendationVisible = isMoodMatrixEnabled || moodPhase === 'recommendation';
    // На большом экране содержимое стоит по центру: место под плашку держим всегда, чтобы оно не сдвигалось.
    const footerSpace = footer || isWide ? FOOTER_SPACE : 0;
    const getSphereSize = () => {
        if (isWide) return Math.max(SPHERE_SIZE, Math.min(WIDE_SPHERE_SIZE, height * (isSplit ? 0.34 : 0.22)));
        return isSphereLandscape ? Math.min(SPHERE_SIZE, Math.max(80, height - 175 - 60 * fontScale)) : SPHERE_SIZE;
    };
    const sphereSize = getSphereSize();

    const handleFrameLayout = () => {
        if (Platform.OS !== 'ios') return;
        // Экран лежит внутри безопасной зоны; прокрутку вытягиваем под полоску «домой», чтобы она не обрезалась.
        frame.current?.measureInWindow((_x, y, _width, frameHeight) => {
            setBottomInset(Math.max(0, height - y - frameHeight));
        });
    };

    const handleMatrixMood = (index: number) => {
        onChangeMood(index);
        setMoodPhase('recommendation');
    };

    const moodSection = (
        <View style={[styles.moodSection, isMoodMatrixEnabled && styles.matrixSection, isSphereLandscape && styles.sphereSectionLandscape, isSplit && styles.splitMoodSection]}>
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
            <Text accessibilityRole="header" style={[styles.moodLabel, isWide && styles.wideMoodLabel]}>{moodLabel}</Text>
            <View collapsable={false} style={[styles.recommendationSlot, !isMoodMatrixEnabled && styles.sphereRecommendationSlot]}>
                {!isMoodMatrixEnabled && moodIndex === undefined && (
                    <Text style={styles.moodHint}>{t('mood.sphere.hint')}</Text>
                )}
                {isRecommendationVisible && recommendation && (
                    <Animated.View
                        entering={isMotionAllowed ? RECOMMENDATION_ENTER : undefined}
                        exiting={isMotionAllowed ? RECOMMENDATION_EXIT : undefined}
                    >
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t('home.listen', { name: recommendation })}
                            accessibilityState={{ disabled: isRecommendationDisabled }}
                            disabled={isRecommendationDisabled}
                            onPress={onPlayRecommendation}
                            style={({ pressed }) => [styles.recommendationButton, (pressed || isRecommendationDisabled) && styles.dimmed]}
                        >
                            <View style={styles.playIcon} />
                            <Text style={styles.recommendationLabel}>{recommendation}</Text>
                        </Pressable>
                    </Animated.View>
                )}
            </View>
        </View>
    );

    const sceneSections = (
        <View style={[styles.sceneSections, isMoodMatrixEnabled && styles.matrixSceneSections, (isSphereLandscape || isSplit) && styles.sceneSectionsLandscape]}>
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
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel={scene.name}
                                    accessibilityHint={t('home.scene.hint')}
                                    accessibilityState={{ selected: isPlaying, disabled: areActionsDisabled }}
                                    disabled={areActionsDisabled}
                                    onPress={() => onSelectScene(scene)}
                                    style={({ pressed }) => [
                                        styles.sceneTile, isWide && styles.wideTile, hasFourColumns && styles.fourColumnsTile,
                                        { backgroundColor }, isPlaying && styles.activeTile, pressed && styles.dimmed,
                                    ]}
                                >
                                    <SceneTileArtwork {...{ scene, localMinute }} />
                                    <View style={styles.sceneCaption}>
                                        <Text style={styles.sceneLabel}>{scene.shortName ?? scene.name}</Text>
                                    </View>
                                </Pressable>
                            </View>
                        );
                    })}
                </View>
            </View>
            <View style={styles.section}>
                <View style={styles.sectionHeading}>
                    <Text accessibilityRole="header" style={styles.sectionTitle}>{t('home.scenarios')}</Text>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('home.scenarios.configure.accessibility')}
                        accessibilityState={{ disabled: isBusy }}
                        disabled={isBusy}
                        onPress={onConfigureScenarios}
                        style={({ pressed }) => [styles.configure, pressed && styles.dimmed]}
                    >
                        <Text style={styles.secondary}>{t('home.scenarios.configure')}</Text>
                    </Pressable>
                </View>
                <View style={styles.shortcuts}>
                    {shortcuts.map(({ title, iconId, disabled, onPress }) => {
                        const isDisabled = areActionsDisabled || disabled;
                        const ShortcutIcon = getSceneTabIcon(iconId);
                        return (
                            <Pressable
                                key={title}
                                accessibilityRole="button"
                                accessibilityState={{ disabled: isDisabled }}
                                disabled={isDisabled}
                                onPress={onPress}
                                style={({ pressed }) => [styles.shortcut, (pressed || disabled) && styles.dimmed]}
                            >
                                <ShortcutIcon accessible={false} color={colors.accent} style={styles.shortcutIcon} />
                                <Text style={styles.shortcutLabel}>{title}</Text>
                            </Pressable>
                        );
                    })}
                </View>
            </View>
        </View>
    );

    return (
        <View ref={frame} collapsable={false} style={styles.home} onLayout={handleFrameLayout}>
            <ScrollView
                key={isMoodMatrixEnabled ? 'matrix' : 'sphere'}
                bounces={false}
                directionalLockEnabled
                scrollEnabled={!isAdjustingMood}
                scrollIndicatorInsets={{ bottom: bottomInset }}
                style={[styles.scroll, { bottom: -bottomInset }]}
                contentContainerStyle={[styles.content, isWide && styles.wideContent, { paddingBottom: CONTENT_BOTTOM_PADDING + bottomInset + footerSpace }]}
            >
                {header}
                <View style={[styles.body, isSphereLandscape && styles.bodyLandscape, isMoodMatrixEnabled && styles.matrixBody, isWide && styles.wideBody, isSplit && styles.splitBody]}>
                    {moodSection}
                    {sceneSections}
                </View>
            </ScrollView>
            {footer && (
                <Animated.View
                    pointerEvents="box-none"
                    entering={isMotionAllowed ? FOOTER_ENTER : undefined}
                    exiting={isMotionAllowed ? FOOTER_EXIT : undefined}
                    style={styles.footer}
                >
                    {footer}
                </Animated.View>
            )}
        </View>
    );
};

export default SessionHome;
