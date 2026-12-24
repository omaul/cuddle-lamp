import { getLayout } from './getLayout';

test.each([
    ['iPhone', 390, 844, 'compact'],
    ['iPhone горизонтально', 844, 390, 'compactLandscape'],
    ['iPhone Duo закрыт', 466, 678, 'compact'],
    ['iPhone Duo закрыт, горизонтально', 678, 466, 'compactLandscape'],
    ['iPhone Duo раскрыт', 669, 951, 'regular'],
    ['iPhone Duo раскрыт, горизонтально', 951, 669, 'regularLandscape'],
    ['iPad 11 дюймов', 834, 1210, 'regular'],
    ['iPad 11 дюймов горизонтально', 1210, 834, 'regularLandscape'],
    ['iPad, треть экрана', 400, 834, 'compact'],
    ['iPad, половина экрана', 605, 834, 'regular'],
    ['Mac, минимальное окно', 420, 640, 'compact'],
    ['Mac, начальное окно', 1100, 760, 'regularLandscape'],
    ['Mac, низкое окно', 1000, 500, 'compactLandscape'],
    ['Mac на весь экран', 1728, 1080, 'regularLandscape'],
])('%s, %d×%d — %s', (_name, width, height, expected) => {
    expect(getLayout(width, height)).toBe(expected);
});

test.each([
    ['ширина 599', 599, 900, 'compact'],
    ['ширина 600', 600, 900, 'regular'],
    ['ширина 839', 839, 600, 'compactLandscape'],
    ['ширина 840', 840, 600, 'regularLandscape'],
    ['высота 559', 1000, 559, 'compactLandscape'],
    ['высота 560', 1000, 560, 'regularLandscape'],
    ['маленький квадрат', 599, 599, 'compact'],
    ['квадрат', 600, 600, 'regular'],
    ['чуть шире квадрата', 601, 600, 'compactLandscape'],
])('граница: %s', (_name, width, height, expected) => {
    expect(getLayout(width, height)).toBe(expected);
});
