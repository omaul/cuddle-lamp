import React from 'react';
import { View } from 'react-native';
import styles from './styles';

interface ChevronProps {
    direction: 'back' | 'forward';
}

const Chevron: React.FC<ChevronProps> = ({ direction }) => (
    <View style={[styles.chevron, direction === 'forward' && styles.forward]} />
);

export default Chevron;
