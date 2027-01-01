import React, { useState } from 'react';
import { t } from '../../i18n';
import AppIconPicker, { useAppIcon } from '../../components/AppIconPicker';
import ListRow from '../../components/ListRow';
import ScenarioSetup from '../../components/ScenarioSetup';
import SceneOrder from '../../components/SceneOrder';
import type { Scene } from '../../player/catalog';
import type { PlayerSnapshot, PlayerStatus } from '../../player/Player';
import { ARE_SCENARIOS_VISIBLE, SCENARIO_TITLES, type ScenarioKind, type SessionOptions } from '../../player/sessions';
import { getPlaybackState } from '../lib/getPlaybackState';
import PanelSheet from '../PanelSheet';
import type { Panel } from '../PanelSheet/getPanelShell';
import type { PanelSheetState } from '../PanelSheet/usePanelSheet';
import ScenarioList from '../Scenarios/ScenarioList';
import SettingsPanel from '../Settings/SettingsPanel';
import ToolsPanel, { type CompactNavigation } from '../Settings/ToolsPanel';
import TimerPanel from '../Timer/TimerPanel';
import { formatRemainingSeconds } from '../Timer/formatRemainingSeconds';

// У меню заголовка нет: оно открывается кнопкой в шапке, и так понятно, что это меню.
const PANEL_TITLES: Partial<Record<Panel, string>> = {
    appIcon: t('appIcon.title'),
    sceneOrder: t('sceneOrder.title'),
    timer: t('timer.title'),
    scenarios: t('scenarios.title'),
    tools: 'Инструменты разработки',
};

function getPanelTitle(panel: Panel | null, scenarioKind: ScenarioKind): string | undefined {
    if (panel === null) return undefined;
    if (panel === 'scenarioSetup') return SCENARIO_TITLES[scenarioKind];
    return PANEL_TITLES[panel];
}

interface PanelsProps {
    sheet: PanelSheetState;
    snapshot: PlayerSnapshot;
    scenes: readonly Scene[];
    isSceneOrderDefault: boolean;
    onSceneOrder: (ids: readonly string[]) => void;
    isArtworkStatic: boolean;
    onArtworkStatic: (value: boolean) => void;
    isStartingScenario: boolean;
    error?: string;
    onStartScenario: (options: SessionOptions) => Promise<boolean>;
    timerSeconds: number | null;
    lastTimerSeconds?: number;
    onTimer: (seconds: number | null) => void;
    onAdjustTimer: (seconds: number) => void;
    compactNavigation: CompactNavigation;
    onCompactNavigation: (value: CompactNavigation) => void;
    onScenario?: (status: PlayerStatus) => void;
    onImport?: (json: string) => void;
}

/** Всё, что открывается поверх экрана: меню и его вложенные экраны. */
const Panels: React.FC<PanelsProps> = ({
    sheet,
    snapshot,
    scenes,
    isSceneOrderDefault,
    onSceneOrder,
    isArtworkStatic,
    onArtworkStatic,
    isStartingScenario,
    error,
    onStartScenario,
    timerSeconds,
    lastTimerSeconds,
    onTimer,
    onAdjustTimer,
    compactNavigation,
    onCompactNavigation,
    onScenario,
    onImport,
}) => {
    const appIcon = useAppIcon();
    const [scenarioKind, setScenarioKind] = useState<ScenarioKind>('evening');
    const [sceneJson, setSceneJson] = useState('');
    const { canPlay } = getPlaybackState(snapshot);
    const remainingTime = snapshot.remainingSeconds === null ? undefined : formatRemainingSeconds(snapshot.remainingSeconds);

    const handleSelectScenario = (kind: ScenarioKind) => {
        setScenarioKind(kind);
        sheet.open('scenarioSetup');
    };

    const handleSelectTimer = (seconds: number | null) => {
        onTimer(seconds);
        // После выключения экран остаётся: на нём снова колесо, и можно сразу выбрать другое время.
        if (seconds !== null) sheet.close();
    };

    const renderMenu = () => (
        <>
            <ListRow
                title={t('timer.title')}
                value={remainingTime}
                accessibilityLabel={remainingTime ? t('timer.accessibility', { value: remainingTime }) : t('timer.title')}
                onPress={() => sheet.open('timer')}
            />
            {ARE_SCENARIOS_VISIBLE && <ListRow title={t('scenarios.title')} onPress={() => sheet.open('scenarios')} />}
            <SettingsPanel
                isArtworkStatic={isArtworkStatic}
                onArtworkStatic={onArtworkStatic}
                hasAppIcons={appIcon.currentIcon !== null}
                hasTools={__DEV__ && (onScenario !== undefined || onImport !== undefined)}
                onOpen={sheet.open}
            />
        </>
    );

    const renderPanel = () => {
        switch (sheet.openPanel) {
            case 'menu':
                return renderMenu();
            case 'appIcon':
                return <AppIconPicker {...appIcon} />;
            case 'sceneOrder':
                return <SceneOrder scenes={scenes} isDefault={isSceneOrderDefault} onReorder={onSceneOrder} />;
            case 'scenarios':
                return <ScenarioList onSelect={handleSelectScenario} />;
            case 'scenarioSetup':
                return (
                    <ScenarioSetup
                        kind={scenarioKind}
                        canStart={canPlay && !isStartingScenario}
                        error={error}
                        onStart={onStartScenario}
                        onStarted={sheet.close}
                    />
                );
            case 'timer':
                return (
                    <TimerPanel
                        canPlay={canPlay}
                        timerSeconds={timerSeconds}
                        lastTimerSeconds={lastTimerSeconds}
                        remainingSeconds={snapshot.remainingSeconds}
                        onSelect={handleSelectTimer}
                        onAdjust={onAdjustTimer}
                    />
                );
            case 'tools':
                return __DEV__ && (
                    <ToolsPanel
                        canPlay={canPlay}
                        sceneJson={sceneJson}
                        onSceneJson={setSceneJson}
                        compactNavigation={compactNavigation}
                        onCompactNavigation={onCompactNavigation}
                        onTimer={onTimer}
                        onScenario={onScenario}
                        onImport={onImport}
                        onClose={sheet.close}
                    />
                );
            case null:
                return null;
        }
    };

    // Пока открыта панель, поля и списки в ней не пересоздаются: при повороте меняется только оболочка.
    return sheet.isVisible && (
        <PanelSheet sheet={sheet} title={getPanelTitle(sheet.openPanel, scenarioKind)}>{renderPanel()}</PanelSheet>
    );
};

export default Panels;
