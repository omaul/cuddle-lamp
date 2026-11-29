import { TurboModuleRegistry } from 'react-native';
import type { TurboModule } from 'react-native';

export interface Spec extends TurboModule {
    readSnapshot(): string;
    loadScene(json: string, knobsJson: string): number;
    startSession(json: string): number;
    extendStage(id: number, stage: number, seconds: number): number;
    nextStage(id: number, stage: number): number;
    endSession(id: number): number;
    setPlaying(isPlaying: boolean): number;
    setKnob(sceneId: string, id: string, value: number): number;
    resetKnobs(sceneId: string): number;
    setTimer(seconds: number): number;
    extendTimer(seconds: number): number;
    setVolume(volume: number): void;
}

export default TurboModuleRegistry.get<Spec>('NativeSoundEngine');
