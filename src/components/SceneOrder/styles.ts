import { StyleSheet } from 'react-native';
import { colors } from '../../theme';

export default StyleSheet.create({
    content: { paddingHorizontal: 16, paddingBottom: 12, gap: 8 },
    list: { backgroundColor: colors.input, borderRadius: 16, paddingHorizontal: 8 },
    row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
    separator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
    name: { color: colors.text, fontSize: 16, flex: 1, paddingHorizontal: 8 },
    button: {
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 11,
        backgroundColor: colors.surface,
    },
    chevron: { width: 10, height: 10, borderTopWidth: 2, borderLeftWidth: 2, borderColor: colors.text },
    up: { transform: [{ translateY: 2 }, { rotate: '45deg' }] },
    down: { transform: [{ translateY: -2 }, { rotate: '225deg' }] },
    pressed: { opacity: 0.55 },
    disabled: { opacity: 0.33 },
    reset: { minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8 },
    resetLabel: { color: colors.accent, fontSize: 15, textAlign: 'center' },
});
