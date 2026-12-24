import type { Layout } from '../../layout/types';

export const COLUMN_GAP = { compactLandscape: 16, regularLandscape: 32 };

/** Плитка не должна стать уже 140, иначе подпись не помещается. */
const FOUR_COLUMNS_MIN_WIDTH = 560;
const LARGE_FOUR_COLUMNS_MIN_WIDTH = 860;
const MOOD_COLUMN_SHARE = { compactLandscape: 0.4, regularLandscape: 0.36 };
/** Свечение и поля вокруг шара. */
const SPHERE_MARGIN = 48;
/** Название настроения, подсказка и поля под шаром. */
const MOOD_TEXT_HEIGHT = 160;
const LARGE_MOOD_TEXT_HEIGHT = 220;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** Размеры главной: шар растёт вместе со свободным местом, число плиток в ряду зависит от ширины сетки. */
export function getHomeMetrics(
    { kind, height, insets, isLargeText }: Pick<Layout, 'kind' | 'height' | 'insets' | 'isLargeText'>, contentWidth: number,
) {
    const freeHeight = height - insets.top - insets.bottom;
    const fourColumnsMinWidth = isLargeText ? LARGE_FOUR_COLUMNS_MIN_WIDTH : FOUR_COLUMNS_MIN_WIDTH;

    if (kind === 'compact' || kind === 'regular') {
        return {
            moodWidth: contentWidth,
            gridWidth: contentWidth,
            sphereSize: Math.round(clamp(freeHeight * 0.235, 120, Math.min(300, contentWidth - SPHERE_MARGIN))),
            hasFourColumns: contentWidth >= fourColumnsMinWidth,
        };
    }

    const moodWidth = Math.round((contentWidth - COLUMN_GAP[kind]) * MOOD_COLUMN_SHARE[kind]);
    const gridWidth = contentWidth - moodWidth - COLUMN_GAP[kind];
    const textHeight = isLargeText ? LARGE_MOOD_TEXT_HEIGHT : MOOD_TEXT_HEIGHT;
    return {
        moodWidth,
        gridWidth,
        sphereSize: Math.round(clamp(Math.min(moodWidth - SPHERE_MARGIN, freeHeight - textHeight), 96, 420)),
        hasFourColumns: gridWidth >= fourColumnsMinWidth,
    };
}
