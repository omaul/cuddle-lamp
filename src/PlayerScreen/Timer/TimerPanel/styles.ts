import { StyleSheet } from 'react-native';
import { colors } from '../../../theme';

const styles = StyleSheet.create({
    choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingBottom: 12 },
    customTimer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 16,
        paddingBottom: 4,
    },
    timerInput: { flexGrow: 1 },
    timerInputHint: { width: '100%', color: colors.secondary, fontSize: 14 },
});

export default styles;
