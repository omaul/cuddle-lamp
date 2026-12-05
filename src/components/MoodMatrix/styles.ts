import { StyleSheet } from 'react-native';

export const MARKER_SIZE = 30;

export default StyleSheet.create({
    matrix: {
        width: '100%',
        height: 184,
        direction: 'ltr',
        borderRadius: 24,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: '#3e332c',
        backgroundColor: '#211c19',
        overflow: 'hidden',
    },
    row: { flex: 1, flexDirection: 'row' },
    cell: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dot: { width: 8, height: 8, borderRadius: 4, opacity: 0.8 },
    selectedDot: { width: 12, height: 12, borderRadius: 6, opacity: 1 },
    marker: {
        position: 'absolute',
        top: 0,
        left: 0,
        width: MARKER_SIZE,
        height: MARKER_SIZE,
        borderRadius: MARKER_SIZE / 2,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
    },
    markerDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#fff5e8' },
    selectedMarkerDot: { width: 11, height: 11, borderRadius: 5.5 },
    touchSurface: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
    },
});
