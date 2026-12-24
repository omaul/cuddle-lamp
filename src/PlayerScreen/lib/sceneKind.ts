/** «Тепловая материя» занимает весь экран: название и кнопка внизу, остальное в меню. */
export function isThermalScene(sceneId: string | null): boolean {
    return sceneId === 'thermal-matter';
}

/** Сцена с чистыми тонами: своя подложка и выбор частоты вместо ручек. */
export function isToneScene(sceneId: string | null): boolean {
    return sceneId === 'solfeggio';
}
