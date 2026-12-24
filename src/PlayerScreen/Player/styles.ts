import { StyleSheet } from 'react-native';
import { colors } from '../../theme';

const styles = StyleSheet.create({
    visualSpace: { flex: 1 },
    controls: { flexGrow: 0, flexShrink: 1 },
    controlsContent: { gap: 8 },
    toneControls: { flex: 1 },
    toneControlsWide: { width: '47%', alignSelf: 'flex-end' },
    toneControlsContent: { flexGrow: 1, justifyContent: 'flex-end', gap: 8 },
    heading: { gap: 3, paddingVertical: 4 },
    toneHeading: { paddingTop: 6, paddingHorizontal: 8 },
    title: { color: colors.text, fontSize: 32, fontWeight: '700', letterSpacing: -0.8, textAlign: 'center' },
    toneTitle: { fontSize: 26, fontWeight: '600', letterSpacing: -0.5, textAlign: 'left' },
    status: { color: colors.secondary, fontSize: 14, textAlign: 'center' },
    error: { color: colors.error, fontSize: 16 },
    transport: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    thermalTransport: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 8 },
    thermalTitle: { flexShrink: 1, color: '#ffead2', fontSize: 24, fontWeight: '600' },
});

export default styles;
