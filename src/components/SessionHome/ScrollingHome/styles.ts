import { StyleSheet } from 'react-native';

const styles = StyleSheet.create({
    body: { gap: 16 },
    spaciousBody: { flexGrow: 1, justifyContent: 'center', gap: 24 },
    miniPlayer: { position: 'absolute' },
    // В конце прокрутки мини-плеер не должен закрывать последние сцены.
    miniPlayerSpace: { height: 60 },
});

export default styles;
