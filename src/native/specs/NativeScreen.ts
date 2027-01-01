import { TurboModuleRegistry, type CodegenTypes, type TurboModule } from 'react-native';

export interface Spec extends TurboModule {
    /** Прячет строку состояния и полоску «домой», а на Mac разворачивает окно на весь экран. */
    setFullscreen(isFullscreen: boolean): void;
    /** Не даёт экрану погаснуть самому. */
    setAwake(isAwake: boolean): void;
    /** Убирает указатель на Mac до следующего движения мыши. */
    hidePointer(): void;
    /** Окно на Mac вышло из полного экрана средствами системы. */
    readonly onFullscreenExit: CodegenTypes.EventEmitter<void>;
}

export default TurboModuleRegistry.get<Spec>('NativeScreen');
