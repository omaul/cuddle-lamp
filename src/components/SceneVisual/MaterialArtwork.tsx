import React from 'react';
import LampMaterialView from '../../native/specs/LampMaterialViewNativeComponent';
import { GROOVE_CYCLE_BEATS, GROOVE_PREVIEW, GROOVE_STEPS } from './groovePattern';
import type { SceneArtworkProps } from './index';
import styles from './styles';

type MaterialProps = SceneArtworkProps & { sceneId: string };

export function getMaterialProps({
    sceneId, width, height, area, isPlaying, isMotionAllowed, bells, rhythm, drive, rms,
}: MaterialProps) {
    const playing = isPlaying && isMotionAllowed;
    const groove = sceneId === 'groove';
    // У ноты длинный хвост. Порядок голосов в снимке не обязательно совпадает с порядком ударов.
    const note = sceneId === 'sparse-notes' && playing && bells?.length
        ? bells.reduce((last, next) => next.strike > last.strike ? next : last)
        : undefined;
    const position = groove && playing && rhythm ? rhythm : GROOVE_PREVIEW;
    return {
        scene: sceneId,
        playing,
        motionAllowed: isMotionAllowed,
        // Даже в тишине звуковое ядро присылает массив голосов. В плеере без ядра его нет.
        preview: bells === undefined && rhythm === undefined,
        area: area && { x: area.x / width, y: area.y / height, width: area.width / width, height: area.height / height },
        signal: {
            rms: playing && sceneId === 'surf' ? rms : 0,
            strike: note?.strike ?? 0,
            midi: note?.midi ?? 0,
            beat: position.beat,
            bpm: position.bpm,
            drive: groove ? drive : 0,
        },
        steps: groove ? GROOVE_STEPS : undefined,
        cycleBeats: groove ? GROOVE_CYCLE_BEATS : undefined,
    };
}

const MaterialArtwork: React.FC<MaterialProps> = props => (
    <LampMaterialView style={styles.canvas} {...getMaterialProps(props)} />
);

export default MaterialArtwork;
