import type { Layout } from '../../layout/types';

export const COLUMN_GAP = { compactLandscape: 16, regularLandscape: 32 };

/** Плитка не должна стать уже 140, иначе подпись не помещается. */
const FOUR_COLUMNS_MIN_WIDTH = 560;
const LARGE_FOUR_COLUMNS_MIN_WIDTH = 860;
const HERO_COLUMN_SHARE = { compactLandscape: 0.42, regularLandscape: 0.4 };
/** Поля страницы над и под карточкой, когда она стоит сбоку от плиток. */
const HERO_MARGIN = 40;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** Размеры главной: карточка растёт вместе со свободным местом, число плиток в ряду зависит от ширины сетки. */
export function getHomeMetrics(
    { kind, height, insets, isLargeText }: Pick<Layout, 'kind' | 'height' | 'insets' | 'isLargeText'>, contentWidth: number,
) {
    const freeHeight = height - insets.top - insets.bottom;
    const fourColumnsMinWidth = isLargeText ? LARGE_FOUR_COLUMNS_MIN_WIDTH : FOUR_COLUMNS_MIN_WIDTH;

    if (kind === 'compact' || kind === 'regular') {
        return {
            heroWidth: contentWidth,
            heroHeight: Math.round(clamp(freeHeight * 0.34, 200, 420)),
            hasFourColumns: contentWidth >= fourColumnsMinWidth,
        };
    }

    const heroWidth = Math.round((contentWidth - COLUMN_GAP[kind]) * HERO_COLUMN_SHARE[kind]);
    return {
        heroWidth,
        heroHeight: Math.round(clamp(Math.min(heroWidth * 1.15, freeHeight - HERO_MARGIN), 200, 620)),
        hasFourColumns: contentWidth - heroWidth - COLUMN_GAP[kind] >= fourColumnsMinWidth,
    };
}
