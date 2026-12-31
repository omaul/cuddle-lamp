import { GROOVE_CYCLE_BEATS, GROOVE_STEPS } from './groovePattern';
import { getMaterialProps } from './MaterialArtwork';

jest.mock('react-native', () => ({ StyleSheet: { create: styles => styles } }));
jest.mock('../../native/specs/LampMaterialViewNativeComponent', () => 'LampMaterialView');

function material(sceneId, props = {}) {
    return getMaterialProps({
        width: 400, height: 800, sceneId, isPlaying: true, isMotionAllowed: true,
        bells: [], drive: 0.45, rms: 0.1, ...props,
    });
}

test('рисунок занимает свободную зону в долях экрана', () => {
    const view = material('surf', { area: { x: 20, y: 80, width: 360, height: 400 } });
    expect(view.area).toEqual({ x: 0.05, y: 0.1, width: 0.9, height: 0.5 });
    expect(view.signal.rms).toBe(0.1);
    expect(view.preview).toBe(false);
    expect(material('surf', { bells: undefined }).preview).toBe(true);
});

test('новая нота определяется по номеру удара, даже если предыдущая громче', () => {
    const bells = [{ strike: 7, midi: 69, level: 0.01 }, { strike: 6, midi: 62, level: 0.06 }];
    expect(material('sparse-notes', { bells }).signal).toMatchObject({ strike: 7, midi: 69 });
    expect(material('sparse-notes', { bells, isPlaying: false }).signal.strike).toBe(0);
});

test('грув получает позицию ядра, напор и шаги самой сцены', () => {
    const rhythm = { beat: 1.65, bpm: 73 };
    const view = material('groove', { rhythm });
    expect(view.signal).toMatchObject({ ...rhythm, drive: 0.45 });
    expect(view.cycleBeats).toBe(GROOVE_CYCLE_BEATS);
    expect(view.steps).toEqual(GROOVE_STEPS);
    expect(view.steps.length).toBeGreaterThan(0);
});

test.each(['surf', 'brook', 'pink-noise', 'sparse-notes', 'groove'])('%s неподвижна при запрете анимации', scene => {
    expect(material(scene, { isMotionAllowed: false })).toMatchObject({ playing: false, motionAllowed: false });
});
