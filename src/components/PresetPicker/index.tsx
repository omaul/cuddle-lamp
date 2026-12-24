import React from 'react';
import { Text, View } from 'react-native';
import { useLayout } from '../../layout/LayoutProvider';
import { getKnobChoice, type KnobChoices } from '../../player/catalog';
import Touchable from '../Touchable';
import styles from './styles';

interface PresetPickerProps {
    title: string;
    choices: KnobChoices;
    position: number;
    isDisabled: boolean;
    isCompact?: boolean;
    onSelect: (position: number) => void;
}

const PresetPicker: React.FC<PresetPickerProps> = ({
    title,
    choices,
    position,
    isDisabled,
    isCompact,
    onSelect,
}) => {
    const { isLargeText } = useLayout();
    const selectedValue = getKnobChoice(choices, position);
    const suffix = choices.unit ? ` ${choices.unit}` : '';
    const groupLabel = choices.unit ? `${title}, ${choices.unit}` : title;
    const columnCount = isCompact && !isLargeText ? 5 : 3;
    const rows = Array.from({ length: Math.ceil(choices.values.length / columnCount) }, (_, rowIndex) => {
        const first = rowIndex * columnCount;
        return choices.values.slice(first, first + columnCount);
    });

    const renderOption = (value: number, index: number) => {
        const isSelected = value === selectedValue;
        return (
            <Touchable
                key={value}
                accessibilityRole="radio"
                accessibilityLabel={`${value}${suffix}`}
                accessibilityState={{ selected: isSelected, checked: isSelected, disabled: isDisabled }}
                disabled={isDisabled}
                onPress={() => onSelect(index / (choices.values.length - 1))}
                style={[
                    styles.option,
                    isSelected && styles.selected,
                    isCompact && styles.compactOption,
                    isCompact && isSelected && styles.compactSelected,
                    isDisabled && styles.dimmed,
                ]}
            >
                <Text style={[styles.label, isCompact && styles.compactLabel, isSelected && styles.selectedLabel]}>
                    {value}
                </Text>
            </Touchable>
        );
    };

    return (
        <View style={[styles.container, isCompact && styles.compactContainer]}>
            <Text style={[styles.title, isCompact && styles.compactTitle]}>{groupLabel}</Text>
            <View
                accessibilityRole="radiogroup"
                accessibilityLabel={groupLabel}
                style={[styles.grid, isCompact && styles.compactGrid]}
            >
                {rows.map((row, rowIndex) => {
                    const isPartialRow = isCompact && row.length < columnCount;
                    const sideSpace = { flex: (columnCount - row.length) / 2 };
                    return (
                        <View key={row[0]} style={styles.row}>
                            {isPartialRow && <View style={sideSpace} />}
                            {row.map((value, columnIndex) =>
                                renderOption(value, rowIndex * columnCount + columnIndex),
                            )}
                            {isPartialRow && <View style={sideSpace} />}
                        </View>
                    );
                })}
            </View>
        </View>
    );
};

export default PresetPicker;
