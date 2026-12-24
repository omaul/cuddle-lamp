import type { HostInstance } from 'react-native';

export type FocusScope = 'screen' | 'panel';
export type ArrowKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

export interface FocusTarget {
    getNode: () => HostInstance | null;
    scope: FocusScope;
    isDisabled: () => boolean;
    /** Сюда фокус попадает сам, если прежний элемент исчез, а вернуться не к чему. */
    isPreferred?: boolean;
    onActivate?: () => void;
    /** Меняет значение элемента стрелками. */
    onArrow?: (key: ArrowKey) => void;
    onFocus?: () => void;
    onBlur?: () => void;
}

interface DocumentNode {
    compareDocumentPosition(other: unknown): number;
}

const FOLLOWING = 4;

const targets = new Set<FocusTarget>();
const listeners = new Set<() => void>();
let focused: FocusTarget | null = null;
/** Поле, в котором закончили ввод: рамки на нём уже нет, но Tab продолжит с него. */
let left: FocusTarget | null = null;
let activeScope: FocusScope = 'screen';
/** Человек ходит клавишами: рамка не должна пропадать, даже когда элемент исчез. */
let isKeyboardInUse = false;
let history: FocusTarget[] = [];

function setFocused(next: FocusTarget | null) {
    if (next === focused) return;
    const prev = focused;
    focused = next;
    left = null;
    if (prev && targets.has(prev)) history = [...history.filter(target => target !== prev), prev];
    prev?.onBlur?.();
    next?.onFocus?.();
    listeners.forEach(listener => listener());
}

/** Порядок обхода совпадает с порядком на экране: навигация, содержимое, управление. */
function getOrder(): FocusTarget[] {
    const available = [...targets].filter(target => target.scope === activeScope && !target.isDisabled() && target.getNode());
    return available.sort((a, b) => {
        const position = (a.getNode() as unknown as DocumentNode).compareDocumentPosition(b.getNode());
        return position % (2 * FOLLOWING) >= FOLLOWING ? -1 : 1;
    });
}

/** Экран или панель сменились. Ждём, пока новые элементы появятся, и возвращаемся туда, где были. */
function restore() {
    queueMicrotask(() => {
        if (!isKeyboardInUse || focused) return;
        const order = getOrder();
        const previous = history.findLast(target => order.includes(target));
        setFocused(previous ?? order.find(target => target.isPreferred) ?? order[0] ?? null);
    });
}

export const focusStore = {
    subscribe(listener: () => void) {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
    getFocused: () => focused,
    register(target: FocusTarget) {
        targets.add(target);
        return () => {
            targets.delete(target);
            history = history.filter(item => item !== target);
            if (focused === target || left === target) {
                setFocused(null);
                left = null;
                restore();
            }
        };
    },
    setScope(scope: FocusScope) {
        if (scope === activeScope) return;
        activeScope = scope;
        setFocused(null);
        restore();
    },
    move(isBackward: boolean) {
        isKeyboardInUse = true;
        const order = getOrder();
        if (order.length === 0) return;
        const start = focused ?? left;
        const index = start ? order.indexOf(start) : -1;
        if (index === -1) {
            setFocused(isBackward ? order[order.length - 1] : order[0]);
            return;
        }
        setFocused(order[(index + (isBackward ? -1 : 1) + order.length) % order.length]);
    },
    /** Поле ввода могли выбрать касанием: дальше Tab идёт уже от него. */
    follow(target: FocusTarget) {
        setFocused(target);
    },
    /** Ввод в поле закончился сам: человек скрыл клавиатуру или коснулся пустого места. */
    leave(target: FocusTarget) {
        if (focused !== target) return;
        setFocused(null);
        left = target;
    },
    /** Возвращает false, если нажимать нечего. */
    activate(): boolean {
        if (!focused?.onActivate || focused.isDisabled()) return false;
        focused.onActivate();
        return true;
    },
    adjust(key: ArrowKey): boolean {
        if (!focused?.onArrow || focused.isDisabled()) return false;
        focused.onArrow(key);
        return true;
    },
    /** Рамка фокуса нужна только с клавиатуры: касание и мышь её убирают. */
    clear() {
        isKeyboardInUse = false;
        setFocused(null);
        left = null;
    },
};
