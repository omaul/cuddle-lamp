import { TurboModuleRegistry, type CodegenTypes, type TurboModule } from 'react-native';

export interface Spec extends TurboModule {
    /** Строка меню на Mac и iPad: JSON с группами команд. */
    setMenu(json: string): void;
    readonly onKey: CodegenTypes.EventEmitter<Readonly<{ key: string; isShift: boolean }>>;
    readonly onCommand: CodegenTypes.EventEmitter<string>;
}

export default TurboModuleRegistry.get<Spec>('NativeKeyboard');
