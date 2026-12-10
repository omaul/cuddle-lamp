import { StyleSheet } from 'react-native';
import { colors } from '../../theme';

export const BAR_WIDTH = 100;
export const BAR_EDGE = 16;
export const BAR_MIN_HEIGHT = 52;

export default StyleSheet.create({
    area: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
    bar: {
        position: 'absolute',
        right: BAR_EDGE,
        bottom: BAR_EDGE,
        width: BAR_WIDTH,
        maxWidth: '100%',
        minHeight: BAR_MIN_HEIGHT,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        padding: 6,
        borderRadius: BAR_MIN_HEIGHT / 2,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
        backgroundColor: colors.selected,
        boxShadow: '0 6px 20px #00000080',
    },
    hidden: { opacity: 0 },
    info: { flex: 1, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20 },
    icon: { width: 22, height: 22, tintColor: colors.accent },
    play: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.accent,
    },
    pressed: { opacity: 0.58 },
});
