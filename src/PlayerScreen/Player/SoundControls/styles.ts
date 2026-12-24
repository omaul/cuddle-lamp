import { StyleSheet } from 'react-native';
import { colors, fontSizes, spacing } from '../../../theme';

const styles = StyleSheet.create({
    panel: { borderRadius: 24, paddingTop: 10, backgroundColor: colors.surface },
    parameters: { flexGrow: 1, justifyContent: 'center', gap: 4, padding: 5 },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md },
    sideParameters: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
    parameter: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center', borderRadius: 24 },
    selectedParameter: { backgroundColor: colors.selected },
    parameterLabel: { color: colors.secondary, fontSize: 15, fontWeight: '600' },
    selectedLabel: { color: colors.accent },
    reset: { minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12, borderRadius: 22 },
    resetLabel: { color: colors.secondary, fontSize: fontSizes.small },
    disabled: { opacity: 0.58 },
});

export default styles;
