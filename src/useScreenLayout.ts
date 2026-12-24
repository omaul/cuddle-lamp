import { useWindowDimensions } from 'react-native';

const WIDE_MIN_WIDTH = 700;
const WIDE_MIN_HEIGHT = 600;
const SPLIT_MIN_WIDTH = 900;

export interface ScreenLayout {
    /** Планшет или большое окно. Телефон в альбомной ориентации сюда не попадает: ему не хватает высоты. */
    isWide: boolean;
    /** Места хватает на две колонки рядом. */
    isSplit: boolean;
}

/** Считается от размера окна, а не от устройства: окно на Mac и iPad можно сузить до телефонного. */
export function useScreenLayout(): ScreenLayout {
    const { width, height } = useWindowDimensions();
    const isWide = width >= WIDE_MIN_WIDTH && height >= WIDE_MIN_HEIGHT;
    return { isWide, isSplit: isWide && width >= SPLIT_MIN_WIDTH && width > height };
}
