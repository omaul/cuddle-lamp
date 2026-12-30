import React, { useRef, useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut } from 'react-native-reanimated';
import { useLayout } from '../../../layout/LayoutProvider';
import NowPlayingBar, { type NowPlayingDock } from '../../NowPlayingBar';
import { getSceneTabIcon } from '../../SceneTabs';
import ScrollArea from '../../ScrollArea';
import SceneHero, { type SceneHeroProps } from '../SceneHero';
import { PLAY_AREA_HEIGHT } from '../SceneHero/styles';
import styles from './styles';

const MINI_PLAYER_ENTER = FadeIn.duration(280).easing(Easing.out(Easing.quad));
const MINI_PLAYER_EXIT = FadeOut.duration(180);

export interface MiniPlayerOptions {
    dock: NowPlayingDock;
    onDock: (dock: NowPlayingDock) => void;
}

interface ScrollingHomeProps {
    header?: React.ReactNode;
    hero: SceneHeroProps;
    /** Мини-плеер заменяет карточку, когда её пролистали. Его нет, пока ничего не играло. */
    miniPlayer?: MiniPlayerOptions;
    startInset: number;
    contentStyle: StyleProp<ViewStyle>;
    children: React.ReactNode;
}

/** Главная в вертикальном окне: карточка прокручивается вместе со сценами. */
const ScrollingHome: React.FC<ScrollingHomeProps> = ({ header, hero, miniPlayer, startInset, contentStyle, children }) => {
    const { insets, isSpacious } = useLayout();
    const [isHeroPassed, setIsHeroPassed] = useState(false);
    const scroll = useRef({ offset: 0, bodyTop: 0, heroTop: 0 });
    const isMiniPlayerVisible = miniPlayer !== undefined && isHeroPassed;

    // Карточку считаем пролистанной, когда за верхний край ушла её кнопка пуска.
    const trackHero = (change: Partial<typeof scroll.current>) => {
        const position = Object.assign(scroll.current, change);
        setIsHeroPassed(position.offset > position.bodyTop + position.heroTop + hero.height - PLAY_AREA_HEIGHT);
    };

    return (
        <>
            <ScrollArea
                // Без упругой прокрутки смахивание у края списка считалось бы нажатием на карточку.
                alwaysBounceVertical
                scrollIndicatorInsets={{ bottom: insets.bottom }}
                onScroll={({ nativeEvent }) => trackHero({ offset: nativeEvent.contentOffset.y })}
                contentContainerStyle={contentStyle}
            >
                {header}
                <View
                    onLayout={({ nativeEvent }) => trackHero({ bodyTop: nativeEvent.layout.y })}
                    style={[styles.body, isSpacious && styles.spaciousBody]}
                >
                    <View onLayout={({ nativeEvent }) => trackHero({ heroTop: nativeEvent.layout.y })}>
                        <SceneHero {...hero} />
                    </View>
                    {children}
                </View>
                {isMiniPlayerVisible && <View style={styles.miniPlayerSpace} />}
            </ScrollArea>
            {isMiniPlayerVisible && (
                <Animated.View
                    pointerEvents="box-none"
                    entering={hero.isMotionAllowed ? MINI_PLAYER_ENTER : undefined}
                    exiting={hero.isMotionAllowed ? MINI_PLAYER_EXIT : undefined}
                    style={[styles.miniPlayer, { top: insets.top, right: insets.right, bottom: insets.bottom, left: startInset }]}
                >
                    <NowPlayingBar
                        {...miniPlayer}
                        title={hero.title}
                        subtitle={hero.subtitle}
                        icon={getSceneTabIcon(hero.artwork.sceneId)}
                        phase={hero.phase}
                        canPlay={!hero.isDisabled}
                        isMotionAllowed={hero.isMotionAllowed}
                        onOpen={hero.onOpen}
                        onTogglePlaying={hero.onTogglePlaying}
                    />
                </Animated.View>
            )}
        </>
    );
};

export default ScrollingHome;
