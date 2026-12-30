import { useEffect } from 'react';
import { t } from '../../i18n';
import NativeKeyboard from '../../native/specs/NativeKeyboard';
import type { Scene } from '../../player/catalog';
import { ARE_SCENARIOS_VISIBLE } from '../../player/sessions';

const NUMBERED_SCENE_COUNT = 9;

/** Дублирует команды приложения в строке меню на Mac и iPad. */
export function useAppMenu(scenes: readonly Scene[], isPlaybackOn: boolean) {
    const menu = JSON.stringify({
        settings: { id: 'settings', title: t('settings.title'), key: ',' },
        groups: [
            {
                title: t('menu.playback'),
                items: [
                    { id: 'play', title: t(isPlaybackOn ? 'player.pause' : 'player.play') },
                    { id: 'timer', title: t('timer.title') },
                    ...(ARE_SCENARIOS_VISIBLE ? [{ id: 'scenarios', title: t('scenarios.title') }] : []),
                    { id: 'home', title: t('player.home') },
                ],
            },
            {
                title: t('home.scenes'),
                items: scenes.map((scene, index) => ({
                    id: `scene:${scene.id}`,
                    title: scene.name,
                    key: index < NUMBERED_SCENE_COUNT ? String(index + 1) : undefined,
                })),
            },
        ],
    });

    useEffect(() => {
        NativeKeyboard?.setMenu(menu);
    }, [menu]);
}
