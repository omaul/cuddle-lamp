export const RAIL_PADDING = 6;
export const RAIL_FADE_HEIGHT = 24;

const getStrength = (hidden: number) => Math.max(0, Math.min(1, (hidden - RAIL_PADDING) / (RAIL_FADE_HEIGHT - RAIL_PADDING)));

/** Сила фейда у краёв списка. Пока за край ушёл только отступ, сцены видны целиком, и фейда нет. */
export function getRailFade(offset: number, viewport: number, content: number) {
    const maxOffset = viewport > 0 ? Math.max(0, content - viewport) : 0;
    const position = Math.max(0, Math.min(offset, maxOffset));
    return { top: getStrength(position), bottom: getStrength(maxOffset - position) };
}
