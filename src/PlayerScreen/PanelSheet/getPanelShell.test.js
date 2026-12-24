import { getPanelShell } from './getPanelShell';

test('на телефоне панели выезжают листом: снизу или справа', () => {
    expect(getPanelShell('compact', 'settings')).toBe('bottom');
    expect(getPanelShell('compact', 'timer')).toBe('bottom');
    expect(getPanelShell('compactLandscape', 'settings')).toBe('side');
    expect(getPanelShell('compactLandscape', 'timer')).toBe('side');
});

test('в просторном окне настройки открываются по центру, а меню — под своей кнопкой', () => {
    expect(getPanelShell('regular', 'settings')).toBe('window');
    expect(getPanelShell('regular', 'timer')).toBe('window');
    expect(getPanelShell('regular', 'menu')).toBe('popover');
    expect(getPanelShell('regularLandscape', 'scenarios')).toBe('window');
});

test('таймер раскрывается в колонке управления только в просторном горизонтальном окне', () => {
    expect(getPanelShell('regularLandscape', 'timer')).toBe('inline');
});
