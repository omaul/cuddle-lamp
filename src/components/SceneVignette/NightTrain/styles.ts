import { StyleSheet } from 'react-native';

const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;
const star = { position: 'absolute', borderRadius: 2, backgroundColor: '#b8c8d4' } as const;

export default StyleSheet.create({
    window: {
        position: 'absolute',
        top: 5,
        right: 5,
        bottom: 5,
        left: 5,
        borderRadius: 26,
        overflow: 'hidden',
    },
    frame: {
        ...fill,
        borderWidth: 1,
        borderColor: '#7583967d',
        borderRadius: 31,
    },
    skyGlow: {
        ...fill,
        backgroundImage: 'radial-gradient(ellipse at 68% 56%, #b4a4a13b 0%, #63759028 40%, #63759000 69%)',
    },
    skyStars: fill,
    firstStar: { ...star, top: '15%', left: '61%', width: 1, height: 1 },
    secondStar: { ...star, top: '32%', left: '39%', width: 1.2, height: 1.2 },
    thirdStar: { ...star, top: '26%', left: '87%', width: 1.3, height: 1.3 },
    strip: { position: 'absolute', top: 0, left: 0, flexDirection: 'row' },
    land: { position: 'absolute', right: 0, left: 0, bottom: 0 },
    distantLand: { top: '61%' },
    nearLand: { top: '92%' },
    hill: { position: 'absolute', bottom: 0 },
    lamp: { position: 'absolute', borderRadius: 2, backgroundColor: '#e1ab7e', opacity: 0.8 },
    pole: { position: 'absolute', left: -1.5, width: 3, borderRadius: 1.5 },
    crossarm: { position: 'absolute', height: 1.65, borderRadius: 1 },
    wire: { position: 'absolute', height: 0.75, opacity: 0.8 },
    reflection: {
        ...fill,
        backgroundImage: 'linear-gradient(135deg, #e2e8ed15 0%, #e2e8ed06 25%, #e2e8ed00 61%)',
    },
});
