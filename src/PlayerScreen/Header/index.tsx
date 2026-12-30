import React from 'react';
import { Text, View } from 'react-native';
import { t } from '../../i18n';
import Chevron from '../../components/Chevron';
import Touchable from '../../components/Touchable';
import styles from './styles';

interface HeaderProps {
    isHome: boolean;
    /** Кнопки без подложки и подписи, прямо поверх картинки. */
    isFloating?: boolean;
    /** Поверх картинки во весь экран у кнопки меню нет подложки. */
    isMenuTransparent?: boolean;
    /** Меню или сразу настройки, если выбирать больше не из чего. */
    menuTitle: string;
    isMenuExpanded: boolean;
    onHomePress: () => void;
    onMenuPress: () => void;
}

const Header: React.FC<HeaderProps> = ({
    isHome, isFloating = false, isMenuTransparent = false, menuTitle, isMenuExpanded, onHomePress, onMenuPress,
}) => (
    <View pointerEvents="box-none" style={[styles.header, isHome && styles.homeHeader]}>
        {isHome ? (
            <Text accessibilityRole="header" style={styles.brand}>Cuddle Lamp</Text>
        ) : (
            <Touchable
                accessibilityRole="button"
                accessibilityLabel={t('player.home')}
                onPress={onHomePress}
                style={[styles.homeButton, isFloating && styles.floatingHomeButton]}
            >
                <Chevron direction="back" />
                {!isFloating && <Text style={styles.homeTitle}>{t('player.home')}</Text>}
            </Touchable>
        )}
        <Touchable
            accessibilityRole="button"
            accessibilityLabel={menuTitle}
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
);

export default Header;
