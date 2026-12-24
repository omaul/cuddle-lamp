import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { t } from '../../i18n';
import Chevron from '../../components/Chevron';
import styles from './styles';

interface HeaderProps {
    isHome: boolean;
    /** Поверх картинки тона у кнопки меню нет подложки. */
    isMenuTransparent: boolean;
    isMenuExpanded: boolean;
    onHomePress: () => void;
    onMenuPress: () => void;
}

const Header: React.FC<HeaderProps> = ({ isHome, isMenuTransparent, isMenuExpanded, onHomePress, onMenuPress }) => (
    <View style={[styles.header, isHome && styles.homeHeader]}>
        {isHome ? (
            <Text accessibilityRole="header" style={styles.brand}>Cuddle Lamp</Text>
        ) : (
            <Pressable
                accessibilityRole="button"
                onPress={onHomePress}
                style={({ pressed }) => [styles.homeButton, pressed && styles.pressed]}
            >
                <Chevron direction="back" />
                <Text style={styles.homeTitle}>{t('player.home')}</Text>
            </Pressable>
        )}
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('player.menu')}
            accessibilityState={{ expanded: isMenuExpanded }}
            onPress={onMenuPress}
            style={({ pressed }) => [
                styles.menuButton, isMenuTransparent && styles.transparentMenuButton, pressed && styles.pressed,
            ]}
        >
            <View style={styles.menuIcon}>
                <View style={styles.menuLine} />
                <View style={styles.menuLine} />
                <View style={styles.menuLine} />
            </View>
        </Pressable>
    </View>
);

export default Header;
