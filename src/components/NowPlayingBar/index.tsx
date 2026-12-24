import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, View } from 'react-native';
import type { SvgProps } from 'react-native-svg';
import { t } from '../../i18n';
import PlayPauseIcon, { type PlaybackPhase } from '../PlayPauseIcon';
import { colors } from '../../theme';
import Touchable from '../Touchable';
import styles, { BAR_EDGE, BAR_WIDTH } from './styles';

export interface NowPlayingDock {
    side: 'left' | 'right';
    /** Сдвиг вверх от нижнего края, отрицательный или ноль */
    offsetY: number;
}

interface NowPlayingBarProps {
    title: string;
    subtitle?: string;
    icon: React.ComponentType<SvgProps>;
    phase: PlaybackPhase;
    canPlay: boolean;
    dock: NowPlayingDock;
    isMotionAllowed: boolean;
    onOpen: () => void;
    onTogglePlaying: () => void;
    onDock: (dock: NowPlayingDock) => void;
}

interface Size {
    width: number;
    height: number;
}

// Кнопки высотой 40 внутри плашки: область нажатия дотягиваем до 44.
const HIT_SLOP = 2;
const DRAG_THRESHOLD = 6;
const FLING_FACTOR = 120;

const getDockPosition = (dock: NowPlayingDock, area: Size, barHeight: number) => {
    const minY = Math.min(0, -(area.height - barHeight - 2 * BAR_EDGE));
    return {
        x: dock.side === 'left' ? -(area.width - BAR_WIDTH - 2 * BAR_EDGE) : 0,
        y: Math.max(minY, Math.min(0, dock.offsetY)),
    };
};

const NowPlayingBar: React.FC<NowPlayingBarProps> = ({
    title,
    subtitle,
    icon: Icon,
    phase,
    canPlay,
    dock,
    isMotionAllowed,
    onOpen,
    onTogglePlaying,
    onDock,
}) => {
    const [area, setArea] = useState<Size>({ width: 0, height: 0 });
    const [barHeight, setBarHeight] = useState(0);
    const [position] = useState(() => new Animated.ValueXY());
    const rest = useRef({ x: 0, y: 0 });

    const drag = useMemo(() => {
        const moveTo = (target: { x: number; y: number }) => {
            if (isMotionAllowed) {
                Animated.spring(position, { toValue: target, friction: 8, useNativeDriver: true }).start();
            } else {
                position.setValue(target);
            }
        };
        return PanResponder.create({
            onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD,
            onPanResponderTerminationRequest: () => false,
            onPanResponderMove: (_, { dx, dy }) => {
                position.setValue({ x: rest.current.x + dx, y: rest.current.y + dy });
            },
            onPanResponderRelease: (_, { dx, dy, vx }) => {
                const left = area.width - BAR_EDGE - BAR_WIDTH + rest.current.x + dx;
                const projectedCenter = left + BAR_WIDTH / 2 + vx * FLING_FACTOR;
                const side = projectedCenter < area.width / 2 ? 'left' : 'right';
                const target = getDockPosition({ side, offsetY: rest.current.y + dy }, area, barHeight);
                rest.current = target;
                moveTo(target);
                onDock({ side, offsetY: target.y });
            },
            onPanResponderTerminate: () => moveTo(rest.current),
        });
    }, [area, barHeight, isMotionAllowed, onDock, position]);

    // До первой отрисовки ставим плашку к сохранённому краю, чтобы она не мелькала у правого.
    useLayoutEffect(() => {
        if (area.width === 0 || barHeight === 0) return;
        const target = getDockPosition(dock, area, barHeight);
        if (target.x === rest.current.x && target.y === rest.current.y) return;
        rest.current = target;
        position.setValue(target);
    }, [area, barHeight, dock, position]);

    return (
        <View
            pointerEvents="box-none"
            style={styles.area}
            onLayout={({ nativeEvent: { layout } }) => setArea({ width: layout.width, height: layout.height })}
        >
            {area.width > 0 && (
                <Animated.View
                    {...drag.panHandlers}
                    style={[styles.bar, barHeight === 0 && styles.hidden, { transform: position.getTranslateTransform() }]}
                    onLayout={({ nativeEvent }) => setBarHeight(nativeEvent.layout.height)}
                >
                    <Touchable
                        accessibilityRole="button"
                        accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
                        accessibilityHint={t('player.open.hint')}
                        onPress={onOpen}
                        hitSlop={HIT_SLOP}
                        style={styles.info}
                    >
                        <Icon accessible={false} color={colors.accent} style={styles.icon} />
                    </Touchable>
                    <Touchable
                        accessibilityRole="button"
                        accessibilityLabel={t(phase === 'playing' ? 'player.pause' : 'player.play')}
                        accessibilityState={{ disabled: !canPlay }}
                        disabled={!canPlay}
                        onPress={onTogglePlaying}
                        hitSlop={HIT_SLOP}
                        style={[styles.play, !canPlay && styles.disabled]}
                    >
                        <PlayPauseIcon phase={phase} size={15} color={colors.ink} isMotionAllowed={isMotionAllowed} />
                    </Touchable>
                </Animated.View>
            )}
        </View>
    );
};

export default NowPlayingBar;
