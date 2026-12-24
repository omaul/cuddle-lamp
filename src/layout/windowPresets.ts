import type { Insets, WindowSize } from './types';

export interface WindowPreset extends WindowSize {
    title: string;
}

const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

/**
 * Окна, в которых проверяется вёрстка. Безопасные зоны взяты с симуляторов и Mac.
 * Нулевые отступы у Duo — заглушка: симулятор удалось снять только закрытым и вертикально.
 */
export const WINDOW_PRESETS: readonly WindowPreset[] = [
    { title: 'iPhone', width: 390, height: 844, insets: { top: 47, right: 0, bottom: 34, left: 0 } },
    { title: 'iPhone горизонтально', width: 844, height: 390, insets: { top: 0, right: 47, bottom: 21, left: 47 } },
    { title: 'Duo закрыт', width: 466, height: 678, insets: { top: 0, right: 84, bottom: 34, left: 0 } },
    { title: 'Duo закрыт, горизонтально', width: 678, height: 466, insets: NO_INSETS },
    { title: 'Duo раскрыт', width: 669, height: 951, insets: NO_INSETS },
    { title: 'Duo раскрыт, горизонтально', width: 951, height: 669, insets: NO_INSETS },
    { title: 'iPad', width: 834, height: 1210, insets: { top: 24, right: 0, bottom: 20, left: 0 } },
    { title: 'iPad горизонтально', width: 1210, height: 834, insets: { top: 24, right: 0, bottom: 20, left: 0 } },
    { title: 'iPad, треть', width: 400, height: 834, insets: { top: 24, right: 0, bottom: 20, left: 0 } },
    { title: 'iPad, половина', width: 605, height: 834, insets: { top: 24, right: 0, bottom: 20, left: 0 } },
    { title: 'Mac, минимум', width: 420, height: 640, insets: { top: 32, right: 0, bottom: 0, left: 0 } },
    { title: 'Mac, начальное', width: 1100, height: 760, insets: { top: 32, right: 0, bottom: 0, left: 0 } },
    { title: 'Mac, низкое', width: 1000, height: 500, insets: { top: 32, right: 0, bottom: 0, left: 0 } },
    { title: 'Mac, весь экран', width: 1728, height: 1080, insets: { top: 32, right: 0, bottom: 0, left: 0 } },
];
