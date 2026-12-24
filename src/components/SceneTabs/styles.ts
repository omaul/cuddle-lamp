import { StyleSheet } from 'react-native';
import { colors, fontSizes, spacing } from '../../theme';
import { RAIL_FADE_HEIGHT, RAIL_PADDING } from './getRailFade';

export const BAR_MAX_WIDTH = 720;
export const BAR_PADDING = 4;

const styles = StyleSheet.create({
    bar: {
        width: '100%',
        maxWidth: BAR_MAX_WIDTH,
        alignSelf: 'center',
        flexDirection: 'row',
        alignItems: 'stretch',
        padding: BAR_PADDING,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
        borderRadius: 27,
        backgroundColor: colors.surface,
    },
    rail: {
        borderRightWidth: StyleSheet.hairlineWidth,
        borderRightColor: colors.border,
        backgroundColor: colors.surface,
    },
    railGroup: { padding: RAIL_PADDING },
    railDivider: { height: StyleSheet.hairlineWidth, marginHorizontal: 16, backgroundColor: colors.border },
    railScenes: { flex: 1 },
    railFade: { position: 'absolute', right: 0, left: 0, height: RAIL_FADE_HEIGHT },
    railTopFade: { top: 0, backgroundImage: `linear-gradient(180deg, ${colors.surface} 0%, ${colors.surface}00 100%)` },
    railBottomFade: { bottom: 0, backgroundImage: `linear-gradient(0deg, ${colors.surface} 0%, ${colors.surface}00 100%)` },
    tab: {
        flex: 1,
        minHeight: 48,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: spacing.xs,
        paddingHorizontal: 2,
        borderRadius: 23,
        gap: 2,
    },
    railTab: { flex: 0, minHeight: 56, borderRadius: 18, gap: 3 },
    iconTab: { minHeight: 44, borderRadius: 16 },
    selectedTab: { backgroundColor: colors.selected },
    icon: { width: 23, height: 23 },
    label: { color: colors.secondary, fontSize: fontSizes.caption, fontWeight: '500', textAlign: 'center' },
    selectedLabel: { color: colors.accent, fontWeight: '600' },
});

export default styles;
