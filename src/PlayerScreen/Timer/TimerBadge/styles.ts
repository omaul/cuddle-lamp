import { StyleSheet } from 'react-native';
import { colors, fontSizes, radii, spacing } from '../../../theme';

const styles = StyleSheet.create({
    badge: {
        minWidth: 68,
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
        borderRadius: radii.md,
        backgroundColor: colors.surface,
    },
    total: { color: colors.secondary, fontSize: fontSizes.caption },
    time: { color: colors.text, fontSize: fontSizes.small, fontWeight: '600', fontVariant: ['tabular-nums'] },
});

export default styles;
