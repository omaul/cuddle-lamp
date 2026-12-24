import { getArtworkArea } from './getArtworkArea';

test('просторная зона достаётся картинке без изменений', () => {
    const area = { x: 20, y: 100, width: 350, height: 120 };
    expect(getArtworkArea(area, 'framed')).toBe(area);
    expect(getArtworkArea(area, 'backdrop')).toBe(area);
});

test('в тесной зоне картинка в рамке скрывается, а фон растёт от управления', () => {
    const area = { x: 20, y: 100, width: 350, height: 90 };
    expect(getArtworkArea(area, 'framed')).toBeNull();
    expect(getArtworkArea(area, 'backdrop')).toEqual({ x: 20, y: 70, width: 350, height: 120 });
    expect(getArtworkArea({ x: 60, y: 0, width: 100, height: 350 }, 'backdrop')).toEqual({ x: 40, y: 0, width: 120, height: 350 });
});
