import {
    Easing, LinearTransition, withTiming,
    type EntryAnimationsValues, type ExitAnimationsValues, type SharedValue,
} from 'react-native-reanimated';

/** Кривая и длительность, с которыми в iOS выезжают листы и сменяются экраны. */
export const SYSTEM_CURVE = [0.32, 0.72, 0, 1] as const;
export const SYSTEM_DURATION = 450;

// Нижний экран отстаёт от верхнего: сдвигается только на треть ширины.
const PARALLAX = 0.3;
const TIMING = { duration: SYSTEM_DURATION, easing: Easing.bezier(...SYSTEM_CURVE) };

/**
 * Смена экранов внутри листа, как в системной навигации: вложенный приходит справа и ложится сверху,
 * прежний отъезжает влево. При возврате всё наоборот. Направление нужно и экрану, которого в дереве уже нет,
 * поэтому оно приходит общим значением, а не свойством.
 */
export function createPageTransition(isBack: SharedValue<boolean>) {
    return {
        entering: ({ targetWidth }: EntryAnimationsValues) => {
            'worklet';
            const back = isBack.get();
            return {
                initialValues: { opacity: back ? 0 : 1, transform: [{ translateX: targetWidth * (back ? -PARALLAX : 1) }] },
                animations: { opacity: withTiming(1, TIMING), transform: [{ translateX: withTiming(0, TIMING) }] },
            };
        },
        exiting: ({ currentWidth }: ExitAnimationsValues) => {
            'worklet';
            const back = isBack.get();
            return {
                initialValues: { opacity: 1, transform: [{ translateX: 0 }] },
                animations: {
                    opacity: withTiming(back ? 1 : 0, TIMING),
                    transform: [{ translateX: withTiming(currentWidth * (back ? 1 : -PARALLAX), TIMING) }],
                },
            };
        },
        /** Высота листа меняется вместе с экранами. */
        resize: LinearTransition.duration(SYSTEM_DURATION).easing(TIMING.easing),
    };
}
