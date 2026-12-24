import React from 'react';
import { Pressable, Text, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Chevron from '../Chevron';
import styles from './styles';

interface ListRowProps extends Omit<PressableProps, 'children' | 'style'> {
    title: string;
    detail?: string;
    isSelected?: boolean;
    leading?: React.ReactNode;
    /** Правый край строки. По умолчанию стрелка, null убирает её. */
    trailing?: React.ReactNode;
    style?: StyleProp<ViewStyle>;
}

/** Строка списка. Без onPress не нажимается: так устроены строки с переключателем. */
const ListRow: React.FC<ListRowProps> = ({
    title,
    detail,
    isSelected = false,
    leading,
    trailing = <Chevron direction="forward" />,
    style,
    onPress,
    ...pressableProps
}) => {
    const titleElement = <Text style={[styles.title, isSelected && styles.selectedTitle]}>{title}</Text>;
    const content = (
        <>
            {leading}
            {leading || detail ? (
                <View style={styles.content}>
                    {titleElement}
                    {detail && <Text style={styles.detail}>{detail}</Text>}
                </View>
            ) : titleElement}
            {trailing}
        </>
    );

    if (!onPress) {
        return <View style={[styles.row, style]}>{content}</View>;
    }

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            {...pressableProps}
            onPress={onPress}
            style={({ pressed }) => [styles.row, style, pressed && styles.pressed]}
        >
            {content}
        </Pressable>
    );
};

export default ListRow;
