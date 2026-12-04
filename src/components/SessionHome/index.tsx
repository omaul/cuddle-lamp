import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut } from 'react-native-reanimated';
import { getInitialKnobs, getKnobChoice, type Scene } from '../../player/catalog';
import MoodSphere from '../MoodSphere';
import { MOODS } from '../MoodSphere/moods';
import { SPHERE_SIZE } from '../MoodSphere/styles';
import { getSceneTabIcon } from '../SceneTabs';
import SceneArtwork from '../SceneVisual/SceneArtwork';
import styles from './styles';

const RECOMMENDATION_DELAY_MS = 1500;
const RECOMMENDATION_ENTER = FadeIn.duration(420).easing(Easing.out(Easing.quad));
const RECOMMENDATION_EXIT = FadeOut.duration(140);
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
    scenes: readonly Scene[];
    localMinute: number;
    moodIndex?: number;
    recommendation?: string;
    canPlayRecommendation: boolean;
    activeSceneId?: string | null;
    shortcuts: readonly HomeShortcut[];
    isBusy: boolean;
    isLoading: boolean;
    isMotionAllowed: boolean;
    error?: string;
    timerLabel?: string;
    currentTitle?: string;
    onChangeMood: (index: number) => void;
    onPlayRecommendation: () => void;
    onSelectScene: (scene: Scene) => void;
    onConfigureScenarios: () => void;
    onOpenCurrent: () => void;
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
    scenes,
    localMinute,
    moodIndex,
    recommendation,
    canPlayRecommendation,
    activeSceneId,
    shortcuts,
    isBusy,
    isLoading,
    isMotionAllowed,
    error,
    timerLabel,
    currentTitle,
    onChangeMood,
    onPlayRecommendation,
    onSelectScene,
    onConfigureScenarios,
    onOpenCurrent,
}) => {
    const { width, height, fontScale } = useWindowDimensions();
    const [moodPhase, setMoodPhase] = useState<MoodPhase>(moodIndex === undefined ? 'intro' : 'settling');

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
    const moodLabel = moodIndex === undefined ? 'Как ваше настроение?' : MOODS[moodIndex].name;
    const isLandscape = width > height;
    const sphereSize = isLandscape ? Math.min(SPHERE_SIZE, Math.max(80, height - 175 - 60 * fontScale)) : SPHERE_SIZE;

    return (
        <View style={[styles.home, isLandscape && styles.homeLandscape]}>
            <View style={[styles.moodSection, isLandscape && styles.moodSectionLandscape]}>
                <MoodSphere
                    {...{ moodIndex, isMotionAllowed, onChangeMood }}
                    size={sphereSize}
                    onRotationStart={handleRotationStart}
                    onRotationEnd={handleRotationEnd}
                />
                <Text accessibilityRole="header" style={styles.moodLabel}>{moodLabel}</Text>
                <View collapsable={false} style={styles.recommendationSlot}>
                    {moodPhase === 'recommendation' && recommendation && (
                        <Animated.View
                            entering={isMotionAllowed ? RECOMMENDATION_ENTER : undefined}
                            exiting={isMotionAllowed ? RECOMMENDATION_EXIT : undefined}
                        >
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`Слушать «${recommendation}»`}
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
            <ScrollView
                bounces={false}
                scrollEnabled={moodPhase !== 'rotating'}
                style={styles.sceneList}
                contentContainerStyle={styles.content}
            >
                {(currentTitle || timerLabel || isLoading || error) && (
                    <View style={styles.status}>
                        {currentTitle && (
                            <Pressable
                                accessibilityRole="button"
                                accessibilityHint="Открывает плеер"
                                accessibilityState={{ disabled: isBusy }}
                                disabled={isBusy}
                                onPress={onOpenCurrent}
                                style={({ pressed }) => [styles.current, pressed && styles.dimmed]}
                            >
                                <Text style={styles.currentLabel}>{currentTitle}</Text>
                                <View style={styles.arrow} />
                            </Pressable>
                        )}
                        {timerLabel && <Text style={styles.secondary}>Таймер сна · {timerLabel}</Text>}
                        {isLoading && <Text accessibilityLiveRegion="polite" style={styles.secondary}>Загрузка звука…</Text>}
                        {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
                    </View>
                )}
                <View style={styles.section}>
                    <Text accessibilityRole="header" style={styles.sectionTitle}>Сцены</Text>
                    <View style={styles.sceneGrid}>
                        {scenes.map(scene => {
                            const isPlaying = scene.id === activeSceneId;
                            const backgroundColor = SCENE_TILE_BACKGROUNDS[scene.id] ?? styles.sceneTile.backgroundColor;
                            return (
                                <View key={scene.id} style={styles.sceneColumn}>
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel={scene.name}
                                        accessibilityHint="Открывает сцену и включает звук"
                                        accessibilityState={{ selected: isPlaying, disabled: areActionsDisabled }}
                                        disabled={areActionsDisabled}
                                        onPress={() => onSelectScene(scene)}
                                        style={({ pressed }) => [styles.sceneTile, { backgroundColor }, isPlaying && styles.activeTile, pressed && styles.dimmed]}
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
                        <Text accessibilityRole="header" style={styles.sectionTitle}>Быстрые сценарии</Text>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Настроить сценарии"
                            accessibilityState={{ disabled: isBusy }}
                            disabled={isBusy}
                            onPress={onConfigureScenarios}
                            style={({ pressed }) => [styles.configure, pressed && styles.dimmed]}
                        >
                            <Text style={styles.secondary}>Настроить</Text>
                        </Pressable>
                    </View>
                    <View style={styles.shortcuts}>
                        {shortcuts.map(({ title, iconId, disabled, onPress }) => {
                            const isDisabled = areActionsDisabled || disabled;
                            return (
                                <Pressable
                                    key={title}
                                    accessibilityRole="button"
                                    accessibilityState={{ disabled: isDisabled }}
                                    disabled={isDisabled}
                                    onPress={onPress}
                                    style={({ pressed }) => [styles.shortcut, (pressed || disabled) && styles.dimmed]}
                                >
                                    <Image accessible={false} source={getSceneTabIcon(iconId)} style={styles.shortcutIcon} />
                                    <Text style={styles.shortcutLabel}>{title}</Text>
                                </Pressable>
                            );
                        })}
                    </View>
                </View>
            </ScrollView>
        </View>
    );
};

export default SessionHome;
