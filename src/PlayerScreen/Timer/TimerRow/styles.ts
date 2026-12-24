import { StyleSheet } from 'react-native';
import { colors } from '../../../theme';

const styles = StyleSheet.create({
    container: { flex: 1, flexDirection: 'row', alignItems: 'center' },
    card: { backgroundColor: colors.surface, borderRadius: 20 },
    row: {
        flex: 1,
        minHeight: 52,
        borderRadius: 20,
        paddingHorizontal: 16,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
    },
    plainRow: { justifyContent: 'flex-start', paddingHorizontal: 4, gap: 8 },
    title: { color: colors.text, fontSize: 16, fontWeight: '500', flexShrink: 1 },
    value: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    label: { color: colors.secondary, fontSize: 14 },
    plainLabel: { fontVariant: ['tabular-nums'] },
    accentText: { color: colors.accent },
    extend: { minHeight: 44, borderRadius: 20, justifyContent: 'center', paddingHorizontal: 12 },
    hidden: { opacity: 0 },
});

export default styles;
