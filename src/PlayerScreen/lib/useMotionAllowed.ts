import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Разрешены ли анимации. До ответа системы считаем, что нет. */
export function useMotionAllowed(): boolean {
    const [isMotionAllowed, setIsMotionAllowed] = useState(false);

    useEffect(() => {
        let isMounted = true;
        let hasPreferenceChanged = false;
        const preference = AccessibilityInfo.addEventListener('reduceMotionChanged', isReduced => {
            hasPreferenceChanged = true;
            setIsMotionAllowed(!isReduced);
        });
        AccessibilityInfo.isReduceMotionEnabled()
            .then(isReduced => {
                if (isMounted && !hasPreferenceChanged) {
                    setIsMotionAllowed(!isReduced);
                }
            })
            .catch(() => {});
        return () => {
            isMounted = false;
            preference.remove();
        };
    }, []);

    return isMotionAllowed;
}
