import React, { useContext, useEffect, useRef, useState } from 'react';
import { Pressable, type HostInstance, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { RevealContext } from '../../input/focusContext';
import { focusStore } from '../../input/focusStore';
import { useFocusTarget } from '../../input/useFocusTarget';
import styles from './styles';

export interface TouchableProps extends Omit<PressableProps, 'style' | 'disabled' | 'onPress'> {
    disabled?: boolean;
    style?: StyleProp<ViewStyle>;
    /** Оформление на время нажатия. По умолчанию элемент просто бледнеет. */
    pressedStyle?: StyleProp<ViewStyle>;
    /** Главное действие экрана: с клавиатуры фокус сначала встаёт на него. */
    isFocusPreferred?: boolean;
    /** Список сам прокручивается так, чтобы этот элемент было видно. */
    isPinned?: boolean;
    onPress: () => void;
}

/** Общая основа всех нажимаемых элементов: нажатие, наведение мышью и рамка фокуса с клавиатуры. */
const Touchable: React.FC<TouchableProps> = ({
    disabled = false, style, pressedStyle = styles.pressed, isFocusPreferred, isPinned = false, onPress, ...props
}) => {
    const node = useRef<HostInstance>(null);
    const reveal = useContext(RevealContext);
    const [isHovered, setIsHovered] = useState(false);
    const { isFocused } = useFocusTarget(node, {
        isDisabled: disabled,
        isPreferred: isFocusPreferred,
        onActivate: onPress,
    });

    useEffect(() => {
        if (!isPinned || !reveal) return;
        reveal.pin(node.current);
        return () => reveal.pin(null);
    }, [isPinned, reveal]);

    return (
        <Pressable
            {...props}
            ref={node}
            disabled={disabled}
            onPress={() => {
                focusStore.clear();
                onPress();
            }}
            // Стиль cursor здесь нельзя: iPad вставляет для него свои виды рядом с нашими, и приложение падает при смене экрана.
            onPointerEnter={event => setIsHovered(event.nativeEvent.pointerType === 'mouse')}
            onPointerLeave={() => setIsHovered(false)}
            style={({ pressed }) => [
                style,
                isHovered && !disabled && styles.hovered,
                pressed && pressedStyle,
                isFocused && styles.focused,
            ]}
        />
    );
};

export default Touchable;
