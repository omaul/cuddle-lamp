import { StyleSheet } from 'react-native';
import { ITEM_HEIGHT, VISIBLE_ITEMS } from '../../../components/Wheel/styles';
import { colors, fontSizes, radii, spacing } from '../../../theme';

const styles = StyleSheet.create({
    fields: { flexDirection: 'row', gap: spacing.sm },
    field: { flex: 1, gap: spacing.xs },
    label: { color: colors.secondary, fontSize: fontSizes.small },
    wheels: { flexDirection: 'row' },
    // Одна подложка на оба колеса: вместе они показывают одно время.
    selection: {
        position: 'absolute',
        top: ((VISIBLE_ITEMS - 1) / 2) * ITEM_HEIGHT,
        left: 0,
        right: 0,
        height: ITEM_HEIGHT,
        borderRadius: radii.sm,
        backgroundColor: colors.selected,
    },
});

export default styles;
