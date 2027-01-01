import { Platform } from 'react-native';
import TimerField from './TimerField';
import TimerWheel from './TimerWheel';

const isMac = Platform.OS === 'ios' && Platform.isMacCatalyst;

/** Выбор длительности: колесо под палец, на Mac поля для чисел. */
export default isMac ? TimerField : TimerWheel;
