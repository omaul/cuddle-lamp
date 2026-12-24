import { StyleSheet } from 'react-native';
import { colors } from '../../../theme';

const styles = StyleSheet.create({
    button: {
        backgroundColor: colors.accent,
        width: 52,
        height: 52,
        borderRadius: 26,
        alignItems: 'center',
        justifyContent: 'center',
    },
    thermalButton: { backgroundColor: '#f5bc79', borderWidth: 1, borderColor: '#ffe5ba' },
    toneButton: { backgroundColor: '#ffbb861a', borderWidth: 1, borderColor: '#ffbb8666' },
    disabled: { opacity: 0.58 },
});

export default styles;
