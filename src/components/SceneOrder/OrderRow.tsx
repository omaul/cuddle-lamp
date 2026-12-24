import React, { useContext, useLayoutEffect, useRef } from 'react';
import { View, type HostInstance, type ViewProps } from 'react-native';
import { RevealContext } from '../../input/focusContext';
import { useFocusTarget } from '../../input/useFocusTarget';
import styles from './styles';

interface OrderRowProps extends ViewProps {
    index: number;
    onMove: (direction: 1 | -1) => void;
}

/** Строка сцены. С клавиатуры её двигают стрелками вверх и вниз. */
const OrderRow: React.FC<OrderRowProps> = ({ index, onMove, style, ...props }) => {
    const row = useRef<HostInstance>(null);
    const reveal = useContext(RevealContext);
    const { isFocused } = useFocusTarget(row, {
        onArrow: key => {
            if (key === 'ArrowUp') onMove(-1);
            if (key === 'ArrowDown') onMove(1);
        },
    });

    // Список едет за строкой, которую двигают стрелками.
    useLayoutEffect(() => {
        if (isFocused && row.current) reveal?.show(row.current);
    }, [index, isFocused, reveal]);

    return <View {...props} ref={row} accessible style={[style, isFocused && styles.focused]} />;
};

export default OrderRow;
