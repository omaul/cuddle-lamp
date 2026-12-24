import { I18nManager, Platform, Settings } from 'react-native';
import de from './resources/translations/de.json';
import en from './resources/translations/en.json';
import es from './resources/translations/es.json';
import fr from './resources/translations/fr.json';
import it from './resources/translations/it.json';
import ja from './resources/translations/ja.json';
import ko from './resources/translations/ko.json';
import ptBR from './resources/translations/pt-BR.json';
import ru from './resources/translations/ru.json';
import tr from './resources/translations/tr.json';
import zhHans from './resources/translations/zh-Hans.json';

export type TextKey = keyof typeof ru;

const TRANSLATIONS = {
    ru, en, es, 'pt-BR': ptBR, fr, de, it, ja, ko, 'zh-Hans': zhHans, tr,
} satisfies Record<string, Record<TextKey, string>>;

export type Language = keyof typeof TRANSLATIONS;

function findLanguage(locale: string): Language | undefined {
    const [code, ...subtags] = locale.replace(/#/g, '').split(/[-_]+/);
    // Традиционное письмо — отдельный перевод, которого пока нет.
    if (code === 'zh') return subtags.some(tag => /^(hant|tw|hk|mo)$/i.test(tag)) ? undefined : 'zh-Hans';
    if (code === 'pt') return 'pt-BR';
    return Object.hasOwn(TRANSLATIONS, code) ? code as Language : undefined;
}

/** Первый язык из предпочтений пользователя, на который переведено приложение, иначе английский. */
export function pickLanguage(locales: readonly string[]): Language {
    for (const locale of locales) {
        const language = findLanguage(locale);
        if (language) return language;
    }
    return 'en';
}

function getDeviceLocales(): string[] {
    const locales: unknown = Platform.OS === 'ios'
        ? Settings.get('AppleLanguages')
        : [I18nManager.getConstants().localeIdentifier];
    return Array.isArray(locales) ? locales.filter(locale => typeof locale === 'string') : [];
}

// Язык выбирается один раз при запуске: iOS сама перезапускает приложение, когда его меняют.
const texts: Record<TextKey, string> = TRANSLATIONS[pickLanguage(getDeviceLocales())];

export function t(key: TextKey, values: Readonly<Record<string, string | number>> = {}): string {
    return texts[key].replace(/\{(\w+)\}/g, (placeholder, name: string) => String(values[name] ?? placeholder));
}
