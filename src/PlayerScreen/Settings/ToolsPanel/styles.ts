import { StyleSheet } from 'react-native';
import { colors } from '../../../theme';

const styles = StyleSheet.create({
    heading: { color: colors.text, fontSize: 17, fontWeight: '600', marginTop: 5, marginBottom: 8, marginHorizontal: 16 },
    choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingBottom: 12 },
    input: {
        color: colors.secondary,
        backgroundColor: colors.surface,
        padding: 16,
        borderRadius: 16,
        minHeight: 100,
        maxHeight: 220,
        textAlignVertical: 'top',
    },
});

export default styles;
