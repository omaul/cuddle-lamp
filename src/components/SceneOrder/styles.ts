import { StyleSheet } from 'react-native';
import { colors } from '../../theme';

export default StyleSheet.create({
    content: { flexShrink: 1, paddingBottom: 12, gap: 8 },
    hint: { color: colors.secondary, fontSize: 14, marginHorizontal: 24 },
    list: { backgroundColor: colors.selected, borderRadius: 16, marginHorizontal: 16 },
    row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.selected },
    first: { borderTopLeftRadius: 16, borderTopRightRadius: 16 },
    last: { borderBottomLeftRadius: 16, borderBottomRightRadius: 16 },
    placeholder: { backgroundColor: colors.surface },
    placeholderName: { color: colors.secondary },
    hidden: { opacity: 0 },
    preview: {
        position: 'absolute',
        left: 0,
        right: 0,
        backgroundColor: colors.accentSurface,
        borderRadius: 12,
        boxShadow: '0 3px 8px #00000050',
    },
    separator: {
        position: 'absolute',
        top: 0,
        left: 12,
        right: 12,
        height: StyleSheet.hairlineWidth,
        backgroundColor: colors.border,
    },
    name: { color: colors.text, fontSize: 16, flex: 1, paddingVertical: 12, paddingLeft: 12 },
    handle: {
        width: 52,
        alignSelf: 'stretch',
        alignItems: 'center',
        justifyContent: 'center',
    },
    grip: { gap: 3 },
    gripLine: { width: 18, height: 2, borderRadius: 1, backgroundColor: colors.secondary },
    activeGripLine: { backgroundColor: colors.accent },
    focused: { outlineWidth: 2, outlineOffset: -2, outlineColor: colors.text, outlineStyle: 'solid' },
    disabled: { opacity: 0.33 },
    reset: { minHeight: 44, justifyContent: 'center', alignItems: 'center', marginHorizontal: 16, borderRadius: 22 },
    resetLabel: { color: colors.accent, fontSize: 15, textAlign: 'center' },
});
