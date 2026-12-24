import type { LayoutKind } from '../../layout/getLayout';

export type Panel = 'appIcon' | 'menu' | 'settings' | 'sceneOrder' | 'timer' | 'scenarios' | 'scenarioSetup' | 'tools';

/**
 * Во что завёрнута панель: лист снизу, лист справа, окно по центру или список под кнопкой меню.
 * inline значит, что панель раскрывается прямо в колонке управления.
 */
export type PanelShell = 'bottom' | 'side' | 'window' | 'popover' | 'inline';

export function getPanelShell(kind: LayoutKind, panel: Panel | null): PanelShell {
    if (kind === 'compact') return 'bottom';
    if (kind === 'compactLandscape') return 'side';
    if (kind === 'regularLandscape' && panel === 'timer') return 'inline';
    return panel === 'menu' ? 'popover' : 'window';
}
