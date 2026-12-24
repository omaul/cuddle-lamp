import { StyleSheet } from 'react-native';
import { colors } from '../../theme';

const styles = StyleSheet.create({
    chevron: {
        width: 10,
        height: 10,
        borderBottomWidth: 2,
        borderLeftWidth: 2,
        borderColor: colors.text,
        transform: [{ rotate: '45deg' }],
    },
    down: { borderColor: colors.secondary, transform: [{ rotate: '-45deg' }] },
    forward: { borderColor: colors.secondary, transform: [{ rotate: '225deg' }] },
});

export default styles;
