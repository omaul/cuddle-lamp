import React from 'react';
import { Text } from 'react-native';
import Touchable from '../Touchable';
import styles from './styles';

interface ChoiceProps {
    title: string;
    selected?: boolean;
    primary?: boolean;
    disabled?: boolean;
    onPress: () => void;
}

const Choice: React.FC<ChoiceProps> = ({ title, selected, primary, disabled, onPress }) => (
    <Touchable
        accessibilityRole="button"
        accessibilityState={{ selected, disabled }}
        disabled={disabled}
        onPress={onPress}
        style={[styles.button, selected && styles.selected, primary && styles.primary, disabled && styles.disabled]}
        pressedStyle={styles.pressed}
    >
        <Text style={[styles.label, selected && styles.selectedLabel, primary && styles.primaryLabel]}>{title}</Text>
    </Touchable>
);

export default Choice;
