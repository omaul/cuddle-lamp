import groove from '../../../scenes/groove.json';

const [beat] = groove.layers.flatMap(layer => layer.type === 'rhythm' ? [layer] : []);

/** Импульсы света следуют ударам из звуковой сцены. */
export const GROOVE_STEPS = (beat?.steps ?? []).map(({ at, body = 0, click = 0, accent = 0 }) => ({ at, body, click, accent }));
export const GROOVE_CYCLE_BEATS = beat?.cycleBeats ?? 4;
/** В миниатюре виден след сильного удара. */
export const GROOVE_PREVIEW = { beat: 0.25, bpm: 70 };
