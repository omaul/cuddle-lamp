import React, { useRef } from 'react';
import { TextInput, type TextInputProps } from 'react-native';
import { focusStore } from '../../input/focusStore';
import { useFocusTarget } from '../../input/useFocusTarget';
import { colors } from '../../theme';
import styles from './styles';

/** Поле ввода, в которое можно попасть клавишей Tab. */
const Field: React.FC<TextInputProps> = ({ editable = true, selectTextOnFocus = false, value, style, ...props }) => {
    const input = useRef<React.ComponentRef<typeof TextInput>>(null);
    const { isFocused, target } = useFocusTarget(input, {
        isDisabled: !editable,
        onFocus: () => {
            if (!input.current?.isFocused()) input.current?.focus();
        },
        onBlur: () => input.current?.blur(),
    });

    return (
        <TextInput
            placeholderTextColor={colors.secondary}
            // Enter не снимает фокус: неверное число можно сразу исправить.
            submitBehavior="submit"
            {...props}
            ref={input}
            editable={editable}
            value={value}
            onFocus={() => {
                focusStore.follow(target);
                // Сам TextInput на iOS при autoFocus текст не выделяет.
                if (selectTextOnFocus && value) input.current?.setSelection(0, value.length);
            }}
            onBlur={() => focusStore.leave(target)}
            style={[styles.input, style, isFocused && styles.focused]}
        />
    );
};

export default Field;
