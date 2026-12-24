import React from 'react';
import { Text, View } from 'react-native';
import { t } from '../../../i18n';
import Knob from '../../../components/Knob';
import PresetPicker from '../../../components/PresetPicker';
import ScrollArea from '../../../components/ScrollArea';
import Touchable from '../../../components/Touchable';
import type { KnobLabel } from '../../../player/catalog';
import styles from './styles';

interface SoundControlsProps {
    sceneId: string;
    knobs: readonly KnobLabel[];
    activeKnob: KnobLabel;
    position: number;
    canPlay: boolean;
    /** Единственная ручка сцены — выбор частоты тона: без подложки, списка ручек и сброса. */
    isStandaloneFrequency: boolean;
    /** Регулятор и параметры стоят рядом, а не друг под другом: так они ниже. */
    isSideBySide: boolean;
    onSelectKnob: (id: string) => void;
    onKnob: (id: string, value: number) => void;
    onReset: () => void;
}

/** Ручки сцены: регулятор выбранной ручки, переключение между ручками и сброс. */
const SoundControls: React.FC<SoundControlsProps> = ({
    sceneId,
    knobs,
    activeKnob,
    position,
    canPlay,
    isStandaloneFrequency,
    isSideBySide,
    onSelectKnob,
    onKnob,
    onReset,
}) => {
    const isRow = isSideBySide && !activeKnob.choices;
    const parameters = knobs.map(knob => {
        const isSelected = knob.id === activeKnob.id;
        return (
            <Touchable
                key={knob.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: isSelected }}
                onPress={() => onSelectKnob(knob.id)}
                style={[styles.parameter, isSelected && styles.selectedParameter]}
            >
                <Text style={[styles.parameterLabel, isSelected && styles.selectedLabel]}>{knob.name}</Text>
            </Touchable>
        );
    });

    return (
        <View style={!isStandaloneFrequency && styles.panel}>
            <View style={isRow && styles.row}>
                {activeKnob.choices ? (
                    <PresetPicker
                        key={`${sceneId}/${activeKnob.id}`}
                        title={activeKnob.name}
                        choices={activeKnob.choices}
                        position={position}
                        isDisabled={!canPlay}
                        isCompact={isStandaloneFrequency}
                        onSelect={next => onKnob(activeKnob.id, next)}
                    />
                ) : (
                    <Knob
                        key={`${sceneId}/${activeKnob.id}`}
                        title={activeKnob.name}
                        value={position}
                        disabled={!canPlay}
                        onChange={next => onKnob(activeKnob.id, next)}
                    />
                )}
                {(!activeKnob.choices || knobs.length > 1) && (isRow ? (
                    <View style={styles.sideParameters}>{parameters}</View>
                ) : (
                    <ScrollArea horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.parameters}>
                        {parameters}
                    </ScrollArea>
                ))}
            </View>
            {!isStandaloneFrequency && (
                <Touchable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: !canPlay }}
                    disabled={!canPlay}
                    onPress={onReset}
                    style={[styles.reset, !canPlay && styles.disabled]}
                >
                    <Text style={styles.resetLabel}>{t('knob.reset')}</Text>
                </Touchable>
            )}
        </View>
    );
};

export default SoundControls;
