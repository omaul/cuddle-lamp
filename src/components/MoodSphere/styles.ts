import { StyleSheet } from 'react-native';

export const SPHERE_SIZE = 178;

export default StyleSheet.create({
    sphereArea: { alignSelf: 'center', alignItems: 'center', paddingHorizontal: 24, paddingTop: 18, paddingBottom: 18 },
    shadow: {
        position: 'absolute',
        bottom: 11,
        alignSelf: 'center',
        height: 15,
        backgroundImage: 'radial-gradient(ellipse closest-side at 50% 40%, #070605e6 0%, #0806048c 46%, #08060400 100%)',
    },
    lamp: { position: 'relative' },
    fallbackLamp: {
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: '#f5ebe456',
        overflow: 'hidden',
    },
    glass: {
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: '#d8ccbe24',
    },
    texture: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
    lighting: {
        position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
        backgroundImage: 'radial-gradient(ellipse at 32% 24%, #fff0de48 0%, #fff1df18 29%, #261d2612 52%, #19142193 88%, #211a24a8 100%)',
    },
    windowReflection: {
        position: 'absolute', top: '19%', left: '18%', width: '24%', height: '8%',
        transform: [{ rotate: '-31deg' }],
        backgroundImage: 'radial-gradient(ellipse closest-side, #fff8f1ba 0%, #fff6ec55 48%, #fff6ec00 100%)',
    },
    pinReflection: {
        position: 'absolute', top: '32%', left: '23%', width: '3.2%', height: '3.2%',
        backgroundImage: 'radial-gradient(circle closest-side, #fffefaee 0%, #fff9eb85 48%, #fff9eb00 100%)',
    },
});
