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
            name: 'Тревожность', sceneId: 'relax', color: '#52657f85',
            shape: { widthRatio: 1.03, heightRatio: 0.97, squareness: 0.05, lobes: 0.025, spikes: 0.52, asymmetry: 0.065, angle: -0.08 },
            light: { intensity: 0.6, spread: 0.74, speed: 0.8, pulse: 0.09, drift: 9, shimmer: 0.42, direction: -12 },
        },
        {
            name: 'Собранность', sceneId: 'focus', color: '#7c816078',
            shape: { widthRatio: 0.95, heightRatio: 1.02, squareness: 0.88, lobes: 0, spikes: 0, asymmetry: 0.015, angle: 0.18 },
            light: { intensity: 0.69, spread: 0.7, speed: 0.25, pulse: 0.035, drift: 2, shimmer: 0.06, direction: -10 },
        },
        {
            name: 'Воодушевление', sceneId: 'groove', color: '#a7725185',
            shape: { widthRatio: 0.98, heightRatio: 1.06, squareness: 0.12, lobes: 0.19, spikes: 0.05, asymmetry: 0.02, angle: 0.37 },
            light: { intensity: 0.82, spread: 0.99, speed: 0.48, pulse: 0.1, drift: 14, shimmer: 0.28, direction: 6 },
        },
    ],
    [
        {
            name: 'Рассеянность', sceneId: 'solfeggio', color: '#74748972',
            shape: { widthRatio: 1.07, heightRatio: 0.96, squareness: 0.06, lobes: 0.09, spikes: 0.025, asymmetry: 0.18, angle: -0.43 },
            light: { intensity: 0.46, spread: 1.16, speed: 0.38, pulse: 0.075, drift: 10, shimmer: 0.24, direction: -2 },
        },
        {
            name: 'Спокойствие', sceneId: 'evening-lamp', color: '#94644472',
            shape: { widthRatio: 1, heightRatio: 1, squareness: 0, lobes: 0.006, spikes: 0, asymmetry: 0.012, angle: 0 },
            light: { intensity: 0.63, spread: 1.15, speed: 0.18, pulse: 0.045, drift: 3, shimmer: 0.04, direction: 0 },
        },
        {
            name: 'Лёгкость', sceneId: 'rain', color: '#74988776',
            shape: { widthRatio: 0.84, heightRatio: 1.09, squareness: 0.02, lobes: 0.035, spikes: 0, asymmetry: 0.16, angle: 0.62 },
            light: { intensity: 0.72, spread: 1.08, speed: 0.32, pulse: 0.075, drift: 8, shimmer: 0.15, direction: 5 },
        },
    ],
    [
        {
            name: 'Усталость', sceneId: 'sleep', color: '#53506168',
            shape: { widthRatio: 1.11, heightRatio: 0.68, squareness: 0.28, lobes: 0.02, spikes: 0, asymmetry: 0.07, angle: 0.22 },
            light: { intensity: 0.26, spread: 1.32, speed: 0.11, pulse: 0.021, drift: 2, shimmer: 0.02, direction: 11 },
        },
        {
            name: 'Сонливость', sceneId: 'sleep', color: '#4e59776c',
            shape: { widthRatio: 1.08, heightRatio: 0.84, squareness: 0.05, lobes: 0.01, spikes: 0, asymmetry: 0.095, angle: -0.25 },
            light: { intensity: 0.35, spread: 1.2, speed: 0.13, pulse: 0.028, drift: 3, shimmer: 0.025, direction: 6 },
        },
        {
            name: 'Уют', sceneId: 'night-train', color: '#996c5a75',
            shape: { widthRatio: 1.09, heightRatio: 0.91, squareness: 0.56, lobes: 0.015, spikes: 0, asymmetry: 0.045, angle: -0.15 },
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
