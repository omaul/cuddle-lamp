import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

const MINUTE_MILLISECONDS = 60000;

export function getLocalMinute(date = new Date()): number {
    return date.getHours() * 60 + date.getMinutes();
}

export function getTrainTitle(localMinute: number): string {
    if (localMinute < 5 * 60 || localMinute >= 22 * 60) return 'Ночной вагон';
    if (localMinute < 11 * 60) return 'Утренний вагон';
    if (localMinute < 17 * 60) return 'Дневной вагон';
    return 'Вечерний вагон';
}

export function useSceneTime(sceneId: string | null, isArtworkStatic: boolean) {
    const [isForeground, setIsForeground] = useState(
        AppState.currentState === 'active' || AppState.currentState === null,
    );
    const [localMinute, setLocalMinute] = useState(getLocalMinute);

    useEffect(() => {
        const subscription = AppState.addEventListener('change', state => setIsForeground(state === 'active'));
        return () => subscription.remove();
    }, []);

    useEffect(() => {
        const hasLocalLight = sceneId === 'night-train' || (Platform.OS === 'ios' && sceneId === 'focus');
        if (!hasLocalLight || !isForeground) return;

        let timer: ReturnType<typeof setTimeout> | undefined;
        const updateTime = () => {
            const now = new Date();
            setLocalMinute(getLocalMinute(now));
            if (!isArtworkStatic) {
                const elapsed = now.getSeconds() * 1000 + now.getMilliseconds();
                timer = setTimeout(updateTime, MINUTE_MILLISECONDS - elapsed);
            }
        };
        updateTime();
        return () => clearTimeout(timer);
    }, [sceneId, isArtworkStatic, isForeground]);

    return { localMinute, isForeground };
}
