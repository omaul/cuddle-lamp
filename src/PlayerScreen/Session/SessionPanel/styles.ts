import { StyleSheet } from 'react-native';
import { colors } from '../../../theme';

const styles = StyleSheet.create({
    status: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    stageName: { color: colors.text, fontSize: 16, fontWeight: '500', flexShrink: 1 },
    stageTime: { gap: 2 },
    stageTimeLabel: { color: colors.secondary, fontSize: 14 },
    stageCountdown: { color: colors.accent, fontSize: 24, fontVariant: ['tabular-nums'], fontWeight: '600' },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});

export default styles;
