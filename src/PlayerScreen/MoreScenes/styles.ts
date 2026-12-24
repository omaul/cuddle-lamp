import { StyleSheet } from 'react-native';
import { colors } from '../../theme';

const styles = StyleSheet.create({
    page: { flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center', gap: 16, paddingTop: 4 },
    title: { color: colors.text, fontSize: 32, fontWeight: '700', letterSpacing: -0.8 },
    error: { color: colors.error, fontSize: 16 },
    scroll: { flex: 1 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
    icon: { width: 24, height: 24 },
    checkmark: { color: colors.accent, fontSize: 14 },
});

export default styles;
