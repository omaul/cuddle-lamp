import { useEffect, useState } from 'react';
import { Dimensions, Keyboard } from 'react-native';

/**
 * Сколько низа окна закрывает клавиатура. KeyboardAvoidingView здесь не подходит: он запускает свою анимацию,
 * и она спорит с анимацией высоты листа. На Android окно сжимается само, этого события там нет.
 */
export function useKeyboardInset(isEnabled: boolean): number {
    const [inset, setInset] = useState(0);

    useEffect(() => {
        if (!isEnabled) return;
        const subscription = Keyboard.addListener('keyboardWillChangeFrame', ({ endCoordinates: { screenY } }) => {
            // При плавной смене вместо движения iOS сообщает о спрятанной клавиатуре нулём.
            setInset(screenY === 0 ? 0 : Math.max(0, Dimensions.get('window').height - screenY));
        });
        return () => {
            subscription.remove();
            setInset(0);
        };
    }, [isEnabled]);

    return inset;
}
