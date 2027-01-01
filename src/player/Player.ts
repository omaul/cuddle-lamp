import type { KnobLabel, Scene } from './catalog';
import type { SessionRequest } from './sessions';

export type PlayerStatus = 'loading' | 'paused' | 'playing' | 'fading' | 'error';

export interface BellNote {
    midi: number;
    level: number;
    /** Номер удара: у каждой следующей ноты он больше. */
    strike: number;
}

/** Место в цикле ритма: доля от его начала и темп. */
export interface RhythmPosition {
    beat: number;
    bpm: number;
}

export interface SessionStageId {
    id: number;
    stageIndex: number;
}

interface SessionSnapshot extends SessionStageId {
    name: string;
    stageName: string;
    stageCount: number;
    remainingSeconds: number;
    isEntering: boolean;
}

export interface SessionResult {
    id: number;
    reason: 'silence' | 'finalScene' | 'stopped' | 'timer' | 'replaced';
    isFinishing: boolean;
}

export interface PlayerSnapshot {
    status: PlayerStatus;
    sceneId: string | null;
    sceneName?: string;
    isSessionScene?: boolean;
    knobLabels?: readonly KnobLabel[];
    knobs: Readonly<Record<string, number>>;
    remainingSeconds: number | null;
    session?: SessionSnapshot;
    sessionResult?: SessionResult;
    rms: number;
    bells?: readonly BellNote[];
    rhythm?: RhythmPosition;
    error?: string;
}

export interface Player {
    getSnapshot(): PlayerSnapshot;
    subscribe(listener: () => void): () => void;
    loadScene(scene: Scene): Promise<void>;
    startSession(request: SessionRequest): Promise<void>;
    extendStage(stage: SessionStageId, seconds: number): Promise<void>;
    nextStage(stage: SessionStageId): Promise<void>;
    endSession(id: number): Promise<void>;
    setPlaying(isPlaying: boolean): Promise<void>;
    setKnob(sceneId: string, knobId: string, value: number): Promise<void>;
    resetKnobs(sceneId: string): Promise<void>;
    setTimer(seconds: number | null): Promise<void>;
    /** Продлевает идущий таймер, отрицательное число сокращает. Меньше нуля остаток не становится: такая правка не применяется. */
    adjustTimer(seconds: number): Promise<void>;
    setVolume(volume: number): Promise<void>;
}
