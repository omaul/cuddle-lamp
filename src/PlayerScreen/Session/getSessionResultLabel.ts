import { t } from '../../i18n';
import type { SessionResult } from '../../player/Player';

const SESSION_RESULT_LABELS: Record<SessionResult['reason'], { finishing: string; finished: string }> = {
    silence: {
        finishing: t('session.result.silence.finishing'),
        finished: t('session.result.silence.finished'),
    },
    finalScene: {
        finishing: t('session.result.finalScene.finishing', { name: t('scene.sleep.name') }),
        finished: t('session.result.finalScene.finished', { name: t('scene.sleep.name') }),
    },
    stopped: {
        finishing: t('session.result.stopped.finishing'),
        finished: t('session.result.stopped.finished'),
    },
    timer: {
        finishing: t('session.result.timer.finishing'),
        finished: t('session.result.timer.finished'),
    },
    replaced: { finishing: t('session.result.replaced'), finished: t('session.result.replaced') },
};

export function getSessionResultLabel({ reason, isFinishing }: SessionResult): string {
    const { finishing, finished } = SESSION_RESULT_LABELS[reason];
    return isFinishing ? finishing : finished;
}
