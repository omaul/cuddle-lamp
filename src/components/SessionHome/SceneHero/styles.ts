import { StyleSheet } from 'react-native';
import { colors, fontSizes, radii, spacing } from '../../../theme';

const PLAY_SIZE = 56;
/** Высота нижней части карточки с кнопкой пуска. */
export const PLAY_AREA_HEIGHT = PLAY_SIZE + spacing.lg;

const styles = StyleSheet.create({
    // В низком окне карточка уступает место шапке.
    hero: { flexShrink: 1 },
    card: { flex: 1, justifyContent: 'flex-end', borderRadius: radii.xl, overflow: 'hidden' },
    artwork: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
    caption: {
        minHeight: PLAY_SIZE + 2 * spacing.lg,
        justifyContent: 'center',
        gap: 3,
        paddingVertical: spacing.lg,
        paddingLeft: spacing.lg + spacing.xs,
        paddingRight: PLAY_SIZE + 2 * spacing.lg,
        backgroundImage: 'linear-gradient(180deg, #12101300 0%, #121013bd 100%)',
    },
    title: { color: colors.text, fontSize: fontSizes.title, fontWeight: '600', letterSpacing: -0.5 },
    subtitle: { color: colors.secondary, fontSize: fontSizes.small, fontVariant: ['tabular-nums'] },
    play: {
        position: 'absolute',
        right: spacing.lg,
        bottom: spacing.lg,
        width: PLAY_SIZE,
        height: PLAY_SIZE,
        borderRadius: PLAY_SIZE / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.accent,
    },
    disabled: { opacity: 0.58 },
});

export default styles;
