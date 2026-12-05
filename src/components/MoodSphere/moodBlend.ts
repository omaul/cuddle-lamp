import { interpolateColor } from 'react-native-reanimated';
import { MOOD_COLUMN_COUNT, MOOD_MATRIX, MOOD_ROW_COUNT } from './moods';

const COLOR_RANGE = [0, 1];
const LAST_ROW = MOOD_ROW_COUNT - 1;
const LAST_COLUMN = MOOD_COLUMN_COUNT - 1;

export function getMoodBlend(row: number, column: number) {
    'worklet';
    const clampedRow = Math.max(0, Math.min(LAST_ROW, row));
    const clampedColumn = Math.max(0, Math.min(LAST_COLUMN, column));
    const top = Math.floor(clampedRow);
    const left = Math.floor(clampedColumn);
    const bottom = Math.min(top + 1, LAST_ROW);
    const right = Math.min(left + 1, LAST_COLUMN);
    const rowFraction = clampedRow - top;
    const columnFraction = clampedColumn - left;
    return {
        surroundingMoods: [
            MOOD_MATRIX[top][left], MOOD_MATRIX[top][right],
            MOOD_MATRIX[bottom][left], MOOD_MATRIX[bottom][right],
        ] as const,
        rowMix: rowFraction ** 2 * (3 - 2 * rowFraction),
        columnMix: columnFraction ** 2 * (3 - 2 * columnFraction),
    };
}

export function interpolateMoodColor(
    { surroundingMoods, rowMix, columnMix }: ReturnType<typeof getMoodBlend>,
    key: 'color' | 'glow',
): string {
    'worklet';
    const [topLeft, topRight, bottomLeft, bottomRight] = surroundingMoods;
    const topColor = interpolateColor(columnMix, COLOR_RANGE, [topLeft[key], topRight[key]], 'LAB');
    const bottomColor = interpolateColor(columnMix, COLOR_RANGE, [bottomLeft[key], bottomRight[key]], 'LAB');
    return interpolateColor(rowMix, COLOR_RANGE, [topColor, bottomColor], 'LAB');
}
