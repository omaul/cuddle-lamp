import { StyleSheet } from 'react-native';
import { colors } from '../../theme';

const styles = StyleSheet.create({
    bar: {
        flexDirection: 'row',
        alignItems: 'stretch',
        padding: 4,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
        borderRadius: 27,
        backgroundColor: colors.surface,
    },
    tab: {
        flex: 1,
        minHeight: 48,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 4,
        paddingHorizontal: 2,
        borderRadius: 23,
        gap: 2,
    },
    selectedTab: { backgroundColor: colors.selected },
    pressed: { opacity: 0.62 },
    icon: { width: 23, height: 23, tintColor: colors.secondary },
    selectedIcon: { tintColor: colors.accent },
    label: { color: colors.secondary, fontSize: 11, fontWeight: '500', textAlign: 'center' },
    selectedLabel: { color: colors.accent, fontWeight: '600' },
});

export default styles;
