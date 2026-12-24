import React from 'react';
import { View } from 'react-native';
import styles from './styles';

interface CardProps {
    isPadded?: boolean;
    children: React.ReactNode;
}

/** Скруглённая подложка, на которой лежит группа элементов. */
const Card: React.FC<CardProps> = ({ isPadded = false, children }) => (
    <View style={[styles.card, isPadded && styles.padded]}>{children}</View>
);

export default Card;
