import React from 'react';
import { View } from 'react-native';
import styles from './styles';

interface ChevronProps {
    direction: 'back' | 'forward' | 'down';
}

const Chevron: React.FC<ChevronProps> = ({ direction }) => (
    <View style={[styles.chevron, direction !== 'back' && styles[direction]]} />
);

export default Chevron;
