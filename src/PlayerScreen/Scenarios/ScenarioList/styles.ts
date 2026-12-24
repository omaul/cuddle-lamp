import { StyleSheet } from 'react-native';
import { colors } from '../../../theme';

const styles = StyleSheet.create({
    list: { gap: 8, paddingHorizontal: 16, paddingBottom: 12 },
    row: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, borderRadius: 18 },
});

export default styles;
