import React from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Chevron from '../Chevron';
import Touchable, { type TouchableProps } from '../Touchable';
import styles from './styles';

interface ListRowProps extends Omit<TouchableProps, 'children' | 'style' | 'pressedStyle' | 'onPress'> {
    title: string;
    detail?: string;
    isSelected?: boolean;
    leading?: React.ReactNode;
    /** Правый край строки. По умолчанию стрелка, null убирает её. */
    trailing?: React.ReactNode;
    style?: StyleProp<ViewStyle>;
    onPress?: () => void;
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
    ...touchableProps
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
        <Touchable
            accessibilityRole="button"
            accessibilityLabel={title}
            {...touchableProps}
            onPress={onPress}
            style={[styles.row, style]}
        >
            {content}
        </Touchable>
    );
};

export default ListRow;
