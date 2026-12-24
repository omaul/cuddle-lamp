import React, { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import type { SceneVisualInput } from './index';
import styles from './styles';

interface Point {
    x: number;
    y: number;
}

interface Track extends Point {
    time: number;
}

interface Mark {
    id: number;
    start: Point;
    end: Point;
    size: number;
    glintDelay?: number;
}

const MAX_MARKS = 18;
const STAR_LIFETIME_MILLISECONDS = 8500;

interface StarMarkProps {
    mark: Mark;
    isRetiring: boolean;
    isMotionAllowed: boolean;
    onFinish: (id: number) => void;
}

const StarMark = React.memo<StarMarkProps>(({ mark, isRetiring, isMotionAllowed, onFinish }) => {
    const [progress] = useState(() => new Animated.Value(0));
    const { id, start, end, size, glintDelay } = mark;
    const isGlinting = glintDelay !== undefined && isMotionAllowed;
    useEffect(() => {
        if (isGlinting && !isRetiring) progress.setValue(0);
        const animation = Animated.timing(progress, {
            toValue: 1,
            delay: isGlinting && !isRetiring ? glintDelay : 0,
            duration: isRetiring ? 450 : STAR_LIFETIME_MILLISECONDS,
            easing: Easing.linear,
            useNativeDriver: true,
            isInteraction: false,
        });
        animation.start(({ finished }) => {
            if (finished) onFinish(id);
        });
        return () => animation.stop();
    }, [glintDelay, id, isGlinting, isRetiring, onFinish, progress]);

    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy);
    const width = Math.max(size, length);
    const markLeft = (width + length - size) / 2;
    const opacity = progress.interpolate({
        inputRange: [0, 0.09, 0.65, 1],
        outputRange: [isGlinting ? 0.55 : 0.85, 1, 0.88, 0],
    });
    const scale = progress.interpolate({
        inputRange: [0, isGlinting ? 0.035 : 0.42, 1],
        outputRange: [0.88, isGlinting ? 1.9 : 1.12, 0.95],
    });
    const transform = [{ rotate: `${Math.atan2(dy, dx)}rad` }];
    const placement = {
        left: (start.x + end.x - width) / 2,
        top: (start.y + end.y - size) / 2,
        width,
        height: size,
        transform,
    };
    return (
        <View pointerEvents="none" style={[styles.artwork, placement]}>
            {length > 0 && (
                <Animated.View
                    style={[styles.starLink, { width: length, left: (width - length) / 2, top: size / 2, opacity }]}
                />
            )}
            <Animated.View
                style={[
                    styles.artwork,
                    {
                        width: size,
                        height: size,
                        left: markLeft,
                        opacity,
                        transform: [{ scale: isMotionAllowed ? scale : 1 }],
                    },
                ]}
            >
                <View style={styles.starHalo} />
                <View style={styles.starRay} />
                <View style={[styles.starRay, styles.starCrossRay]} />
            </Animated.View>
        </View>
    );
});

interface GestureFieldProps {
    inputRef: React.Ref<SceneVisualInput>;
    sceneId: string | null;
    width: number;
    height: number;
    isMotionAllowed: boolean;
}

const GestureField: React.FC<GestureFieldProps> = ({ inputRef, sceneId, width, height, isMotionAllowed }) => {
    const [marks, setMarks] = useState<Mark[]>([]);
    const nextId = useRef(0);
    const tracks = useRef(new Map<number, Track>());
    const constellation = useRef<{ first: Track; firstId: number; last: Track } | null>(null);

    const isSleep = sceneId === 'sleep';

    const addMark = useCallback((start: Point, end: Point, size: number) => {
        const mark = { id: ++nextId.current, start, end, size };
        setMarks((prev) => [...prev.slice(1 - MAX_MARKS), mark]);
        return mark.id;
    }, []);
    const removeMark = useCallback((id: number) => {
        setMarks((prev) => prev.filter((mark) => mark.id !== id));
    }, []);
    useLayoutEffect(() => {
        tracks.current.clear();
        constellation.current = null;
    }, [sceneId, isMotionAllowed, width, height]);

    useImperativeHandle(
        inputRef,
        () => ({
            handleTouches: ({ nativeEvent }, area) => {
                if (!isSleep) return;
                const now = Date.now();
                for (const { identifier, locationX, locationY } of nativeEvent.changedTouches) {
                    if (locationX < 0 || locationX > area.width || locationY < 0 || locationY > area.height) {
                        tracks.current.delete(identifier);
                        continue;
                    }
                    // Касание приходит в координатах свободной зоны, а звёзды рисуются на всём холсте.
                    const x = area.x + locationX;
                    const y = area.y + locationY;
                    const point = { x, y };
                    const prev = tracks.current.get(identifier);
                    const distance = prev ? Math.hypot(x - prev.x, y - prev.y) : 0;
                    if (prev && (distance < 46 || now - prev.time < 50)) continue;
                    const track: Track = { ...point, time: now };
                    tracks.current.set(identifier, track);

                    const chain = constellation.current;
                    const isOpen =
                        chain !== null &&
                        now - chain.last.time < 4200 &&
                        now - chain.first.time < 7400 &&
                        nextId.current - chain.firstId < MAX_MARKS - 1;
                    const isClosed =
                        isOpen &&
                        nextId.current - chain.firstId >= 2 &&
                        Math.hypot(x - chain.first.x, y - chain.first.y) < 24 &&
                        Math.hypot(x - chain.last.x, y - chain.last.y) > 30;
                    const starSize = 15 + 6 * (1 + Math.sin(nextId.current * 2.4));
                    const id = addMark(isOpen ? chain.last : point, isClosed ? chain.first : point, starSize);
                    if (isClosed) {
                        constellation.current = null;
                        setMarks((items) =>
                            items.map((item) =>
                                item.id >= chain.firstId && item.id <= id
                                    ? { ...item, glintDelay: (item.id - chain.firstId) * 75 }
                                    : item,
                            ),
                        );
                    } else if (isOpen) {
                        chain.last = track;
                    } else {
                        constellation.current = { first: track, firstId: id, last: track };
                    }
                }
            },
            handleTouchEnd: ({ nativeEvent }) => {
                for (const { identifier } of nativeEvent.changedTouches) tracks.current.delete(identifier);
            },
        }),
        [addMark, isSleep],
    );

    return marks.map((mark) => (
        <StarMark
            key={mark.id}
            mark={mark}
            isRetiring={!isSleep}
            isMotionAllowed={isMotionAllowed}
            onFinish={removeMark}
        />
    ));
};

export default GestureField;
