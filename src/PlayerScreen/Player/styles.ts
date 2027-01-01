import { StyleSheet } from 'react-native';
import { colors, fontSizes, spacing } from '../../theme';

const styles = StyleSheet.create({
    layout: { flex: 1, gap: spacing.sm },
    landscapeLayout: { flexDirection: 'row', gap: spacing.xl },
    stage: { flex: 1 },
    controls: { width: '100%', alignSelf: 'center', flexShrink: 1, gap: spacing.sm },
    /** Отступ сверху не даёт высокой колонке зайти под кнопку полного экрана. */
    sideControls: { alignSelf: 'stretch', flexShrink: 0, justifyContent: 'flex-end', paddingTop: 44 + spacing.sm },
    blocks: { gap: spacing.sm },
    scroll: { flexGrow: 0, flexShrink: 1 },
    heading: {
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.md,
        paddingVertical: spacing.xs,
        paddingLeft: spacing.xs,
    },
    titles: { flex: 1, gap: 3 },
    title: { color: colors.text, fontSize: fontSizes.display, fontWeight: '700', letterSpacing: -0.8 },
    smallTitle: { fontSize: fontSizes.title, fontWeight: '600', letterSpacing: -0.5 },
    status: { color: colors.secondary, fontSize: fontSizes.small },
    error: { color: colors.error, fontSize: fontSizes.body },
});

export default styles;
