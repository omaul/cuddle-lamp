import { focusStore } from './focusStore';

/** Элемент на экране: порядок задаёт число. */
const createTarget = (place, options = {}) => {
    const node = { place, compareDocumentPosition: other => other.place > place ? 4 : 2 };
    return { scope: 'screen', getNode: () => node, isDisabled: () => false, ...options };
};

const flush = () => Promise.resolve();
let release = [];
const register = target => {
    const unregister = focusStore.register(target);
    release.push(unregister);
    return unregister;
};

afterEach(() => {
    focusStore.clear();
    focusStore.setScope('screen');
    release.forEach(unregister => unregister());
    release = [];
});

test('Tab идёт по порядку на экране, пропускает недоступное и замыкается в круг', () => {
    const [first, disabled, last] = [createTarget(1), createTarget(2, { isDisabled: () => true }), createTarget(3)];
    [last, disabled, first].forEach(register);

    focusStore.move(false);
    expect(focusStore.getFocused()).toBe(first);
    focusStore.move(false);
    expect(focusStore.getFocused()).toBe(last);
    focusStore.move(false);
    expect(focusStore.getFocused()).toBe(first);
    focusStore.move(true);
    expect(focusStore.getFocused()).toBe(last);
});

test('пока открыта панель, фокус ходит по ней, а потом возвращается к кнопке, которая её открыла', async () => {
    const [opener, other] = [createTarget(1), createTarget(2)];
    [opener, other].forEach(register);
    focusStore.move(false);

    const closePanel = register(createTarget(5, { scope: 'panel' }));
    focusStore.setScope('panel');
    await flush();
    expect(focusStore.getFocused().scope).toBe('panel');
    focusStore.move(false);
    expect(focusStore.getFocused().scope).toBe('panel');

    closePanel();
    focusStore.setScope('screen');
    await flush();
    expect(focusStore.getFocused()).toBe(opener);
});

test('после смены экрана фокус встаёт на главное действие', async () => {
    const leaveHome = register(createTarget(1));
    focusStore.move(false);
    leaveHome();
    const play = createTarget(3, { isPreferred: true });
    [createTarget(2), play].forEach(register);
    await flush();
    expect(focusStore.getFocused()).toBe(play);
});

test('после касания рамка сама не появляется', async () => {
    const leaveHome = register(createTarget(1));
    focusStore.move(false);
    focusStore.clear();
    leaveHome();
    register(createTarget(2));
    await flush();
    expect(focusStore.getFocused()).toBeNull();
});

test('после ввода рамка с поля уходит, а Tab продолжает с него', () => {
    const [first, field, last] = [createTarget(1), createTarget(2), createTarget(3)];
    [first, field, last].forEach(register);
    focusStore.follow(field);
    focusStore.leave(first);
    expect(focusStore.getFocused()).toBe(field);
    focusStore.leave(field);
    expect(focusStore.getFocused()).toBeNull();
    focusStore.move(false);
    expect(focusStore.getFocused()).toBe(last);
});

test('когда поле исчезает после ввода, фокус возвращается туда, где был до него', async () => {
    const [first, opener] = [createTarget(1), createTarget(2)];
    [first, opener].forEach(register);
    focusStore.move(true);
    const field = createTarget(3);
    const closeField = register(field);
    focusStore.move(false);
    expect(focusStore.getFocused()).toBe(field);
    focusStore.leave(field);
    closeField();
    await flush();
    expect(focusStore.getFocused()).toBe(opener);
});

test('Enter и стрелки достаются только элементу в фокусе', () => {
    const onActivate = jest.fn();
    const onArrow = jest.fn();
    register(createTarget(1, { onActivate, onArrow }));
    expect(focusStore.activate()).toBe(false);
    focusStore.move(false);
    expect(focusStore.activate()).toBe(true);
    expect(focusStore.adjust('ArrowUp')).toBe(true);
    expect(onActivate).toHaveBeenCalledTimes(1);
    expect(onArrow).toHaveBeenCalledWith('ArrowUp');
});
