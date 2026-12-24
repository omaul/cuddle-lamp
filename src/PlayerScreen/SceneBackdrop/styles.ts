import { StyleSheet } from 'react-native';

const styles = StyleSheet.create({
    artwork: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
    scrim: {
        position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
        backgroundImage: 'linear-gradient(180deg, #15121080 0%, #15121000 23%, #15121000 53%, #151210b8 100%)',
    },
    sideScrim: {
        position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
        backgroundImage: 'linear-gradient(90deg, #15121000 0%, #15121000 45%, #151210b8 72%, #151210b8 100%)',
    },
    scrimLargeText: {
        backgroundImage:
            'linear-gradient(180deg, #151210a6 0%, #15121085 27%, #15121000 40%, #15121036 47%, #151210cc 63%, #151210b8 100%)',
    },
});

/** Тёплая подсветка под фигурой. Положение задано в процентах от картинки. */
export const getGlow = (x: number, y: number) => ({
    backgroundColor: '#231f1c',
    backgroundImage: `radial-gradient(ellipse at ${x.toFixed(1)}% ${y.toFixed(1)}%, #46352b 0%, #312722 45%, #231f1c 82%)`,
});

export default styles;
