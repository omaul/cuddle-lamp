import React from 'react';
import { Keyboard, Text, TextInput, View } from 'react-native';
import Choice from '../../../components/Choice';
import { useWindowPreview } from '../../../layout/LayoutProvider';
import { WINDOW_PRESETS } from '../../../layout/windowPresets';
import type { PlayerStatus } from '../../../player/Player';
import { colors } from '../../../theme';
import { STATUS_LABELS } from '../../lib/statusLabels';
import styles from './styles';

const STATUSES = Object.keys(STATUS_LABELS) as PlayerStatus[];
const TEST_TIMER_SECONDS = 5;

/** Полоса с иконками или только кнопки поверх картинки: вариант для телефона горизонтально ещё не выбран. */
export type CompactNavigation = 'rail' | 'buttons';

interface ToolsPanelProps {
    canPlay: boolean;
    sceneJson: string;
    onSceneJson: (json: string) => void;
    compactNavigation: CompactNavigation;
    onCompactNavigation: (value: CompactNavigation) => void;
    onTimer: (seconds: number) => void;
    onScenario?: (status: PlayerStatus) => void;
    onImport?: (json: string) => void;
    onClose: () => void;
}

/** Инструменты разработки: тестовые состояния, короткий таймер и импорт сцены из студии. */
const ToolsPanel: React.FC<ToolsPanelProps> = ({
    canPlay,
    sceneJson,
    onSceneJson,
    compactNavigation,
    onCompactNavigation,
    onTimer,
    onScenario,
    onImport,
    onClose,
}) => {
    const { preview, onPreview } = useWindowPreview();

    return (
        <>
            <Text accessibilityRole="header" style={styles.heading}>Размер окна</Text>
            <View style={styles.choices}>
                <Choice title="Настоящий" selected={preview === null} onPress={() => onPreview(null)} />
                {WINDOW_PRESETS.map(preset => (
                    <Choice
                        key={preset.title}
                        title={`${preset.title}, ${preset.width}×${preset.height}`}
                        selected={preview === preset}
                        onPress={() => onPreview(preset)}
                    />
                ))}
            </View>
            <Text accessibilityRole="header" style={styles.heading}>Навигация на телефоне горизонтально</Text>
            <View style={styles.choices}>
                <Choice
                    title="Полоса с иконками"
                    selected={compactNavigation === 'rail'}
                    onPress={() => onCompactNavigation('rail')}
                />
                <Choice
                    title="Только кнопки"
                    selected={compactNavigation === 'buttons'}
                    onPress={() => onCompactNavigation('buttons')}
                />
            </View>
            {onScenario && (
                <>
                    <Text accessibilityRole="header" style={styles.heading}>Тестовые состояния</Text>
                    <View style={styles.choices}>
                        {STATUSES.map(status => (
                            <Choice key={status} title={STATUS_LABELS[status]} onPress={() => onScenario(status)} />
                        ))}
                        <Choice
                            title="Запуск с таймером на 5 с"
                            onPress={() => {
                                onScenario('playing');
                                onTimer(TEST_TIMER_SECONDS);
                            }}
                        />
                    </View>
                </>
            )}
            {onImport && (
                <>
                    <Choice
                        title="5 с для проверки"
                        disabled={!canPlay}
                        onPress={() => {
                            onTimer(TEST_TIMER_SECONDS);
                            onClose();
                        }}
                    />
                    <Text accessibilityRole="header" style={styles.heading}>Импорт из студии</Text>
                    <TextInput
                        accessibilityLabel="JSON сцены"
                        placeholder="Вставьте JSON сцены"
                        placeholderTextColor={colors.secondary}
                        multiline
                        autoCorrect={false}
                        autoCapitalize="none"
                        spellCheck={false}
                        style={styles.input}
                        value={sceneJson}
                        onChangeText={onSceneJson}
                    />
                    <Choice
                        title="Загрузить сцену"
                        disabled={sceneJson.trim().length === 0}
                        onPress={() => {
                            Keyboard.dismiss();
                            onClose();
                            onImport(sceneJson);
                        }}
                    />
                </>
            )}
        </>
    );
};

export default ToolsPanel;
