import type { ComparisonReply, ComparisonRequest } from './audio-protocol';
import { createEngine, readEngineError } from './engine';

const WARMUP_SECONDS = 3;
const MEASUREMENT_SECONDS = 12;
const SILENCE_RMS = 1e-5;

export function measureVersion(wasm: WebAssembly.Module, rate: number, bytes: Uint8Array) {
    const engine = createEngine(wasm, rate);
    engine.loadComparisonVersion(bytes);
    engine.playback(true);
    const left = new Float32Array(128);
    const right = new Float32Array(left.length);
    const from = Math.ceil(WARMUP_SECONDS * rate / left.length);
    const blocks = Math.ceil(MEASUREMENT_SECONDS * rate / left.length);
    const bassCoefficient = 1 - Math.exp(-2 * Math.PI * 90 / rate);
    const trebleCoefficient = 1 - Math.exp(-2 * Math.PI * 1600 / rate);
    let energy = 0;

    // Понижает вклад самого низкого гула и учитывает чувствительность слуха к верхней середине.
    const createWeighting = () => {
        let bass = 0;
        let mids = 0;
        return (sample: number) => {
            bass += (sample - bass) * bassCoefficient;
            const body = sample - bass;
            mids += (body - mids) * trebleCoefficient;
            return body + 0.56 * (body - mids);
        };
    };
    const weightLeft = createWeighting();
    const weightRight = createWeighting();
    for (let block = 0; block < from + blocks; block++) {
        engine.render(left, right);
        for (let frame = 0; frame < left.length; frame++) {
            const weightedLeft = weightLeft(left[frame]);
            const weightedRight = weightRight(right[frame]);
            if (block >= from) energy += weightedLeft ** 2 + weightedRight ** 2;
        }
    }
    return Math.sqrt(energy / (2 * blocks * left.length));
}

self.onmessage = ({ data: { wasm, sampleRate, versions } }: MessageEvent<ComparisonRequest>) => {
    let reply: ComparisonReply;
    try {
        const first = measureVersion(wasm, sampleRate, versions[0]);
        const second = measureVersion(wasm, sampleRate, versions[1]);
        const target = Math.min(first, second);
        reply = target < SILENCE_RMS
            ? { gains: [1, 1], isBalanced: false }
            : { gains: [target / first, target / second], isBalanced: true };
    } catch (error) {
        reply = { error: readEngineError(error) };
    }
    self.postMessage(reply);
};
