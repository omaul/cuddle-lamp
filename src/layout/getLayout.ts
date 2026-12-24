export type LayoutKind = 'compact' | 'compactLandscape' | 'regular' | 'regularLandscape';

const REGULAR_MIN_WIDTH = 600;
const REGULAR_LANDSCAPE_MIN_WIDTH = 840;
const REGULAR_LANDSCAPE_MIN_HEIGHT = 560;

/**
 * Раскладка по размеру окна без безопасных зон. Устройство здесь не важно: окно на Mac и iPad можно
 * сузить до телефонного.
 */
export function getLayout(width: number, height: number): LayoutKind {
    if (height >= width) {
        return width >= REGULAR_MIN_WIDTH ? 'regular' : 'compact';
    }
    return width >= REGULAR_LANDSCAPE_MIN_WIDTH && height >= REGULAR_LANDSCAPE_MIN_HEIGHT
        ? 'regularLandscape'
        : 'compactLandscape';
}
