import { splitScenes } from './splitScenes';

const scenes = Array.from({ length: 8 }, (_, index) => ({ id: `scene-${index}`, name: `Сцена ${index}`, json: '{}' }));

const count = (width, isLargeText = false) => {
    const { directScenes, moreScenes } = splitScenes(scenes, width, isLargeText);
    expect([...directScenes, ...moreScenes]).toEqual(scenes);
    return [directScenes.length, moreScenes.length];
};

test('на телефоне остаются четыре сцены и «Ещё»', () => {
    expect(count(342)).toEqual([4, 4]);
});

test('когда хватает ширины, видны все сцены, и «Ещё» не нужно', () => {
    expect(count(512)).toEqual([8, 0]);
    expect(count(511)).toEqual([6, 2]);
});

test('крупному тексту нужно больше места', () => {
    expect(count(342, true)).toEqual([2, 6]);
    expect(count(704, true)).toEqual([8, 0]);
});
