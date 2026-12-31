import { StyleSheet } from 'react-native';

const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;

export default StyleSheet.create({
    positioned: { position: 'absolute' },
    rainGlow: {
        ...fill,
        backgroundImage: 'radial-gradient(ellipse closest-side at 48% 57%, #263f4e 0%, #1c2c37 40%, #1a253025 78%, #1a253000 100%)',
    },
    rainHaze: {
        ...fill,
        backgroundImage: 'radial-gradient(ellipse closest-side at 70% 36%, #5684a027 0%, #5684a018 32%, #5684a000 100%)',
    },
    grain: {
        position: 'absolute',
        borderRadius: 2,
        backgroundColor: '#b6d7e3',
        transform: [{ rotate: '-18deg' }],
    },
    rippleOuter: {
        ...fill,
        borderRadius: 300,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: '#8ebac294',
    },
    rippleMiddle: {
        position: 'absolute',
        top: '12%',
        right: '12%',
        bottom: '12%',
        left: '12%',
        borderRadius: 300,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: '#a2cad08a',
    },
    rippleInner: {
        position: 'absolute',
        top: '25%',
        right: '25%',
        bottom: '25%',
        left: '25%',
        borderRadius: 300,
        borderWidth: 1,
        borderColor: '#adccd037',
    },
});
