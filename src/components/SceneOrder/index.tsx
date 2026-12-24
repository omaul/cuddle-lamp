import React, { useEffect, useRef, useState } from 'react';
import {
    AccessibilityInfo, Animated, Text, View,
    type GestureResponderEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView,
} from 'react-native';
import { t } from '../../i18n';
import type { Scene } from '../../player/catalog';
import ScrollArea from '../ScrollArea';
import Touchable from '../Touchable';
import OrderRow from './OrderRow';
import styles from './styles';

interface SceneOrderProps {
    scenes: readonly Scene[];
    isDefault: boolean;
    onReorder: (ids: readonly string[]) => void;
}

interface SceneRow {
    scene: Scene;
    top: number;
    height: number;
}

interface DragLayout {
    liftedRow: SceneRow;
    fromIndex: number;
    toIndex: number;
    slotTop: number;
}

interface SceneDrag {
    rows: SceneRow[];
    fromIndex: number;
    toIndex: number;
    startY: number;
    fingerY: number;
    viewportTop: number;
    startScroll: number;
}

const SCROLL_INTERVAL = 16;
const MOVE_UP = { name: 'moveUp', label: t('sceneOrder.moveUp') };
const MOVE_DOWN = { name: 'moveDown', label: t('sceneOrder.moveDown') };

const SceneOrder: React.FC<SceneOrderProps> = ({ scenes, isDefault, onReorder }) => {
    const [dragLayout, setDragLayout] = useState<DragLayout | null>(null);
    const [dragTranslation] = useState(() => new Animated.Value(0));
    const scrollView = useRef<React.ComponentRef<typeof ScrollView>>(null);
    const viewportHeight = useRef(0);
    const contentHeight = useRef(0);
    const scrollOffset = useRef(0);
    const heightsById = useRef(new Map<string, number>());
    const drag = useRef<SceneDrag>(null);
    const scrollTimer = useRef<ReturnType<typeof setInterval>>(null);

    useEffect(() => {
        return () => {
            if (scrollTimer.current !== null) clearInterval(scrollTimer.current);
        };
    }, []);

    const liftedRow = dragLayout?.liftedRow;
    const isResetDisabled = isDefault || dragLayout !== null;

    const handleReorder = (fromIndex: number, toIndex: number) => {
        const ids = scenes.map(scene => scene.id);
        const [id] = ids.splice(fromIndex, 1);
        ids.splice(toIndex, 0, id);
        onReorder(ids);
    };

    const handleStep = (index: number, direction: 1 | -1) => {
        const target = index + direction;
        if (target < 0 || target >= scenes.length) return;
        handleReorder(index, target);
        const position = t('common.position', { position: target + 1, count: scenes.length });
        AccessibilityInfo.announceForAccessibility(`${scenes[index].name}, ${position}`);
    };

    const getPreviewIndex = (index: number) => {
        if (!dragLayout) return index;
        const { fromIndex, toIndex } = dragLayout;
        if (index === fromIndex) return toIndex;
        if (fromIndex < index && index <= toIndex) return index - 1;
        if (toIndex <= index && index < fromIndex) return index + 1;
        return index;
    };

    const getMaxScrollOffset = () => {
        return Math.max(0, contentHeight.current - viewportHeight.current);
    };

    const flashScrollIndicator = () => {
        if (viewportHeight.current > 0 && getMaxScrollOffset() > 0) {
            scrollView.current?.flashScrollIndicators();
        }
    };

    const updatePreview = (current: SceneDrag) => {
        const { rows, fromIndex, fingerY, startY, startScroll } = current;
        const row = rows[fromIndex];
        const lastRow = rows[rows.length - 1];
        const listHeight = lastRow.top + lastRow.height;
        const delta = fingerY - startY + scrollOffset.current - startScroll;
        const top = Math.max(0, Math.min(row.top + delta, listHeight - row.height));
        dragTranslation.setValue(top - row.top);

        // Строка освобождает место, когда перетаскиваемый край проходит её середину.
        let toIndex = fromIndex;
        rows.forEach((candidate, index) => {
            const middle = candidate.top + candidate.height / 2;
            if (index < fromIndex && top < middle) toIndex = Math.min(toIndex, index);
            if (index > fromIndex && top + row.height > middle) toIndex = index;
        });
        if (toIndex !== current.toIndex) {
            current.toIndex = toIndex;
            const target = rows[toIndex];
            setDragLayout({
                liftedRow: row,
                fromIndex,
                toIndex,
                slotTop: toIndex > fromIndex ? target.top + target.height - row.height : target.top,
            });
        }
    };

    const handleScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
        scrollOffset.current = nativeEvent.contentOffset.y;
        if (drag.current) updatePreview(drag.current);
    };

    const handleAutoScroll = (current: SceneDrag) => {
        const height = viewportHeight.current;
        if (height <= 0) return;
        const edge = Math.min(48, height / 4);
        const fingerInViewport = current.fingerY - current.viewportTop;
        const above = Math.max(0, edge - fingerInViewport);
        const below = Math.max(0, fingerInViewport - height + edge);
        const step = Math.max(-1, Math.min(1, (below - above) / edge)) * 7;
        const offset = Math.max(0, Math.min(scrollOffset.current + step, getMaxScrollOffset()));
        if (offset === scrollOffset.current) return;
        scrollView.current?.scrollTo({ y: offset, animated: false });
    };

    const handleLift = (index: number, { nativeEvent }: GestureResponderEvent) => {
        let top = 0;
        const rows = scenes.map(scene => {
            const height = heightsById.current.get(scene.id) ?? 0;
            const row = { scene, top, height };
            top += height;
            return row;
        });
        const row = rows[index];
        const { pageY, locationY } = nativeEvent;
        const startScroll = scrollOffset.current;
        drag.current = {
            rows,
            fromIndex: index,
            toIndex: index,
            startY: pageY,
            fingerY: pageY,
            viewportTop: pageY - locationY - row.top + startScroll,
            startScroll,
        };
        dragTranslation.setValue(0);
        setDragLayout({ liftedRow: row, fromIndex: index, toIndex: index, slotTop: row.top });
    };

    const handleDrag = ({ nativeEvent }: GestureResponderEvent) => {
        const current = drag.current;
        if (!current || nativeEvent.touches.length !== 1) return;
        current.fingerY = nativeEvent.pageY;
        updatePreview(current);
        if (scrollTimer.current === null && viewportHeight.current > 0 && getMaxScrollOffset() > 0
            && Math.abs(current.fingerY - current.startY) >= 4) {
            scrollTimer.current = setInterval(() => handleAutoScroll(current), SCROLL_INTERVAL);
        }
    };

    const handleDrop = (shouldSave: boolean) => {
        const current = drag.current;
        if (!current) return;
        drag.current = null;
        if (scrollTimer.current !== null) {
            clearInterval(scrollTimer.current);
            scrollTimer.current = null;
        }
        const { fromIndex, toIndex } = current;
        if (shouldSave && fromIndex !== toIndex) handleReorder(fromIndex, toIndex);
        setDragLayout(null);
    };

    const renderGrip = (isActive: boolean) => {
        const lineStyle = [styles.gripLine, isActive && styles.activeGripLine];
        return (
            <View style={styles.grip} pointerEvents="none">
                <View style={lineStyle} />
                <View style={lineStyle} />
                <View style={lineStyle} />
            </View>
        );
    };

    return (
        <View style={styles.content}>
            <Text style={styles.hint}>{t('sceneOrder.hint')}</Text>
            <ScrollArea
                ref={scrollView}
                bounces={false}
                automaticallyAdjustContentInsets={false}
                removeClippedSubviews={false}
                scrollEnabled={dragLayout === null}
                scrollEventThrottle={16}
                indicatorStyle="white"
                onLayout={({ nativeEvent }) => {
                    viewportHeight.current = nativeEvent.layout.height;
                    flashScrollIndicator();
                }}
                onContentSizeChange={(_, height) => {
                    contentHeight.current = height;
                    flashScrollIndicator();
                }}
                onScroll={handleScroll}
            >
                <View style={styles.list}>
                    {scenes.map((scene, index) => {
                        const isLifted = dragLayout?.liftedRow.scene.id === scene.id;
                        const previewIndex = getPreviewIndex(index);
                        let translation = 0;
                        if (dragLayout) {
                            const { liftedRow: row, slotTop } = dragLayout;
                            translation = isLifted ? slotTop - row.top : (previewIndex - index) * row.height;
                        }
                        return (
                            <OrderRow
                                key={scene.id}
                                index={index}
                                accessibilityLabel={scene.name}
                                accessibilityValue={{ text: t('common.position', { position: index + 1, count: scenes.length }) }}
                                accessibilityActions={[
                                    ...(index > 0 ? [MOVE_UP] : []),
                                    ...(index < scenes.length - 1 ? [MOVE_DOWN] : []),
                                ]}
                                onAccessibilityAction={({ nativeEvent: { actionName } }) => {
                                    if (dragLayout !== null) return;
                                    if (actionName !== MOVE_UP.name && actionName !== MOVE_DOWN.name) return;
                                    handleStep(index, actionName === MOVE_UP.name ? -1 : 1);
                                }}
                                onMove={direction => {
                                    if (dragLayout === null) handleStep(index, direction);
                                }}
                                onLayout={({ nativeEvent }) => {
                                    heightsById.current.set(scene.id, nativeEvent.layout.height);
                                }}
                                style={[
                                    styles.row,
                                    previewIndex === 0 && styles.first,
                                    previewIndex === scenes.length - 1 && styles.last,
                                    isLifted && styles.placeholder,
                                    { transform: [{ translateY: translation }] },
                                ]}
                            >
                                <View style={[styles.separator, (previewIndex === 0 || isLifted) && styles.hidden]} pointerEvents="none" />
                                <Text style={[styles.name, isLifted && styles.placeholderName]}>{scene.name}</Text>
                                <View
                                    collapsable={false}
                                    style={styles.handle}
                                    onStartShouldSetResponder={() => dragLayout === null && scenes.length > 1
                                        && scenes.every(item => (heightsById.current.get(item.id) ?? 0) > 0)}
                                    onResponderGrant={event => handleLift(index, event)}
                                    onResponderMove={handleDrag}
                                    onResponderRelease={() => handleDrop(true)}
                                    onResponderTerminationRequest={() => false}
                                    onResponderTerminate={() => handleDrop(false)}
                                >
                                    {renderGrip(false)}
                                </View>
                            </OrderRow>
                        );
                    })}
                    {/* Соседние строки и ручки сохраняют порядок в дереве до конца жеста. */}
                    {liftedRow && (
                        <Animated.View
                            pointerEvents="none"
                            accessibilityElementsHidden
                            importantForAccessibility="no-hide-descendants"
                            style={[
                                styles.row,
                                styles.preview,
                                {
                                    top: liftedRow.top,
                                    height: liftedRow.height,
                                    transform: [{ translateY: dragTranslation }],
                                },
                            ]}
                        >
                            <Text style={styles.name}>{liftedRow.scene.name}</Text>
                            <View style={styles.handle}>{renderGrip(true)}</View>
                        </Animated.View>
                    )}
                </View>
            </ScrollArea>
            <Touchable
                accessibilityRole="button"
                accessibilityState={{ disabled: isResetDisabled }}
                disabled={isResetDisabled}
                onPress={() => onReorder([])}
                style={[styles.reset, isResetDisabled && styles.disabled]}
            >
                <Text style={styles.resetLabel}>{t('sceneOrder.reset')}</Text>
            </Touchable>
        </View>
    );
};

export default SceneOrder;
