import type { Scene } from '../../player/catalog';

const TAB_MIN_WIDTH = 64;
const LARGE_TAB_MIN_WIDTH = 88;

/** Сколько сцен помещается в нижней панели. Если не все, последнее место занимает «Ещё». */
export function splitScenes(scenes: readonly Scene[], barWidth: number, isLargeText: boolean) {
    const capacity = Math.max(2, Math.floor(barWidth / (isLargeText ? LARGE_TAB_MIN_WIDTH : TAB_MIN_WIDTH)));
    if (scenes.length <= capacity) {
        return { directScenes: scenes, moreScenes: [] };
    }
    return { directScenes: scenes.slice(0, capacity - 1), moreScenes: scenes.slice(capacity - 1) };
}
