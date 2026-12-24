import { getRailFade } from './getRailFade';

test('фейда нет, пока крайняя сцена видна целиком', () => {
    expect(getRailFade(0, 213, 364)).toEqual({ top: 0, bottom: 1 });
    expect(getRailFade(6, 213, 364).top).toBe(0);
    expect(getRailFade(145, 213, 364).bottom).toBe(0);
    expect(getRailFade(151, 213, 364)).toEqual({ top: 1, bottom: 0 });
});

test('фейд усиливается, пока сцена уходит за край', () => {
    expect(getRailFade(15, 213, 364).top).toBeCloseTo(0.5);
    expect(getRailFade(24, 213, 364).top).toBe(1);
});

test('фейда нет, если всё помещается или размеры ещё неизвестны', () => {
    expect(getRailFade(0, 500, 364)).toEqual({ top: 0, bottom: 0 });
    expect(getRailFade(40, 500, 364)).toEqual({ top: 0, bottom: 0 });
    expect(getRailFade(0, 0, 364)).toEqual({ top: 0, bottom: 0 });
});
