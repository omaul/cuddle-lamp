import React from 'react';
import { Text, View } from 'react-native';
import { t } from '../../i18n';
import Chevron from '../../components/Chevron';
import Touchable from '../../components/Touchable';
import { MAX_LABEL_SCALE } from '../../theme';
import styles from './styles';

interface HeaderProps {
    isHome: boolean;
    /** Поверх картинки во весь экран у кнопки меню нет подложки. */
    isMenuTransparent?: boolean;
    /** Идущий таймер рядом с кнопкой меню. */
    timer?: React.ReactNode;
    /** Кнопка полного экрана. Есть только в сцене. */
    fullscreenButton?: React.ReactNode;
    isMenuExpanded: boolean;
    onHomePress: () => void;
    onMenuPress: () => void;
}

const Header: React.FC<HeaderProps> = ({
    isHome, isMenuTransparent = false, timer, fullscreenButton, isMenuExpanded, onHomePress, onMenuPress,
}) => (
    <View pointerEvents="box-none" style={[styles.header, isHome && styles.homeHeader]}>
        {isHome ? (
            <Text accessibilityRole="header" style={styles.brand}>Cuddle Lamp</Text>
        ) : (
            <Touchable
                accessibilityRole="button"
                accessibilityLabel={t('player.home')}
                onPress={onHomePress}
                style={styles.homeButton}
            >
                <Chevron direction="back" />
                <Text maxFontSizeMultiplier={MAX_LABEL_SCALE} style={styles.homeTitle}>{t('player.home')}</Text>
            </Touchable>
        )}
        <View pointerEvents="box-none" style={styles.actions}>
            {timer}
            {fullscreenButton}
            <Touchable
                accessibilityRole="button"
                accessibilityLabel={t('player.menu')}
                accessibilityState={{ expanded: isMenuExpanded }}
                onPress={onMenuPress}
                style={[styles.menuButton, isMenuTransparent && styles.transparentMenuButton]}
            >
                <View style={styles.menuIcon}>
                    <View style={styles.menuLine} />
                    <View style={styles.menuLine} />
                    <View style={styles.menuLine} />
                </View>
            </Touchable>
        </View>
    </View>
);

export default Header;
