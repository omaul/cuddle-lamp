import { StyleSheet } from 'react-native';
import { colors, spacing } from '../theme';

const styles = StyleSheet.create({
    screen: { flex: 1 },
    frame: { flex: 1, flexDirection: 'row' },
    main: { flex: 1 },
    mainView: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
    homeScreen: { backgroundColor: colors.background },
    content: { flex: 1, gap: spacing.sm },
    spaciousContent: { gap: spacing.lg },
    floatingHeader: { position: 'absolute' },
});

export default styles;
