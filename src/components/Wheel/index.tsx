import React, { useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, View } from 'react-native';
import type { HostInstance, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { useFocusTarget } from '../../input/useFocusTarget';
import { MAX_LABEL_SCALE } from '../../theme';
import styles, { ITEM_HEIGHT, VISIBLE_ITEMS } from './styles';

interface WheelProps {
    label: string;
    items: readonly string[];
    /** Дальше колесо крутится само, наружу уходит только выбор. */
    initialIndex: number;
    onChange: (index: number) => void;
}

const SIDE_ITEMS = (VISIBLE_ITEMS - 1) / 2;

/** Колесо выбора: строка посередине и есть значение. */
const Wheel: React.FC<WheelProps> = ({ label, items, initialIndex, onChange }) => {
    const node = useRef<HostInstance>(null);
    const scrollView = useRef<React.ComponentRef<typeof ScrollView>>(null);
    const [index, setIndex] = useState(initialIndex);
    const [initialOffset] = useState({ x: 0, y: initialIndex * ITEM_HEIGHT });
    const [offset] = useState(() => new Animated.Value(initialOffset.y));

    const clamp = (value: number) => Math.max(0, Math.min(items.length - 1, value));

    const handleScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
        const next = clamp(Math.round(nativeEvent.contentOffset.y / ITEM_HEIGHT));
        if (next === index) return;
        setIndex(next);
        onChange(next);
    };

    const scrollTo = (next: number, animated: boolean) => {
        scrollView.current?.scrollTo({ y: clamp(next) * ITEM_HEIGHT, animated });
    };

    const { isFocused } = useFocusTarget(node, {
        // Стрелка ведёт к той строке, которая с этой стороны и видна. Без анимации: иначе быстрые нажатия терялись бы.
        onArrow: key => scrollTo(index + (key === 'ArrowDown' || key === 'ArrowRight' ? 1 : -1), false),
    });

    return (
        <View
            ref={node}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={label}
            accessibilityValue={{ text: items[index] }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={({ nativeEvent }) => scrollTo(index + (nativeEvent.actionName === 'increment' ? 1 : -1), false)}
            style={[styles.wheel, isFocused && styles.focused]}
        >
            <Animated.ScrollView
                ref={scrollView}
                nestedScrollEnabled
                showsVerticalScrollIndicator={false}
                contentOffset={initialOffset}
                contentContainerStyle={{ paddingVertical: SIDE_ITEMS * ITEM_HEIGHT }}
                snapToInterval={ITEM_HEIGHT}
                decelerationRate="fast"
                scrollEventThrottle={16}
                onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: offset } } }], {
                    useNativeDriver: true,
                    listener: handleScroll,
                })}
            >
                {items.map((item, itemIndex) => {
                    const inputRange = [-2, -1, 0, 1, 2].map(distance => (itemIndex + distance) * ITEM_HEIGHT);
                    const opacity = offset.interpolate({ inputRange, outputRange: [0.2, 0.45, 1, 0.45, 0.2], extrapolate: 'clamp' });
                    const scale = offset.interpolate({ inputRange, outputRange: [0.8, 0.9, 1, 0.9, 0.8], extrapolate: 'clamp' });
                    return (
                        <Pressable key={item} accessible={false} onPress={() => scrollTo(itemIndex, true)} style={styles.item}>
                            <Animated.Text
                                numberOfLines={1}
                                maxFontSizeMultiplier={MAX_LABEL_SCALE}
                                style={[styles.label, { opacity, transform: [{ scale }] }]}
                            >
                                {item}
                            </Animated.Text>
                        </Pressable>
                    );
                })}
            </Animated.ScrollView>
        </View>
    );
};

export default Wheel;
