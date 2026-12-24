import { createContext } from 'react';
import type { HostInstance } from 'react-native';
import type { FocusScope } from './focusStore';

/** Пока открыта панель, клавиатура ходит только по ней. */
export const FocusScopeContext = createContext<FocusScope>('screen');

export interface Reveal {
    /** Прокручивает список к элементу, который получил фокус. */
    show: (node: HostInstance) => void;
    /** Держит выбранный элемент на виду, в том числе после изменения размера списка. null снимает выбор. */
    pin: (node: HostInstance | null) => void;
}

/** Ближайший список, внутри которого лежит элемент. */
export const RevealContext = createContext<Reveal | null>(null);
