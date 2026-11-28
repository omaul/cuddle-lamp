import { createEngine, readEngineError } from './engine';
import { PROCESSOR_NAME } from './audio-protocol';
import type {
    AudioProcessorOptions, AudioReply, AudioRequest, ComparisonGains, ComparisonSide, ComparisonVersions,
} from './audio-protocol';

type Engine = ReturnType<typeof createEngine>;
type StereoBlock = [Float32Array, Float32Array];
type Comparison = {
    decks: [Engine, Engine];
    gains: ComparisonGains;
    side: ComparisonSide;
    blend: number;
    level: number;
    volume: number;
    enterFadeSeconds: number;
    isClosing: boolean;
};

export function createStereoBlock(frames: number): StereoBlock {
    return [new Float32Array(frames), new Float32Array(frames)];
}

export function advanceFade(value: number, target: number, step: number) {
    return value + Math.max(-step, Math.min(step, target - value));
}

class SoundStudio extends AudioWorkletProcessor {
    private readonly engine: Engine;
    private readonly wasm: WebAssembly.Module;
    private comparison?: Comparison;
    private first = createStereoBlock(128);
    private second = createStereoBlock(128);
    private volume = 1;
    private isPlaying = false;

    constructor({ processorOptions }: AudioProcessorOptions) {
        super();
        this.wasm = processorOptions.module;
        this.engine = createEngine(this.wasm, sampleRate);
        this.port.onmessage = this.handleCommand.bind(this);
    }

    private startComparison(versions: ComparisonVersions, gains: ComparisonGains, side: ComparisonSide) {
        const createDeck = (version: Uint8Array) => {
            const deck = createEngine(this.wasm, sampleRate);
            deck.loadComparisonVersion(version);
            if (this.isPlaying) deck.playback(true);
            return deck;
        };
        this.comparison = {
            decks: [createDeck(versions[0]), createDeck(versions[1])],
            gains,
            side,
            blend: side,
            level: 0,
            volume: this.volume,
            enterFadeSeconds: this.isPlaying ? 2.5 : 0.12,
            isClosing: false,
        };
    }

    private handleCommand({ data: { id, command } }: MessageEvent<AudioRequest>) {
        const reply: AudioReply = { id };
        try {
            switch (command[0]) {
                case 'load':
                    this.engine.load(command[1]);
                    break;
                case 'knob':
                    this.engine.knob(command[1], command[2]);
                    break;
                case 'playback':
                    this.engine.playback(command[1]);
                    this.comparison?.decks.forEach(deck => deck.playback(command[1]));
                    this.isPlaying = command[1];
                    break;
                case 'volume':
                    this.volume = command[1];
                    this.engine.volume(command[1]);
                    break;
                case 'compare':
                    this.startComparison(command[1], command[2], command[3]);
                    break;
                case 'compare-side':
                    if (this.comparison) this.comparison.side = command[1];
                    break;
                case 'end-comparison':
                    if (this.comparison) this.comparison.isClosing = true;
                    break;
            }
        } catch (error) {
            reply.error = readEngineError(error);
        }
        this.port.postMessage(reply);
    }

    process(_inputs: Float32Array[][], outputs: Float32Array[][]) {
        const [left, right] = outputs[0] ?? [];
        if (!left || !right) return true;
        this.engine.render(left, right);
        const comparison = this.comparison;
        if (!comparison) return true;
        if (this.first[0].length !== left.length) {
            this.first = createStereoBlock(left.length);
            this.second = createStereoBlock(left.length);
        }
        const [firstLeft, firstRight] = this.first;
        const [secondLeft, secondRight] = this.second;
        comparison.decks[0].render(firstLeft, firstRight);
        comparison.decks[1].render(secondLeft, secondRight);
        const sideStep = 1 / (0.03 * sampleRate);
        const modeStep = 1 / ((comparison.isClosing ? 0.12 : comparison.enterFadeSeconds) * sampleRate);
        const volumeStep = 1 / (0.05 * sampleRate);
        const targetLevel = comparison.isClosing ? 0 : 1;
        for (let frame = 0; frame < left.length; frame++) {
            comparison.blend = advanceFade(comparison.blend, comparison.side, sideStep);
            comparison.level = advanceFade(comparison.level, targetLevel, modeStep);
            comparison.volume = advanceFade(comparison.volume, this.volume, volumeStep);
            const gain = comparison.level * comparison.volume;
            const firstGain = gain * (1 - comparison.blend) * comparison.gains[0];
            const secondGain = gain * comparison.blend * comparison.gains[1];
            const normalGain = 1 - comparison.level;
            left[frame] = left[frame] * normalGain + firstLeft[frame] * firstGain + secondLeft[frame] * secondGain;
            right[frame] = right[frame] * normalGain + firstRight[frame] * firstGain + secondRight[frame] * secondGain;
        }
        if (comparison.isClosing && comparison.level === 0) this.comparison = undefined;
        return true;
    }
}

registerProcessor(PROCESSOR_NAME, SoundStudio);
