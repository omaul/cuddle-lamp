import { StyleSheet } from 'react-native';
import { colors } from '../../../theme';

const styles = StyleSheet.create({
    tools: { backgroundColor: colors.surface, borderRadius: 20 },
    toolsValue: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    toolsLabel: { color: colors.secondary, fontSize: 14 },
});

export default styles;
