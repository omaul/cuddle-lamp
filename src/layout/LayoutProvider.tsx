import React, { createContext, useContext, useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { getLayout } from './getLayout';
import type { Layout, WindowSize } from './types';
import { colors } from '../theme';
import WindowMetrics from './WindowMetrics';

const LARGE_FONT_SCALE = 1.35;

const LayoutContext = createContext<Layout | null>(null);

interface WindowPreview {
    /** Размер окна, который изображает отладочная сборка. null — настоящее окно. */
    preview: WindowSize | null;
    onPreview: (size: WindowSize | null) => void;
}

const WindowPreviewContext = createContext<WindowPreview>({ preview: null, onPreview: () => {} });

function describeWindow(size: WindowSize, isLargeText: boolean): Layout {
    const { width, height, insets } = size;
    const kind = getLayout(width - insets.left - insets.right, height - insets.top - insets.bottom);
    return {
        ...size,
        kind,
        isLandscape: kind === 'compactLandscape' || kind === 'regularLandscape',
        isSpacious: kind === 'regular' || kind === 'regularLandscape',
        isLargeText,
    };
}

interface LayoutProviderProps {
    children: React.ReactNode;
}

/** Единственное место, где читается размер окна. Остальные компоненты берут готовый ответ из useLayout. */
export const LayoutProvider: React.FC<LayoutProviderProps> = ({ children }) => {
    const { fontScale } = useWindowDimensions();
    const [metrics, setMetrics] = useState<WindowSize | null>(null);
    const [preview, setPreview] = useState<WindowSize | null>(null);
    const isLargeText = fontScale > LARGE_FONT_SCALE;
    const size = preview ?? metrics;
    const layout = useMemo(() => size && describeWindow(size, isLargeText), [isLargeText, size]);
    const previewValue = useMemo(() => ({ preview, onPreview: setPreview }), [preview]);
    // Окно крупнее экрана уменьшаем целиком: раскладка при этом остаётся такой же, как в настоящем.
    const scale = preview && metrics ? Math.min(1, metrics.width / preview.width, metrics.height / preview.height) : 1;

    return (
        <WindowMetrics onMetrics={setMetrics}>
            <View style={[styles.stage, preview && styles.previewStage]}>
                <View
                    style={preview
                        ? [styles.preview, { width: preview.width, height: preview.height, transform: [{ scale }] }]
                        : styles.window}
                >
                    {layout && (
                        <WindowPreviewContext.Provider value={previewValue}>
                            <LayoutContext.Provider value={layout}>{children}</LayoutContext.Provider>
                        </WindowPreviewContext.Provider>
                    )}
                </View>
            </View>
        </WindowMetrics>
    );
};

const styles = StyleSheet.create({
    stage: { flex: 1 },
    previewStage: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#000000' },
    window: { flex: 1 },
    preview: { flexShrink: 0, overflow: 'hidden', backgroundColor: colors.background },
});

export function useLayout(): Layout {
    const layout = useContext(LayoutContext);
    if (!layout) throw new Error('useLayout работает только внутри LayoutProvider');
    return layout;
}

export function useWindowPreview(): WindowPreview {
    return useContext(WindowPreviewContext);
}
