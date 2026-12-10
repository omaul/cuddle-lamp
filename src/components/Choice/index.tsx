import React, { useState } from 'react';
import { Pressable, Text } from 'react-native';
import styles from './styles';

interface ChoiceProps {
    title: string;
    selected?: boolean;
    primary?: boolean;
    disabled?: boolean;
    onPress: () => void;
}

const Choice: React.FC<ChoiceProps> = ({ title, selected, primary, disabled, onPress }) => {
    const [isFocused, setIsFocused] = useState(false);

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            focusable={!disabled}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onPress={onPress}
            style={({ pressed }) => [
                styles.button,
                selected && styles.selected,
                primary && styles.primary,
                isFocused && !disabled && styles.focused,
                pressed && styles.pressed,
                disabled && styles.disabled,
            ]}
        >
            <Text style={[styles.label, selected && styles.selectedLabel, primary && styles.primaryLabel]}>{title}</Text>
        </Pressable>
    );
};

export default Choice;
