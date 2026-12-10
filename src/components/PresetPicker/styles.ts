import { StyleSheet } from 'react-native';
import { colors } from '../../theme';

const styles = StyleSheet.create({
    container: { gap: 8, padding: 12 },
    title: {
        color: colors.text,
        fontSize: 16,
        fontWeight: '600',
        paddingHorizontal: 4,
    },
    grid: {
        gap: 4,
        padding: 4,
        borderRadius: 16,
        backgroundColor: colors.input,
    },
    row: { flexDirection: 'row', gap: 4 },
    option: {
        alignItems: 'center',
        justifyContent: 'center',
        flex: 1,
        minHeight: 44,
        paddingHorizontal: 4,
        paddingVertical: 4,
        borderRadius: 12,
        backgroundColor: colors.surface,
    },
    selected: {
        backgroundColor: colors.accentSurface,
    },
    compactContainer: { gap: 4, padding: 0 },
    compactTitle: {
        color: colors.secondary,
        fontSize: 14,
        fontWeight: '500',
        paddingHorizontal: 8,
    },
    compactGrid: { gap: 0, padding: 0, backgroundColor: 'transparent' },
    compactOption: { borderRadius: 22, backgroundColor: 'transparent' },
    compactSelected: { backgroundColor: '#ffbb8624' },
    label: {
        color: colors.text,
        fontSize: 16,
        fontVariant: ['tabular-nums'],
    },
    compactLabel: { color: colors.secondary },
    selectedLabel: {
        color: colors.accent,
        fontWeight: '600',
    },
    dimmed: { opacity: 0.6 },
});

export default styles;
