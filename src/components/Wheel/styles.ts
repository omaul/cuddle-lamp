import { StyleSheet } from 'react-native';
import { colors, radii } from '../../theme';

export const ITEM_HEIGHT = 40;
/** Нечётное число: выбранная строка стоит посередине. */
export const VISIBLE_ITEMS = 5;
export const WHEEL_HEIGHT = VISIBLE_ITEMS * ITEM_HEIGHT;

const styles = StyleSheet.create({
    wheel: { flex: 1, height: WHEEL_HEIGHT, borderRadius: radii.sm },
    focused: { outlineWidth: 2, outlineColor: colors.accent, outlineStyle: 'solid' },
    item: { height: ITEM_HEIGHT, alignItems: 'center', justifyContent: 'center' },
    label: { color: colors.text, fontSize: 20, fontVariant: ['tabular-nums'] },
});

export default styles;
