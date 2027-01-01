import { StyleSheet } from 'react-native';
import { colors, fontSizes, spacing } from '../../../theme';

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.sm,
    },
    input: { flexGrow: 1 },
    hint: { width: '100%', color: colors.secondary, fontSize: fontSizes.small },
});

export default styles;
