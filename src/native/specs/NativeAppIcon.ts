import { TurboModuleRegistry, type TurboModule } from 'react-native';

export interface Spec extends TurboModule {
    getCurrentIcon(): Promise<string | null>;
    setIcon(name: string): Promise<void>;
}

export default TurboModuleRegistry.get<Spec>('NativeAppIcon');
