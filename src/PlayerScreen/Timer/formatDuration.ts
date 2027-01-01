import { t } from '../../i18n';

/** Длительность словами: «45 мин», «2 ч», «1 ч 45 мин». */
export function formatDuration(seconds: number): string {
    const total = Math.ceil(seconds / 60);
    const hours = Math.floor(total / 60);
    const minutes = total % 60;
    if (hours === 0) return t('common.minutes', { minutes });
    return minutes === 0 ? t('common.hours', { hours }) : t('common.hoursMinutes', { hours, minutes });
}
