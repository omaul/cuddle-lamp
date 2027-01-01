import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import NativeScreen from '../../native/specs/NativeScreen';

const EXIT_VISIBLE_MILLISECONDS = 3000;

/** Без нативной части экран погас бы сам, поэтому кнопки там нет. */
export const HAS_FULLSCREEN = NativeScreen !== null;

/** Полный экран: от сцены остаётся одна картинка, и экран не гаснет, пока играет звук. */
export function useFullscreen(isPlaying: boolean, error?: string) {
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isExitVisible, setIsExitVisible] = useState(false);
    const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const isAwake = isFullscreen && isPlaying;

    /** Кнопка выхода появляется от касания или движения мыши и сама гаснет. */
    const showExit = () => {
        setIsExitVisible(true);
        clearTimeout(hideTimer.current);
        hideTimer.current = setTimeout(async () => {
            // С VoiceOver на пустом экране не за что было бы зацепиться.
            if (await AccessibilityInfo.isScreenReaderEnabled()) return;
            setIsExitVisible(false);
            NativeScreen?.hidePointer();
        }, EXIT_VISIBLE_MILLISECONDS);
    };

    const enter = () => {
        setIsFullscreen(true);
        showExit();
    };

    const exit = () => {
        clearTimeout(hideTimer.current);
        setIsFullscreen(false);
    };

    useEffect(() => {
        NativeScreen?.setFullscreen(isFullscreen);
    }, [isFullscreen]);

    useEffect(() => {
        NativeScreen?.setAwake(isAwake);
    }, [isAwake]);

    // Сообщение об ошибке стоит рядом с управлением, в полном экране его не видно.
    useEffect(() => {
        if (!error) return;
        clearTimeout(hideTimer.current);
        setIsFullscreen(false);
    }, [error]);

    useEffect(() => {
        const subscription = NativeScreen?.onFullscreenExit(() => {
            clearTimeout(hideTimer.current);
            setIsFullscreen(false);
        });
        return () => {
            subscription?.remove();
            clearTimeout(hideTimer.current);
        };
    }, []);

    return { isFullscreen, isExitVisible, showExit, enter, exit };
}
