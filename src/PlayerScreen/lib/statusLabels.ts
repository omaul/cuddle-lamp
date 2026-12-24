import { t } from '../../i18n';
import type { PlayerStatus } from '../../player/Player';

export const STATUS_LABELS: Record<PlayerStatus, string> = {
    loading: t('player.status.loading'),
    paused: t('player.status.paused'),
    playing: t('player.status.playing'),
    fading: t('player.status.fading'),
    error: t('player.status.error'),
};
