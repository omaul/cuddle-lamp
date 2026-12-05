export interface LampOutline {
    widthRatio: number;
    heightRatio: number;
    squareness: number;
    lobes: number;
    spikes: number;
    asymmetry: number;
    angle: number;
}

export const MOOD_MATRIX = [
    [
        {
            name: 'Тревожность', motion: 'tremble', sceneId: 'relax', color: '#343c71', glow: '#95c9ff',
            fold: { angle: -60, elevation: -0.04 },
            light: { intensity: 0.6, spread: 0.74, speed: 0.8, pulse: 0.09, drift: 9, shimmer: 0.42, direction: -12 },
        },
        {
            name: 'Собранность', motion: 'align', sceneId: 'focus', color: '#324e4c', glow: '#baf7c0',
            fold: { angle: -8, elevation: 0 },
            light: { intensity: 0.69, spread: 0.7, speed: 0.25, pulse: 0.035, drift: 2, shimmer: 0.06, direction: -10 },
        },
        {
            name: 'Воодушевление', motion: 'surge', sceneId: 'groove', color: '#9d3e2d', glow: '#ffe07c',
            fold: { angle: -44, elevation: -0.09 },
            light: { intensity: 0.82, spread: 0.99, speed: 0.48, pulse: 0.1, drift: 14, shimmer: 0.28, direction: 6 },
        },
    ],
    [
        {
            name: 'Рассеянность', motion: 'wander', sceneId: 'solfeggio', color: '#514271', glow: '#dcb2ff',
            fold: { angle: 32, elevation: -0.02 },
            light: { intensity: 0.46, spread: 1.16, speed: 0.38, pulse: 0.075, drift: 10, shimmer: 0.24, direction: -2 },
        },
        {
            name: 'Спокойствие', motion: 'breathe', sceneId: 'evening-lamp', color: '#cd5819', glow: '#ffb841',
            fold: { angle: -12, elevation: 0.04 },
            light: { intensity: 0.63, spread: 1.15, speed: 0.18, pulse: 0.045, drift: 3, shimmer: 0.04, direction: 0 },
        },
        {
            name: 'Лёгкость', motion: 'float', sceneId: 'rain', color: '#23686b', glow: '#a8ffdf',
            fold: { angle: -35, elevation: -0.1 },
            light: { intensity: 0.72, spread: 1.08, speed: 0.32, pulse: 0.075, drift: 8, shimmer: 0.15, direction: 5 },
        },
    ],
    [
        {
            name: 'Усталость', motion: 'sink', sceneId: 'sleep', color: '#423849', glow: '#b49ca8',
            fold: { angle: 7, elevation: 0.2 },
            light: { intensity: 0.26, spread: 1.32, speed: 0.11, pulse: 0.021, drift: 2, shimmer: 0.02, direction: 11 },
        },
        {
            name: 'Сонливость', motion: 'sway', sceneId: 'sleep', color: '#2c365e', glow: '#a6afff',
            fold: { angle: 19, elevation: 0.14 },
            light: { intensity: 0.35, spread: 1.2, speed: 0.13, pulse: 0.028, drift: 3, shimmer: 0.025, direction: 6 },
        },
        {
            name: 'Уют', motion: 'flicker', sceneId: 'night-train', color: '#733a38', glow: '#ffa47c',
            fold: { angle: -19, elevation: 0.1 },
            light: { intensity: 0.56, spread: 1.22, speed: 0.15, pulse: 0.04, drift: 4, shimmer: 0.095, direction: 9 },
        },
    ],
] as const;

export const MOODS = MOOD_MATRIX.flat();
export const MOOD_ROW_COUNT = MOOD_MATRIX.length;
export const MOOD_COLUMN_COUNT = MOOD_MATRIX[0].length;
export const DEFAULT_MOOD_INDEX = MOODS.findIndex(mood => mood.sceneId === 'evening-lamp');

export function getMoodIndex(row: number, column: number): number {
    return row * MOOD_COLUMN_COUNT + column;
}

export function getMoodCoordinates(index: number) {
    return { row: Math.floor(index / MOOD_COLUMN_COUNT), column: index % MOOD_COLUMN_COUNT };
}
