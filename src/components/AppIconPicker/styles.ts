import { StyleSheet } from 'react-native';
import { colors } from '../../theme';

export default StyleSheet.create({
    grid: { justifyContent: 'center', flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, paddingBottom: 24, rowGap: 18 },
    option: { width: '33.33%', alignItems: 'center', gap: 6 },
    heading: { color: colors.text, fontSize: 16, fontWeight: '500', marginHorizontal: 20, marginBottom: 14 },
    caption: { color: colors.secondary, fontSize: 11, textAlign: 'center' },
    pressed: { opacity: 0.65 },
    frame: { padding: 3, borderWidth: 2, borderColor: 'transparent', borderRadius: 22 },
    selected: { borderColor: colors.accent },
    image: { width: 72, height: 72, borderRadius: 17, borderCurve: 'continuous' },
    title: { color: colors.secondary, fontSize: 13, textAlign: 'center' },
    selectedTitle: { color: colors.accent, fontWeight: '600' },
});
