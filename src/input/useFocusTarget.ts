import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import type { HostInstance } from 'react-native';
import { FocusScopeContext, RevealContext } from './focusContext';
import { focusStore, type ArrowKey, type FocusTarget } from './focusStore';

interface FocusOptions {
    isDisabled?: boolean;
    isPreferred?: boolean;
    onActivate?: () => void;
    onArrow?: (key: ArrowKey) => void;
    onFocus?: () => void;
    onBlur?: () => void;
}

/** Делает элемент доступным с клавиатуры. Рамку фокуса рисует сам элемент. */
export function useFocusTarget(node: React.RefObject<HostInstance | null>, options: FocusOptions) {
    const scope = useContext(FocusScopeContext);
    const reveal = useContext(RevealContext);
    const latest = useRef(options);
    const { isDisabled = false, isPreferred = false } = options;
    const canActivate = options.onActivate !== undefined;
    const canAdjust = options.onArrow !== undefined;

    useLayoutEffect(() => {
        latest.current = options;
    });

    const target = useMemo<FocusTarget>(() => ({
        scope,
        isPreferred,
        getNode: () => node.current,
        isDisabled: () => latest.current.isDisabled ?? false,
        onActivate: canActivate ? () => latest.current.onActivate?.() : undefined,
        onArrow: canAdjust ? key => latest.current.onArrow?.(key) : undefined,
        onFocus: () => {
            if (node.current) reveal?.show(node.current);
            latest.current.onFocus?.();
        },
        onBlur: () => latest.current.onBlur?.(),
    }), [canActivate, canAdjust, isPreferred, node, reveal, scope]);

    useEffect(() => focusStore.register(target), [target]);

    const isFocused = useSyncExternalStore(focusStore.subscribe, () => focusStore.getFocused() === target);
    return { isFocused: isFocused && !isDisabled, target };
}
