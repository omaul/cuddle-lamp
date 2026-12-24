import React, { useRef } from 'react';
import { Platform, Pressable, Switch, View, type HostInstance, type SwitchProps } from 'react-native';
import { useFocusTarget } from '../../input/useFocusTarget';
import styles from './styles';

interface ToggleProps extends Pick<SwitchProps, 'accessibilityLabel' | 'accessibilityHint'> {
    value: boolean;
    onChange: (value: boolean) => void;
}

/** На Mac система рисует вместо переключателя галочку, на тёмном фоне её почти не видно. Там рисуем его сами. */
const isDrawn = Platform.OS === 'ios' && Platform.isMacCatalyst;

/** Сам переключатель ниже минимальных 44 точек, остаток добираем вокруг него. */
const HIT_SLOP = 10;

/** Переключатель, до которого можно дойти с клавиатуры. */
const Toggle: React.FC<ToggleProps> = ({ value, onChange, ...props }) => {
    const node = useRef<HostInstance>(null);
    const { isFocused } = useFocusTarget(node, { onActivate: () => onChange(!value) });

    return (
        <View ref={node} collapsable={false} style={[styles.frame, isFocused && styles.focused]}>
            {isDrawn ? (
                <Pressable
                    {...props}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: value }}
                    hitSlop={HIT_SLOP}
                    onPress={() => onChange(!value)}
                    style={[styles.track, value && styles.trackOn]}
                >
                    <View style={styles.thumb} />
                </Pressable>
            ) : (
                <Switch {...props} value={value} onValueChange={onChange} />
            )}
        </View>
    );
};

export default Toggle;
