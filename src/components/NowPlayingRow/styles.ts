import { StyleSheet } from 'react-native';
import { colors, fontSizes, spacing } from '../../theme';

const styles = StyleSheet.create({
    row: {
        width: '100%',
        maxWidth: 720,
        alignSelf: 'center',
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        padding: 6,
        borderRadius: 28,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
        backgroundColor: colors.selected,
    },
    info: {
        flex: 1,
        minHeight: 44,
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        alignContent: 'center',
        columnGap: spacing.md,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
        borderRadius: 22,
    },
    icon: { width: 22, height: 22 },
    title: { color: colors.text, fontSize: fontSizes.body, fontWeight: '600', flexShrink: 1 },
    subtitle: { color: colors.secondary, fontSize: fontSizes.small, fontVariant: ['tabular-nums'], flexShrink: 1 },
    play: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.accent,
    },
    disabled: { opacity: 0.58 },
});

export default styles;
