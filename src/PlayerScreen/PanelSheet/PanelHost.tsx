import React from 'react';
import { View } from 'react-native';
import styles from './styles';

export interface PanelHostProps {
    onRequestClose: () => void;
    children: React.ReactNode;
}

/**
 * Панель лежит в том же окне, что и экран: системное модальное окно на iPhone поворачивает приложение
 * обратно в вертикальное положение.
 */
const PanelHost: React.FC<PanelHostProps> = ({ children }) => (
    <View accessibilityViewIsModal style={styles.host}>{children}</View>
);

export default PanelHost;
