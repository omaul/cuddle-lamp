import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { WindowMetricsProps } from './types';

/** На Android отступы под системные панели уже стоят в MainActivity, поэтому безопасные зоны здесь нулевые. */
const WindowMetrics: React.FC<WindowMetricsProps> = ({ onMetrics, children }) => (
    <View
        style={styles.window}
        onLayout={({ nativeEvent: { layout: { width, height } } }) => {
            onMetrics({ width, height, insets: { top: 0, right: 0, bottom: 0, left: 0 } });
        }}
    >
        {children}
    </View>
);

const styles = StyleSheet.create({ window: { flex: 1 } });

export default WindowMetrics;
