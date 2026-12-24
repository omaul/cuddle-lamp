import { useEffect, useLayoutEffect, useRef } from 'react';
import { TextInput } from 'react-native';
import NativeKeyboard from '../native/specs/NativeKeyboard';
import { focusStore, type ArrowKey } from './focusStore';

interface KeyboardHandlers {
    onSpace: () => void;
    onEscape: () => void;
    onCommand: (id: string) => void;
}

/** Клавиши приложения. Tab и Enter работают с фокусом, остальное решает экран. */
export function useKeyboard(handlers: KeyboardHandlers) {
    const latest = useRef(handlers);

    useLayoutEffect(() => {
        latest.current = handlers;
    });

    useEffect(() => {
        if (!NativeKeyboard) return;
        const keys = NativeKeyboard.onKey(({ key, isShift }) => {
            // Во время ввода текста пробел, стрелки и Enter принадлежат полю.
            const isTyping = TextInput.State.currentlyFocusedInput() !== null;
            if (key === 'Tab') focusStore.move(isShift);
            else if (key === 'Escape') latest.current.onEscape();
            else if (isTyping) return;
            else if (key === 'Enter') focusStore.activate();
            else if (key === 'Space') latest.current.onSpace();
            else focusStore.adjust(key as ArrowKey);
        });
        const commands = NativeKeyboard.onCommand(id => latest.current.onCommand(id));
        return () => {
            keys.remove();
            commands.remove();
        };
    }, []);
}
