import { useCallback, useMemo, useState } from 'react';
import { Animated, Easing, Keyboard, PanResponder, useWindowDimensions } from 'react-native';

export type Panel = 'appIcon' | 'menu' | 'settings' | 'sceneOrder' | 'timer' | 'scenarios' | 'scenarioSetup' | 'tools';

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
    const { height } = useWindowDimensions();
    const [openPanel, setOpenPanel] = useState<Panel | null>(null);
    const [areScenariosFromHome, setAreScenariosFromHome] = useState(false);
    const [offset] = useState(() => new Animated.Value(0));
    const [progress] = useState(() => new Animated.Value(0));
    const parentPanel = openPanel === null || (openPanel === 'scenarios' && areScenariosFromHome)
        ? undefined : PARENT_PANEL[openPanel];
    const backdropOpacity = isMotionAllowed ? progress : 1;
    const translateY = useMemo(
        () => isMotionAllowed
            ? Animated.add(offset, progress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }))
            : offset,
        [height, isMotionAllowed, offset, progress],
    );

    const open = (panel: Panel) => {
        offset.setValue(0);
        setOpenPanel(panel);
    };

    const openScenarios = (fromHome: boolean) => {
        setAreScenariosFromHome(fromHome);
        open('scenarios');
    };

    const close = useCallback(() => {
        Keyboard.dismiss();
        if (!isMotionAllowed) {
            progress.setValue(0);
            setOpenPanel(null);
            return;
        }
        Animated.timing(progress, {
            toValue: 0,
            duration: 180,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
        }).start(({ finished }) => {
            if (finished) {
                setOpenPanel(null);
            }
        });
    }, [isMotionAllowed, progress]);

    const goBack = () => {
        if (parentPanel) {
            Keyboard.dismiss();
            open(parentPanel);
        } else {
            close();
        }
    };

    const handleShow = () => {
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
    };

    const resetOffset = useCallback(() => {
        if (!isMotionAllowed) {
            offset.setValue(0);
            return;
        }
        Animated.spring(offset, { toValue: 0, useNativeDriver: true }).start();
    }, [isMotionAllowed, offset]);

    const { panHandlers } = useMemo(() => {
        return PanResponder.create({
            onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => dy > 4 && dy > Math.abs(dx),
            onPanResponderMove: (_, { dy }) => offset.setValue(Math.max(dy, 0)),
            onPanResponderRelease: (_, { dy, vy }) => {
                if (dy > 48 || (dy > 12 && vy > 0.45)) {
                    close();
                } else {
                    resetOffset();
                }
            },
            onPanResponderTerminate: resetOffset,
        });
    }, [close, resetOffset, offset]);

    return {
        openPanel, parentPanel, open, openScenarios, close, goBack,
        handleShow, offset, resetOffset, translateY, backdropOpacity, panHandlers,
    };
}

export type PanelSheetState = ReturnType<typeof usePanelSheet>;
