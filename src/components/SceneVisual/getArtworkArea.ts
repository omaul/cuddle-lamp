import type { Area } from '../../layout/types';
import type { SceneType } from '../../player/catalog';

/** Меньше этого картинку уже не разобрать. */
const MIN_ARTWORK_SIZE = 120;

/**
 * Место для картинки или null, если показывать её негде. Картинка в рамке уступает тесное место управлению.
 * Фон остаётся всегда: его зона растёт вверх и влево, потому что управление лежит снизу или справа.
 */
export function getArtworkArea(area: Area, artwork: SceneType['artwork']): Area | null {
    if (Math.min(area.width, area.height) >= MIN_ARTWORK_SIZE) return area;
    if (artwork === 'framed') return null;
    const width = Math.max(area.width, MIN_ARTWORK_SIZE);
    const height = Math.max(area.height, MIN_ARTWORK_SIZE);
    return { x: area.x + area.width - width, y: area.y + area.height - height, width, height };
}
