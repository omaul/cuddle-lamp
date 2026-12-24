import React from 'react';
import { StyleSheet } from 'react-native';
import WindowMetricsView from '../native/specs/WindowMetricsViewNativeComponent';
import type { WindowMetricsProps } from './types';

const WindowMetrics: React.FC<WindowMetricsProps> = ({ onMetrics, children }) => (
    <WindowMetricsView
        style={styles.window}
        onMetrics={({ nativeEvent: { width, height, top, right, bottom, left } }) => {
            onMetrics({ width, height, insets: { top, right, bottom, left } });
        }}
    >
        {children}
    </WindowMetricsView>
);

const styles = StyleSheet.create({ window: { flex: 1 } });

export default WindowMetrics;
