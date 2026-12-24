import { StyleSheet } from 'react-native';
import { colors, fontSizes, radii, spacing } from '../../theme';

const styles = StyleSheet.create({
    input: {
        minHeight: 44,
        paddingHorizontal: spacing.md,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
        borderRadius: radii.md,
        color: colors.text,
        fontSize: fontSizes.body,
    },
    focused: { borderColor: colors.text },
});

export default styles;
