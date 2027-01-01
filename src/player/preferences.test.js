import { orderScenes, scenes } from './catalog';
import { createPlayerPreferences } from './preferences';

// Язык читается при загрузке модулей с текстами.
jest.mock('react-native', () => ({
    I18nManager: { getConstants: () => ({ localeIdentifier: 'ru_RU' }) },
    Platform: { OS: 'android' },
}));

test('восстанавливает порядок, пропускает убранные вкладки и добавляет остальные', () => {
    const storedValue = JSON.stringify({ lastSceneId: 'wood-chimes', sceneOrder: ['rain', 'wood-chimes', 'rain', 'focus'] });
    const preferences = createPlayerPreferences({ read: () => storedValue, write: jest.fn() });

    expect(orderScenes(scenes, preferences.getSceneOrder()).map(scene => scene.id)).toEqual([
        'rain', 'focus', 'relax', 'sleep', 'night-train', 'solfeggio', 'groove', 'thermal-matter',
        'brook', 'surf', 'pink-noise', 'sparse-notes',
    ]);
    expect(preferences.getLastScene()).toBeUndefined();
});

test('сохраняет изменения порядка вместе с последней сценой и позволяет вернуть исходный', () => {
    let storedValue = JSON.stringify({ lastSceneId: 'sleep' });
    const storage = {
        read: () => storedValue,
        write: value => { storedValue = value; },
    };
    const getOrder = () => orderScenes(scenes, createPlayerPreferences(storage).getSceneOrder()).map(scene => scene.id);
    expect(getOrder().slice(0, 3)).toEqual(['focus', 'relax', 'sleep']);

    const preferences = createPlayerPreferences(storage);
    preferences.rememberSceneOrder(['groove', 'rain', 'focus']);
    preferences.rememberScene(scenes.find(scene => scene.id === 'relax'));
    expect(getOrder().slice(0, 3)).toEqual(['groove', 'rain', 'focus']);
    expect(createPlayerPreferences(storage).getLastScene().id).toBe('relax');

    preferences.rememberSceneOrder([]);
    expect(getOrder().slice(0, 3)).toEqual(['focus', 'relax', 'sleep']);
    expect(createPlayerPreferences(storage).getLastScene().id).toBe('relax');
});

test('помнит, на сколько ставили таймер, и не берёт негодное значение', () => {
    let storedValue = JSON.stringify({ lastSceneId: 'sleep', timerSeconds: 'скоро' });
    const storage = {
        read: () => storedValue,
        write: value => { storedValue = value; },
    };
    const preferences = createPlayerPreferences(storage);
    expect(preferences.getTimerSeconds()).toBeUndefined();

    preferences.rememberTimer(6300);
    // Проверочный таймер на несколько секунд привычным временем не становится.
    preferences.rememberTimer(5);
    expect(createPlayerPreferences(storage).getTimerSeconds()).toBe(6300);
    expect(createPlayerPreferences(storage).getLastScene().id).toBe('sleep');
});
