import { StyleSheet } from 'react-native';
import { colors } from '../../theme';

const styles = StyleSheet.create({
    row: {
        minHeight: 52,
        paddingHorizontal: 16,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
    },
    content: { flex: 1, gap: 4 },
    title: { color: colors.text, fontSize: 16, fontWeight: '500', flexShrink: 1 },
    selectedTitle: { color: colors.accent },
    detail: { color: colors.secondary, fontSize: 14 },
    pressed: { opacity: 0.58 },
});

export default styles;
