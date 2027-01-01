import { StyleSheet } from 'react-native';
import { colors, fontSizes, radii, spacing } from '../../../theme';

const styles = StyleSheet.create({
    container: { paddingBottom: spacing.sm },
    heading: { minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.lg, paddingRight: spacing.xs },
    title: { flex: 1, color: colors.text, fontSize: fontSizes.body, fontWeight: '500' },
    time: { color: colors.secondary, fontSize: fontSizes.body, fontVariant: ['tabular-nums'] },
    extend: { minHeight: 44, borderRadius: radii.lg, justifyContent: 'center', paddingHorizontal: spacing.md },
    extendLabel: { color: colors.accent, fontSize: fontSizes.body },
    choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingHorizontal: spacing.lg },
});

export default styles;
