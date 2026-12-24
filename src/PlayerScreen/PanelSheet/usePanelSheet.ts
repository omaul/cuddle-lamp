import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Keyboard, PanResponder } from 'react-native';
import { useLayout } from '../../layout/LayoutProvider';
import { getPanelShell, type Panel } from './getPanelShell';

const PARENT_PANEL: Partial<Record<Panel, Panel>> = {
    settings: 'menu',
    appIcon: 'settings',
    sceneOrder: 'settings',
    scenarios: 'menu',
    scenarioSetup: 'scenarios',
    tools: 'settings',
};

/** Какая панель открыта, переходы между панелями и движение листа, на котором они лежат. */
export function usePanelSheet(isMotionAllowed: boolean) {
    const { kind, width, height } = useLayout();
    const [openPanel, setOpenPanel] = useState<Panel | null>(null);
    // С этой панели начали, поэтому кнопки «Назад» на ней нет.
    const [rootPanel, setRootPanel] = useState<Panel | null>(null);
    const [offset] = useState(() => new Animated.Value(0));
    const [progress] = useState(() => new Animated.Value(0));
    const isClosing = useRef(false);
    const shell = getPanelShell(kind, openPanel);
    const isSheet = shell === 'bottom' || shell === 'side';
    const isVisible = openPanel !== null && shell !== 'inline';
    const parentPanel = openPanel === null || openPanel === rootPanel ? undefined : PARENT_PANEL[openPanel];
    const backdropOpacity = isMotionAllowed ? progress : 1;

    const sheetStyle = useMemo(() => {
        if (!isSheet) {
            if (!isMotionAllowed) return undefined;
            const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [16, 0] });
            return { opacity: progress, transform: [{ translateY }] };
        }
        const distance = shell === 'bottom' ? height : width;
        const shift = isMotionAllowed
            ? Animated.add(offset, progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }))
            : offset;
        return { transform: shell === 'bottom' ? [{ translateY: shift }] : [{ translateX: shift }] };
    }, [height, isMotionAllowed, isSheet, offset, progress, shell, width]);

    const show = useCallback(() => {
        if (!isMotionAllowed) {
            progress.setValue(1);
            return;
        }
        Animated.timing(progress, {
            toValue: 1,
            duration: 280,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
        }).start();
    }, [isMotionAllowed, progress]);

    useEffect(() => {
        if (isVisible) show();
    }, [isVisible, show]);

    /** Переход к панели из другой панели. */
    const open = (panel: Panel) => {
        offset.setValue(0);
        // Прежняя панель ещё закрывается: новая анимация останавливает эту, иначе она закрыла бы и новую панель.
        if (isClosing.current) show();
        setOpenPanel(panel);
    };

    /** Панель открыли с самого экрана: возвращаться из неё некуда, кнопка «Назад» не нужна. */
    const start = (panel: Panel) => {
        setRootPanel(panel);
        open(panel);
    };

    const close = useCallback(() => {
        if (isClosing.current) return;
        Keyboard.dismiss();
        if (!isMotionAllowed || !isVisible) {
            progress.setValue(0);
            setOpenPanel(null);
            return;
        }
        isClosing.current = true;
        Animated.timing(progress, {
            toValue: 0,
            duration: 180,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
        }).start(({ finished }) => {
            isClosing.current = false;
            if (finished) {
                setOpenPanel(null);
            }
        });
    }, [isMotionAllowed, isVisible, progress]);

    const goBack = () => {
        if (isClosing.current) return;
        if (parentPanel) {
            Keyboard.dismiss();
            open(parentPanel);
        } else {
            close();
        }
    };

    const resetOffset = useCallback(() => {
        if (!isMotionAllowed) {
            offset.setValue(0);
            return;
        }
        Animated.spring(offset, { toValue: 0, useNativeDriver: true }).start();
    }, [isMotionAllowed, offset]);

    // Лист снизу смахивают вниз, лист справа — вправо. У окна жеста нет.
    const { panHandlers } = useMemo(() => {
        const isBottom = shell === 'bottom';
        return PanResponder.create({
            onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => {
                const along = isBottom ? dy : dx;
                const across = isBottom ? dx : dy;
                return isSheet && along > 4 && along > Math.abs(across);
            },
            onPanResponderMove: (_, { dx, dy }) => offset.setValue(Math.max(isBottom ? dy : dx, 0)),
            onPanResponderRelease: (_, { dx, dy, vx, vy }) => {
                const distance = isBottom ? dy : dx;
                const speed = isBottom ? vy : vx;
                if (distance > 48 || (distance > 12 && speed > 0.45)) {
                    close();
                } else {
                    resetOffset();
                }
            },
            onPanResponderTerminate: resetOffset,
        });
    }, [close, isSheet, offset, resetOffset, shell]);

    return {
        openPanel, parentPanel, shell, isSheet, isVisible, start, open, close, goBack,
        offset, resetOffset, sheetStyle, backdropOpacity, panHandlers,
    };
}

export type PanelSheetState = ReturnType<typeof usePanelSheet>;
