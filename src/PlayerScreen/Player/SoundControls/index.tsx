import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { t } from '../../../i18n';
import Knob from '../../../components/Knob';
import PresetPicker from '../../../components/PresetPicker';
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
    onSelectKnob,
    onKnob,
    onReset,
}) => (
    <View style={!isStandaloneFrequency && styles.panel}>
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
        {(!activeKnob.choices || knobs.length > 1) && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.parameters}>
                {knobs.map(knob => {
                    const isSelected = knob.id === activeKnob.id;
                    return (
                        <Pressable
                            key={knob.id}
                            accessibilityRole="tab"
                            accessibilityState={{ selected: isSelected }}
                            onPress={() => onSelectKnob(knob.id)}
                            style={[styles.parameter, isSelected && styles.selectedParameter]}
                        >
                            <Text style={[styles.parameterLabel, isSelected && styles.selectedLabel]}>{knob.name}</Text>
                        </Pressable>
                    );
                })}
            </ScrollView>
        )}
        {!isStandaloneFrequency && (
            <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: !canPlay }}
                disabled={!canPlay}
                onPress={onReset}
                style={({ pressed }) => [styles.reset, (pressed || !canPlay) && styles.pressed]}
            >
                <Text style={styles.resetLabel}>{t('knob.reset')}</Text>
            </Pressable>
        )}
    </View>
);

export default SoundControls;
