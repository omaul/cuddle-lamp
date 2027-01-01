import { getMaterialArea } from './getMaterialArea';

const measured = { area: { x: 120, y: 10, width: 340, height: 380 }, width: 874, height: 402 };

test('в том же окне рисунок остаётся на месте', () => {
    expect(getMaterialArea(measured, 874, 402)).toEqual(measured.area);
});

test('в выросшем окне зона растёт вместе с ним', () => {
    expect(getMaterialArea(measured, 1748, 804)).toEqual({ x: 240, y: 20, width: 680, height: 760 });
});

test('рисунок не вытягивается, когда окно меняет пропорции', () => {
    const area = { x: 100, y: 40, width: 600, height: 700 };
    const { x, y, width, height } = getMaterialArea({ area, width: 1100, height: 760 }, 1920, 1080);
    expect(width / height).toBeCloseTo(600 / 700);
    expect(height).toBeCloseTo(700 * 1080 / 760);
    expect(x + width / 2).toBeCloseTo(400 * 1920 / 1100);
    expect(y + height / 2).toBeCloseTo(390 * 1080 / 760);
});

test('после поворота рисунок встаёт в середину и не вытягивается', () => {
    const square = { x: 0, y: 236, width: 402, height: 402 };
    expect(getMaterialArea(measured, 402, 874)).toEqual(square);
    expect(getMaterialArea(undefined, 402, 874)).toEqual(square);
});
