import { StyleSheet } from 'react-native';
import { colors, radii } from '../../../theme';

const styles = StyleSheet.create({
    button: {
        minWidth: 46,
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radii.md,
        backgroundColor: colors.surface,
    },
    transparentButton: { backgroundColor: 'transparent' },
});

export default styles;
