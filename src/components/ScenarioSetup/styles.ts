import { StyleSheet } from 'react-native';
import { colors } from '../../theme';

export default StyleSheet.create({
    content: { gap: 12, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16 },
    label: { color: colors.secondary, fontSize: 14 },
    choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    durations: { flexDirection: 'row', gap: 12 },
    field: { flex: 1, gap: 6 },
    error: { color: colors.error, fontSize: 14 },
});
