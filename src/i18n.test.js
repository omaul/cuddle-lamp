const LANGUAGES = ['ru', 'en', 'es', 'pt-BR', 'fr', 'de', 'it', 'ja', 'ko', 'zh-Hans', 'tr'];

function load(platform, locales) {
    jest.resetModules();
    jest.doMock('react-native', () => ({
        Platform: { OS: platform },
        Settings: { get: key => (key === 'AppleLanguages' ? locales : undefined) },
        I18nManager: { getConstants: () => ({ localeIdentifier: locales?.[0] }) },
    }));
    return {
        ...require('./i18n'),
        ...require('./player/catalog'),
        ...require('./player/sessions'),
    };
}

test('берёт первый поддержанный язык из предпочтений, иначе английский', () => {
    const { pickLanguage } = load('ios', ['ru-RU']);
    expect(pickLanguage(['sv-SE', 'de-AT', 'en-US'])).toBe('de');
    expect(pickLanguage(['pt_PT'])).toBe('pt-BR');
    expect(pickLanguage(['zh_CN_#Hans'])).toBe('zh-Hans');
    expect(pickLanguage(['zh-Hant-TW', 'ja-JP'])).toBe('ja');
    expect(pickLanguage(['sv-SE'])).toBe('en');
    expect(pickLanguage([])).toBe('en');
});

test('узнаёт язык устройства на iOS и Android и переживает его отсутствие', () => {
    expect(load('ios', ['ru-RU', 'en-US']).t('common.close')).toBe('Закрыть');
    expect(load('android', ['ru_RU']).t('common.minutes', { minutes: 15 })).toBe('15 мин');
    expect(load('ios', undefined).t('common.close')).toBe('Close');
    expect(load('android', undefined).t('common.close')).toBe('Close');
});

test.each(LANGUAGES)('%s: в сценах и сценариях для движка все названия переведены', language => {
    const { scenes, createSessionRequest, DEFAULT_EVENING_SESSION, DEFAULT_FOCUS_SESSION, t } = load('ios', [language]);
    const evening = createSessionRequest(DEFAULT_EVENING_SESSION, scenes);
    const focus = createSessionRequest(DEFAULT_FOCUS_SESSION, scenes);
    const sent = [...scenes, ...evening.scenes, ...focus.scenes];
    const names = [
        ...sent.flatMap(scene => {
            const json = JSON.parse(scene.json);
            expect(json.name).toBe(scene.name);
            return [json.name, ...(json.knobs ?? []).flatMap(knob => [knob.name, knob.choices?.unit ?? 'Hz'])];
        }),
        ...[evening, focus].flatMap(({ scenario }) => [scenario.name, ...scenario.stages.map(stage => stage.name)]),
    ];
    expect(names.every(name => typeof name === 'string' && name.length > 0)).toBe(true);
    if (language !== 'ru') {
        expect(names.filter(name => /[а-яё]/i.test(name))).toEqual([]);
    }
    expect(evening.scenario.name).toBe(evening.scenes[0].name);
    expect(t('home.scenes')).toBeTruthy();
});

test('русские названия совпадают с авторскими в JSON, которые видит студия', () => {
    const { scenes } = load('ios', ['ru']);
    const authored = ['focus', 'relax', 'sleep', 'rain', 'night-train', 'solfeggio', 'groove', 'thermal-matter',
        'brook', 'surf', 'pink-noise', 'sparse-notes']
        .map(id => require(`../scenes/${id}.json`));
    expect(scenes.map(scene => JSON.parse(scene.json))).toEqual(authored);
});
