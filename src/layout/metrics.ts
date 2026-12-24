import type { LayoutKind } from './getLayout';

export const PAGE_PADDING: Record<LayoutKind, number> = {
    compact: 20,
    compactLandscape: 16,
    regular: 32,
    regularLandscape: 24,
};

/** Ширина боковой полосы без системного отступа слева. С подписями она шире, особенно с крупным текстом. */
export function getRailWidth(hasLabels: boolean, isLargeText: boolean): number {
    if (!hasLabels) return 60;
    return isLargeText ? 128 : 92;
}

/** Управление под картинкой не растягивается на всю ширину планшета. */
export const CONTROLS_MAX_WIDTH = 600;

/** Ширина управления справа от картинки. */
export function getSideControlsWidth(kind: LayoutKind, width: number, isLargeText: boolean): number {
    if (kind === 'compactLandscape') return Math.min(isLargeText ? 380 : 320, width * 0.5);
    return isLargeText ? 480 : Math.max(360, Math.min(420, width * 0.32));
}
