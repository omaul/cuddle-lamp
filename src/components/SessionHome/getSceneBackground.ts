import { colors } from '../../theme';

const BACKGROUNDS: Readonly<Record<string, string>> = {
    focus: '#302b21',
    relax: '#332624',
    sleep: '#202737',
    'night-train': '#212d34',
    rain: '#20322e',
    groove: '#35291f',
    solfeggio: '#302730',
    'evening-lamp': '#35281d',
};

/** Цвет карточки под картинкой сцены. */
export function getSceneBackground(sceneId: string): string {
    return BACKGROUNDS[sceneId] ?? colors.selected;
}
