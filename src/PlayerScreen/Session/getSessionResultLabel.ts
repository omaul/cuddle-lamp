import type { SessionResult } from '../../player/Player';

const SESSION_RESULT_LABELS: Record<SessionResult['reason'], { finishing: string; finished: string }> = {
    silence: { finishing: 'Сеанс затихает', finished: 'Сеанс завершён · Тишина' },
    finalScene: { finishing: 'Переход к сцене «Сон»', finished: 'Сеанс завершён · Переход на «Сон»' },
    stopped: { finishing: 'Сеанс заканчивается', finished: 'Сеанс остановлен' },
    timer: { finishing: 'Таймер сработал, звук затихает', finished: 'Сеанс завершён по таймеру' },
    replaced: { finishing: 'Сеанс прерван сменой звука', finished: 'Сеанс прерван сменой звука' },
};

export function getSessionResultLabel({ reason, isFinishing }: SessionResult): string {
    const { finishing, finished } = SESSION_RESULT_LABELS[reason];
    return isFinishing ? finishing : finished;
}
