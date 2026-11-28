export const PROCESSOR_NAME = 'sound-studio';

export type ComparisonSide = 0 | 1;
export type ComparisonVersions = [Uint8Array, Uint8Array];
export type ComparisonGains = [number, number];

export type ComparisonRequest = {
    wasm: WebAssembly.Module;
    sampleRate: number;
    versions: ComparisonVersions;
};

export type ComparisonReply =
    | { gains: ComparisonGains; isBalanced: boolean }
    | { error: string | Uint8Array<ArrayBuffer> };

export type AudioCommand =
    | ['load', Uint8Array]
    | ['knob', Uint8Array, number]
    | ['playback', boolean]
    | ['volume', number]
    | ['compare', ComparisonVersions, ComparisonGains, ComparisonSide]
    | ['compare-side', ComparisonSide]
    | ['end-comparison'];

export type AudioRequest = {
    id: number;
    command: AudioCommand;
};

export type AudioReply = {
    id: number;
    error?: string | Uint8Array<ArrayBuffer>;
};

export type AudioProcessorOptions = {
    processorOptions: { module: WebAssembly.Module };
};
