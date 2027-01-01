import { getPanelShell } from './getPanelShell';

test('на телефоне панели выезжают листом: снизу или справа', () => {
    expect(getPanelShell('compact')).toBe('bottom');
    expect(getPanelShell('compactLandscape')).toBe('side');
});

test('в просторном окне панели открываются по центру', () => {
    expect(getPanelShell('regular')).toBe('window');
    expect(getPanelShell('regularLandscape')).toBe('window');
});
