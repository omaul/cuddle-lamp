import React, { useRef } from 'react';
import { View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import ScrollArea from '../ScrollArea';
import { RAIL_FADE_HEIGHT, getRailFade } from './getRailFade';
import styles from './styles';

interface RailScenesProps {
    children: React.ReactNode;
}

/** Сцены в боковой полосе. Край, за которым есть ещё сцены, плавно растворяется. */
const RailScenes: React.FC<RailScenesProps> = ({ children }) => {
    const metrics = useRef({ offset: 0, viewport: 0, content: 0 });
    const top = useSharedValue(0);
    const bottom = useSharedValue(0);
    const topFade = useAnimatedStyle(() => ({ opacity: top.get() }));
    const bottomFade = useAnimatedStyle(() => ({ opacity: bottom.get() }));

    const update = (changes: Partial<typeof metrics.current>) => {
        metrics.current = { ...metrics.current, ...changes };
        const { offset, viewport, content } = metrics.current;
        const fade = getRailFade(offset, viewport, content);
        top.set(fade.top);
        bottom.set(fade.bottom);
    };

    const handleScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
        update({ offset: nativeEvent.contentOffset.y });
    };

    return (
        <View style={styles.railScenes}>
            <ScrollArea
                bounces={false}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.railGroup}
                revealMargin={RAIL_FADE_HEIGHT}
                scrollEventThrottle={16}
                onLayout={({ nativeEvent }) => update({ viewport: nativeEvent.layout.height })}
                onContentSizeChange={(_, content) => update({ content })}
                onScroll={handleScroll}
                // Последний onScroll может не дойти, поэтому место остановки берём отсюда.
                onScrollEndDrag={handleScroll}
                onMomentumScrollEnd={handleScroll}
            >
                {children}
            </ScrollArea>
            <Animated.View pointerEvents="none" style={[styles.railFade, styles.railTopFade, topFade]} />
            <Animated.View pointerEvents="none" style={[styles.railFade, styles.railBottomFade, bottomFade]} />
        </View>
    );
};

export default RailScenes;
