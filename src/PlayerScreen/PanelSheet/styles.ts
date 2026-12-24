import { StyleSheet } from 'react-native';
import { colors, fontSizes, radii, spacing } from '../../theme';

const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;

const styles = StyleSheet.create({
    host: fill,
    layout: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    bottomLayout: { justifyContent: 'flex-end' },
    sideLayout: { alignItems: 'flex-end' },
    popoverLayout: { justifyContent: 'flex-start', alignItems: 'flex-end' },
    backdrop: { ...fill, backgroundColor: '#00000070' },
    lightBackdrop: { backgroundColor: '#00000030' },
    dismissArea: fill,
    sheet: { backgroundColor: colors.surface, borderColor: colors.border, overflow: 'hidden' },
    bottomSheet: {
        width: '100%',
        maxWidth: 600,
        maxHeight: '85%',
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopLeftRadius: radii.xl,
        borderTopRightRadius: radii.xl,
    },
    sideSheet: {
        flexDirection: 'row',
        height: '100%',
        borderLeftWidth: StyleSheet.hairlineWidth,
        borderTopLeftRadius: radii.xl,
        borderBottomLeftRadius: radii.xl,
    },
    window: {
        width: '88%',
        maxWidth: 520,
        maxHeight: '82%',
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: radii.xl,
        paddingBottom: spacing.md,
    },
    popover: {
        width: 300,
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: radii.lg,
        boxShadow: '0 10px 32px #00000080',
    },
    content: { flexGrow: 1, flexShrink: 1 },
    panel: { flexShrink: 1 },
    grabArea: { height: 36, alignItems: 'center', justifyContent: 'center' },
    sideGrabArea: { width: 28, alignItems: 'center', justifyContent: 'center' },
    grabber: { width: 36, height: 4, borderRadius: 2, backgroundColor: colors.secondary },
    sideGrabber: { width: 4, height: 36 },
    header: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 56, marginBottom: spacing.sm },
    windowHeader: { marginTop: spacing.sm },
    title: { color: colors.text, fontSize: fontSizes.heading, fontWeight: '600', textAlign: 'center' },
    back: {
        position: 'absolute',
        top: 0,
        left: 12,
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    close: {
        position: 'absolute',
        top: 0,
        right: 12,
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    closeLine: { position: 'absolute', width: 16, height: 2, borderRadius: 1, backgroundColor: colors.secondary },
    closeLineDown: { transform: [{ rotate: '45deg' }] },
    closeLineUp: { transform: [{ rotate: '-45deg' }] },
});

export default styles;
