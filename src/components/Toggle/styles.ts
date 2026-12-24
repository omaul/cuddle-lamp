import { StyleSheet } from 'react-native';
import { colors, radii, spacing } from '../../theme';

const styles = StyleSheet.create({
    frame: { padding: spacing.xs, margin: -spacing.xs, borderRadius: radii.lg },
    focused: { outlineWidth: 2, outlineColor: colors.text, outlineStyle: 'solid' },
    track: { width: 44, height: 26, padding: 3, borderRadius: 13, backgroundColor: colors.border },
    trackOn: { alignItems: 'flex-end', backgroundColor: colors.accent },
    thumb: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.text },
});

export default styles;
