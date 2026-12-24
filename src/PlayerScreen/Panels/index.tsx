import React, { useState } from 'react';
import { View } from 'react-native';
import { t } from '../../i18n';
import AppIconPicker, { useAppIcon } from '../../components/AppIconPicker';
import ListRow from '../../components/ListRow';
import ScenarioSetup from '../../components/ScenarioSetup';
import SceneOrder from '../../components/SceneOrder';
import type { Scene } from '../../player/catalog';
import type { PlayerSnapshot, PlayerStatus } from '../../player/Player';
import { SCENARIO_TITLES, type ScenarioKind, type SessionOptions } from '../../player/sessions';
import { getPlaybackState } from '../lib/getPlaybackState';
import { isThermalScene } from '../lib/sceneKind';
import PanelSheet from '../PanelSheet';
import type { Panel, PanelSheetState } from '../PanelSheet/usePanelSheet';
import ScenarioList from '../Scenarios/ScenarioList';
import SettingsPanel from '../Settings/SettingsPanel';
import ToolsPanel from '../Settings/ToolsPanel';
import TimerPanel from '../Timer/TimerPanel';
import TimerRow from '../Timer/TimerRow';
import styles from './styles';

// У меню заголовка нет: оно открывается кнопкой в шапке, и так понятно, что это меню.
const PANEL_TITLES: Partial<Record<Panel, string>> = {
    settings: t('settings.title'),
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
    isMoodMatrixEnabled: boolean;
    onMoodMatrix: (value: boolean) => void;
    isStartingScenario: boolean;
    error?: string;
    onStartScenario: (options: SessionOptions) => Promise<boolean>;
    onTimer: (seconds: number | null) => void;
    onExtendTimer: (seconds: number) => void;
    onScenario?: (status: PlayerStatus) => void;
    onImport?: (json: string) => void;
}

/** Всё, что открывается в выезжающем листе: меню, настройки, сценарии и таймер. */
const Panels: React.FC<PanelsProps> = ({
    sheet,
    snapshot,
    scenes,
    isSceneOrderDefault,
    onSceneOrder,
    isArtworkStatic,
    onArtworkStatic,
    isMoodMatrixEnabled,
    onMoodMatrix,
    isStartingScenario,
    error,
    onStartScenario,
    onTimer,
    onExtendTimer,
    onScenario,
    onImport,
}) => {
    const appIcon = useAppIcon();
    const [scenarioKind, setScenarioKind] = useState<ScenarioKind>('evening');
    const [sceneJson, setSceneJson] = useState('');
    const { canPlay } = getPlaybackState(snapshot);

    const handleSelectScenario = (kind: ScenarioKind) => {
        setScenarioKind(kind);
        sheet.open('scenarioSetup');
    };

    const handleSelectTimer = (seconds: number | null) => {
        onTimer(seconds);
        sheet.close();
    };

    const renderMenu = () => (
        <>
            {isThermalScene(snapshot.sceneId) && (
                <View style={styles.timer}>
                    <TimerRow
                        snapshot={snapshot}
                        isExpanded={false}
                        onOpen={() => sheet.open('timer')}
                        onExtend={onExtendTimer}
                    />
                </View>
            )}
            <ListRow title={t('scenarios.title')} onPress={() => sheet.openScenarios(false)} />
            <ListRow title={t('settings.title')} onPress={() => sheet.open('settings')} />
        </>
    );

    const renderPanel = () => {
        switch (sheet.openPanel) {
            case 'menu':
                return renderMenu();
            case 'settings':
                return (
                    <SettingsPanel
                        isArtworkStatic={isArtworkStatic}
                        onArtworkStatic={onArtworkStatic}
                        isMoodMatrixEnabled={isMoodMatrixEnabled}
                        onMoodMatrix={onMoodMatrix}
                        hasAppIcons={appIcon.currentIcon !== null}
                        hasTools={__DEV__ && (onScenario !== undefined || onImport !== undefined)}
                        onOpen={sheet.open}
                    />
                );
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
                        isTimerOff={snapshot.remainingSeconds === null}
                        onSelect={handleSelectTimer}
                    />
                );
            case 'tools':
                return __DEV__ && (
                    <ToolsPanel
                        canPlay={canPlay}
                        sceneJson={sceneJson}
                        onSceneJson={setSceneJson}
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

    return (
        <PanelSheet sheet={sheet} title={getPanelTitle(sheet.openPanel, scenarioKind)}>{renderPanel()}</PanelSheet>
    );
};

export default Panels;
