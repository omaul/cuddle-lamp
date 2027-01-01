import { StyleSheet } from 'react-native';
import { WHEEL_HEIGHT } from '../../../components/Wheel/styles';
import { colors, fontSizes, radii, spacing } from '../../../theme';

const styles = StyleSheet.create({
    container: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: spacing.lg },
    // Остаток стоит на месте колеса: при включении и выключении лист не прыгает.
    running: { height: WHEEL_HEIGHT },
    // Равные части сверху и снизу держат цифры с кнопками ровно посередине, приписка их не сдвигает.
    above: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
    below: { flex: 1 },
    total: { color: colors.secondary, fontSize: fontSizes.body },
    controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
    time: { flexShrink: 1, color: colors.text, fontSize: 60, fontWeight: '600', fontVariant: ['tabular-nums'] },
    step: {
        width: 64,
        height: 64,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 32,
        backgroundColor: colors.selected,
    },
    stepLine: { position: 'absolute', width: 18, height: 2, borderRadius: radii.sm, backgroundColor: colors.text },
    verticalStepLine: { transform: [{ rotate: '90deg' }] },
    disabled: { opacity: 0.45 },
});

export default styles;
