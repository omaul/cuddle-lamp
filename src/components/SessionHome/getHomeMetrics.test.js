import { getHomeMetrics } from './getHomeMetrics';

const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };
const measure = (kind, height, contentWidth, insets = NO_INSETS, isLargeText = false) =>
    getHomeMetrics({ kind, height, insets, isLargeText }, contentWidth);

test('на вертикальном телефоне под карточкой видны сцены, плитки стоят по две', () => {
    const insets = { ...NO_INSETS, top: 47, bottom: 34 };
    const { heroHeight, hasFourColumns } = measure('compact', 844, 350, insets);
    expect(heroHeight).toBeGreaterThan(240);
    expect(heroHeight).toBeLessThan((844 - 47 - 34) / 2);
    expect(hasFourColumns).toBe(false);
});

test('число плиток зависит от ширины сетки, а не окна', () => {
    expect(measure('regular', 1210, 770).hasFourColumns).toBe(true);
    expect(measure('regular', 834, 541).hasFourColumns).toBe(false);
    expect(measure('regularLandscape', 669, 811).hasFourColumns).toBe(false);
    expect(measure('regularLandscape', 760, 984).hasFourColumns).toBe(true);
});

test('крупная подпись не помещается в узкую плитку, поэтому плиток в ряду меньше', () => {
    expect(measure('regular', 1210, 770, NO_INSETS, true).hasFourColumns).toBe(false);
    expect(measure('regularLandscape', 1080, 1588, NO_INSETS, true).hasFourColumns).toBe(true);
});

test('рядом с плитками карточка помещается в высоту окна', () => {
    expect(measure('compactLandscape', 390, 628).heroHeight).toBeLessThanOrEqual(390 - 40);
    expect(measure('regularLandscape', 1080, 1588).heroHeight).toBe(620);
});
