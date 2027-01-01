import { StyleSheet } from 'react-native';
import { colors } from '../../theme';

const styles = StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    homeHeader: { zIndex: 1 },
    brand: { flexShrink: 1, color: colors.text, fontSize: 20, fontWeight: '600' },
    homeButton: { flexShrink: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 10 },
    floatingHomeButton: {
        minWidth: 46,
        justifyContent: 'center',
        paddingHorizontal: 0,
        borderRadius: 16,
        backgroundColor: colors.surface,
    },
    homeTitle: { color: colors.text, fontSize: 16, fontWeight: '500', flexShrink: 1 },
    actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    menuButton: {
        minWidth: 46,
        minHeight: 44,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 16,
        backgroundColor: colors.surface,
    },
    transparentMenuButton: { backgroundColor: 'transparent' },
    menuIcon: { gap: 4 },
    menuLine: { width: 18, height: 2, borderRadius: 1, backgroundColor: colors.text },
});

export default styles;
