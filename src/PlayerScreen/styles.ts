import { StyleSheet } from 'react-native';
import { colors } from '../theme';

const styles = StyleSheet.create({
    screen: { flex: 1 },
    mainView: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
    homeScreen: { backgroundColor: colors.background },
    content: {
        flex: 1,
        width: '100%',
        maxWidth: 600,
        alignSelf: 'center',
        paddingHorizontal: 20,
        paddingVertical: 8,
        gap: 8,
    },
    wideContent: { maxWidth: 1240, paddingHorizontal: 32, paddingVertical: 16, gap: 16 },
    homeContent: { paddingHorizontal: 0, paddingVertical: 0 },
});

export default styles;
