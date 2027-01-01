import type { LayoutKind } from '../../layout/getLayout';

/** Меню и его вложенные экраны. timer — своя длительность таймера: остальной таймер лежит в самом меню. */
export type Panel = 'menu' | 'timer' | 'appIcon' | 'sceneOrder' | 'scenarios' | 'scenarioSetup' | 'tools';

/** Во что завёрнута панель: лист снизу, лист справа или окно по центру. */
export type PanelShell = 'bottom' | 'side' | 'window';

export function getPanelShell(kind: LayoutKind): PanelShell {
    if (kind === 'compact') return 'bottom';
    return kind === 'compactLandscape' ? 'side' : 'window';
}
