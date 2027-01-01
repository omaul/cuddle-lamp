import { localizeScene, scenes } from './catalog';
import { createPreviewPlayer } from './preview';

// Язык читается при загрузке модулей с текстами.
jest.mock('react-native', () => ({
    I18nManager: { getConstants: () => ({ localeIdentifier: 'ru_RU' }) },
    Platform: { OS: 'android' },
}));

afterEach(() => {
    jest.useRealTimers();
});

test('таймер сохраняет остаток при паузе и продолжает отсчёт после возобновления', async () => {
    jest.useFakeTimers();
    const player = createPreviewPlayer();
    const unsubscribe = player.subscribe(() => {});

    await player.setTimer(5);
    await player.setPlaying(true);
    jest.advanceTimersByTime(1250);
    await player.setPlaying(false);
    expect(player.getSnapshot()).toMatchObject({ status: 'fading', remainingSeconds: 4 });
    jest.advanceTimersByTime(2500);
    expect(player.getSnapshot()).toMatchObject({ status: 'paused', remainingSeconds: 4 });

    await player.setPlaying(true);
    jest.advanceTimersByTime(3700);
    expect(player.getSnapshot()).toMatchObject({ status: 'playing', remainingSeconds: 1 });
    jest.advanceTimersByTime(100);
    expect(player.getSnapshot()).toMatchObject({ status: 'fading', remainingSeconds: null });
    jest.advanceTimersByTime(2000);
    expect(player.getSnapshot().status).toBe('paused');
    unsubscribe();
});

test('таймер сокращается, но не до нуля', async () => {
    const player = createPreviewPlayer();
    await player.setTimer(900);
    await player.adjustTimer(-300);
    expect(player.getSnapshot().remainingSeconds).toBe(600);
    await player.adjustTimer(-600);
    expect(player.getSnapshot().remainingSeconds).toBe(600);
    await player.setTimer(null);
    await player.adjustTimer(300);
    expect(player.getSnapshot().remainingSeconds).toBeNull();
});

test('«Редкие ноты» играют без автотаймера и сохраняют таймер пользователя', async () => {
    const player = createPreviewPlayer();
    const notes = scenes.find(scene => scene.id === 'sparse-notes');
    await player.loadScene(notes);
    expect(player.getSnapshot().remainingSeconds).toBeNull();
    await player.setPlaying(true);
    expect(player.getSnapshot().remainingSeconds).toBeNull();

    await player.setTimer(900);
    await player.loadScene(scenes.find(scene => scene.id === 'rain'));
    await player.loadScene(notes);
    expect(player.getSnapshot().remainingSeconds).toBe(900);
});

describe('автотаймер сцены для засыпания', () => {
    const timedScene = localizeScene({ id: 'sleepy', timerSeconds: 1800 }, 'Тестовая сцена');

    function setUp() {
        const player = createPreviewPlayer();
        const open = async (scene = timedScene) => {
            await player.loadScene(scene);
            return player.getSnapshot().remainingSeconds;
        };
        return { player, open };
    }

    test('ставится сам и не переходит к следующей сцене', async () => {
        const { open } = setUp();
        const rain = scenes.find(scene => scene.id === 'rain');
        expect(await open(rain)).toBeNull();
        expect(await open()).toBe(1800);
        expect(await open(rain)).toBeNull();
    });

    test('уступает выбору пользователя, даже если пуск нажат сразу', async () => {
        const { player, open } = setUp();
        await open();
        await Promise.all([player.setTimer(900), player.setPlaying(true)]);
        expect(player.getSnapshot().remainingSeconds).toBe(900);
        expect(await open(scenes.find(scene => scene.id === 'surf'))).toBe(900);
        expect(await open()).toBe(900);
    });

    test('после продления принадлежит пользователю', async () => {
        const { player, open } = setUp();
        await open();
        await player.adjustTimer(600);
        expect(await open(scenes.find(scene => scene.id === 'brook'))).toBe(2400);
    });

    test('после выключения возвращается только с новым выбором сцены', async () => {
        const { player, open } = setUp();
        await open();
        await player.setTimer(null);
        await player.setPlaying(true);
        expect(player.getSnapshot().remainingSeconds).toBeNull();
        await open(scenes.find(scene => scene.id === 'rain'));
        expect(await open()).toBe(1800);
    });

    test('после отсчёта снова ставится при пуске', async () => {
        jest.useFakeTimers();
        const { player, open } = setUp();
        const unsubscribe = player.subscribe(() => {});
        await open();
        await player.setPlaying(true);
        jest.advanceTimersByTime(1803_000);
        expect(player.getSnapshot()).toMatchObject({ status: 'paused', remainingSeconds: null });
        await player.setPlaying(true);
        expect(player.getSnapshot()).toMatchObject({ status: 'playing', remainingSeconds: 1800 });
        unsubscribe();
    });
});
