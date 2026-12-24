import { getKnobChoice, type Scene } from '../../player/catalog';
import type { PlayerSnapshot } from '../../player/Player';
import { isToneScene } from './sceneKind';

/** Ручки, у которых есть значение, и частота тона, если сцена её выбирает. */
export function getSceneKnobs(snapshot: PlayerSnapshot, scene?: Scene) {
    const knobs = (snapshot.knobLabels ?? scene?.knobs ?? []).filter(knob => snapshot.knobs[knob.id] !== undefined);
    const frequencyKnob = isToneScene(snapshot.sceneId)
        ? knobs.find(knob => knob.id === 'frequency' && knob.choices?.param === 'tone.frequencyHz')
        : undefined;
    const frequencyHz = frequencyKnob?.choices
        ? getKnobChoice(frequencyKnob.choices, snapshot.knobs[frequencyKnob.id])
        : undefined;

    return { knobs, frequencyHz, hasStandaloneFrequency: frequencyKnob !== undefined && knobs.length === 1 };
}
