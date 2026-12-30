import { StyleSheet } from 'react-native';
import { colors } from '../../theme';

export default StyleSheet.create({
    home: { flex: 1 },
    content: { gap: 8 },
    growing: { flexGrow: 1 },
    centered: { justifyContent: 'center' },
    columns: { flex: 1, flexDirection: 'row' },
    sceneSections: { gap: 20 },
    status: { gap: 5 },
    section: { gap: 8 },
    sectionTitle: { color: colors.text, fontSize: 17, fontWeight: '600', flexShrink: 1 },
    sceneGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8, marginHorizontal: -4 },
    fourColumns: { width: '25%' },
    sceneColumn: { width: '50%', paddingHorizontal: 4 },
    sceneTile: {
        minHeight: 102,
        flexGrow: 1,
        borderRadius: 17,
        borderWidth: 1,
        borderColor: 'transparent',
        justifyContent: 'flex-end',
        overflow: 'hidden',
    },
    spaciousTile: { aspectRatio: 1.75 },
    fourColumnsTile: { aspectRatio: 1.05 },
    activeTile: { borderColor: '#aa8264' },
    sceneArtwork: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
    sceneCaption: {
        paddingHorizontal: 13,
        paddingTop: 16,
        paddingBottom: 10,
        backgroundImage: 'linear-gradient(180deg, #12101300 0%, #121013bd 100%)',
    },
    sceneLabel: { color: colors.text, fontSize: 15, fontWeight: '500' },
    secondary: { color: colors.secondary, fontSize: 14 },
    error: { color: colors.error, fontSize: 15 },
});
