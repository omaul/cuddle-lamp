import { getHomeMetrics } from './getHomeMetrics';

const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };
const measure = (kind, height, contentWidth, insets = NO_INSETS, isLargeText = false) =>
    getHomeMetrics({ kind, height, insets, isLargeText }, contentWidth);

test('на вертикальном телефоне шар остаётся прежнего размера, плитки стоят по две', () => {
    const { sphereSize, hasFourColumns } = measure('compact', 844, 350, { ...NO_INSETS, top: 47, bottom: 34 });
    expect(Math.abs(sphereSize - 178)).toBeLessThanOrEqual(3);
    expect(hasFourColumns).toBe(false);
});

test('число плиток зависит от ширины сетки, а не окна', () => {
    expect(measure('regular', 1210, 770).hasFourColumns).toBe(true);
    expect(measure('regular', 834, 541).hasFourColumns).toBe(false);
    expect(measure('regularLandscape', 669, 811).hasFourColumns).toBe(false);
    expect(measure('regularLandscape', 760, 960).hasFourColumns).toBe(true);
});

test('крупная подпись не помещается в узкую плитку, поэтому плиток в ряду меньше', () => {
    expect(measure('regular', 1210, 770, NO_INSETS, true).hasFourColumns).toBe(false);
    expect(measure('regularLandscape', 1080, 1588, NO_INSETS, true).hasFourColumns).toBe(true);
});

test('рядом с плитками шар помещается в свою колонку и в высоту окна', () => {
    const phone = measure('compactLandscape', 390, 628);
    expect(phone.sphereSize).toBeLessThanOrEqual(phone.moodWidth);
    expect(phone.sphereSize).toBeLessThanOrEqual(390 - 160);
    expect(measure('regularLandscape', 1080, 1588).sphereSize).toBe(420);
});
