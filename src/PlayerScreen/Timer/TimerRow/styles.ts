import { StyleSheet } from 'react-native';
import { colors } from '../../../theme';

const styles = StyleSheet.create({
    container: { flex: 1, flexDirection: 'row', alignItems: 'center' },
    card: { backgroundColor: colors.surface, borderRadius: 20 },
    row: {
        flex: 1,
        minHeight: 52,
        paddingHorizontal: 16,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
    },
    toneRow: { justifyContent: 'flex-start', paddingHorizontal: 8, gap: 8 },
    title: { color: colors.text, fontSize: 16, fontWeight: '500', flexShrink: 1 },
    value: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    label: { color: colors.secondary, fontSize: 14 },
    toneLabel: { fontVariant: ['tabular-nums'] },
    accentText: { color: colors.accent },
    extend: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
    pressed: { opacity: 0.58 },
    hidden: { opacity: 0 },
});

export default styles;
