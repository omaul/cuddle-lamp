import { StyleSheet } from 'react-native';
import { colors } from '../../theme';

const styles = StyleSheet.create({
    layout: { flex: 1, justifyContent: 'flex-end' },
    backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#00000070' },
    dismissArea: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
    sheet: {
        width: '100%',
        maxWidth: 600,
        maxHeight: '85%',
        alignSelf: 'center',
        backgroundColor: colors.surface,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
        borderTopLeftRadius: 26,
        borderTopRightRadius: 26,
        overflow: 'hidden',
    },
    layoutWide: { justifyContent: 'center' },
    sheetWide: {
        maxWidth: 520,
        borderWidth: StyleSheet.hairlineWidth,
        borderBottomLeftRadius: 26,
        borderBottomRightRadius: 26,
        paddingBottom: 12,
    },
    content: { flexShrink: 1 },
    sceneOrderPanel: { flexShrink: 1 },
    grabArea: { height: 36, alignItems: 'center', justifyContent: 'center' },
    grabber: { width: 36, height: 4, borderRadius: 2, backgroundColor: colors.secondary },
    header: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 56, marginBottom: 8 },
    title: { color: colors.text, fontSize: 18, fontWeight: '600', textAlign: 'center' },
    back: {
        position: 'absolute',
        top: 0,
        left: 12,
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

export default styles;
