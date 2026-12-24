import { StyleSheet } from 'react-native';
import { colors } from '../../theme';

const styles = StyleSheet.create({
    hovered: { opacity: 0.78 },
    pressed: { opacity: 0.58 },
    /** Рамка рисуется внутрь, иначе её обрежет край списка. */
    focused: { outlineWidth: 2, outlineOffset: -2, outlineColor: colors.text, outlineStyle: 'solid' },
});

export default styles;
