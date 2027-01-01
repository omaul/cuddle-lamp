import { formatDuration } from './formatDuration';
import { formatRemainingSeconds } from './formatRemainingSeconds';

// Язык читается при загрузке модулей с текстами.
jest.mock('react-native', () => ({
    I18nManager: { getConstants: () => ({ localeIdentifier: 'ru_RU' }) },
    Platform: { OS: 'android' },
}));

test('остаток от часа показывается с часами', () => {
    expect([5, 545, 3599.2, 3605, 6300, 86400].map(formatRemainingSeconds))
        .toEqual(['0:05', '9:05', '1:00:00', '1:00:05', '1:45:00', '24:00:00']);
});

test('в длительности нет пустых часов и минут', () => {
    expect([5, 2700, 3600, 6300, 86400].map(formatDuration)).toEqual(['1 мин', '45 мин', '1 ч', '1 ч 45 мин', '24 ч']);
});
