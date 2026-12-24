import { getPlaybackPhase } from '../../components/PlayPauseIcon';
import type { PlayerSnapshot } from '../../player/Player';

/** Что можно делать со звуком и что сейчас показывать вместо сеанса. */
export function getPlaybackState({ status, sceneId, session, sessionResult: lastResult }: PlayerSnapshot) {
    const phase = getPlaybackPhase(status);
    const sessionResult = session ? undefined : lastResult;

    return {
        phase,
        // Во время затухания кнопка уже означает «продолжить»: ядро плавно вернёт звук с текущей громкости.
        isPlaybackOn: phase === 'playing',
        isPlaying: status === 'playing' || status === 'fading',
        canPlay: status !== 'loading' && status !== 'error' && sceneId !== null,
        sessionResult,
        isStoppedSession: sessionResult !== undefined && sessionResult.reason !== 'finalScene'
            && sessionResult.reason !== 'replaced',
    };
}
