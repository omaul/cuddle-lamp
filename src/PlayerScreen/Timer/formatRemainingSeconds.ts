import { t } from '../../i18n';

export function formatRemainingSeconds(seconds: number): string {
    const rounded = Math.ceil(seconds);
    return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`;
}

export function getTimerLabel(remainingSeconds: number | null): string {
    return remainingSeconds === null ? t('timer.off') : formatRemainingSeconds(remainingSeconds);
}
