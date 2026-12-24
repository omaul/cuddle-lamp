import React, { useContext, useImperativeHandle, useMemo, useRef } from 'react';
import { ScrollView, type HostInstance, type ScrollViewProps } from 'react-native';
import { RevealContext, type Reveal } from '../../input/focusContext';

type ScrollViewHandle = React.ComponentRef<typeof ScrollView>;

interface ScrollAreaProps extends ScrollViewProps {
    ref?: React.Ref<ScrollViewHandle>;
    /** Сколько места остаётся между показанным элементом и краем списка. */
    revealMargin?: number;
}

function getOffset(start: number, size: number, viewport: number, content: number, offset: number, margin: number): number {
    if (start < offset + margin) return Math.max(0, start - margin);
    if (start + size > offset + viewport - margin) {
        return Math.max(0, Math.min(start + size + margin, content) - viewport);
    }
    return offset;
}

/** Прокрутка, которая сама показывает элемент в фокусе и выбранный элемент. */
const ScrollArea: React.FC<ScrollAreaProps> = ({
    ref, horizontal = false, revealMargin = 16, onLayout, onContentSizeChange, onScroll, children, ...props
}) => {
    const parent = useContext(RevealContext);
    const scrollView = useRef<ScrollViewHandle>(null);
    const content = useRef<HostInstance>(null);
    const viewport = useRef({ width: 0, height: 0 });
    // Пока размер содержимого не пришёл, прокрутку он не ограничивает.
    const contentSize = useRef({ width: Infinity, height: Infinity });
    const offset = useRef({ x: 0, y: 0 });

    useImperativeHandle(ref, () => scrollView.current as ScrollViewHandle);

    const pinned = useRef<HostInstance>(null);

    const reveal = useMemo<Reveal>(() => {
        const scrollTo = (node: HostInstance) => {
            // До первой вёрстки высота списка неизвестна: выбранный элемент покажет onLayout.
            if (!content.current || viewport.current.height === 0) return;
            node.measureLayout(content.current, (x, y, width, height) => {
                const target = horizontal
                    ? getOffset(x, width, viewport.current.width, contentSize.current.width, offset.current.x, revealMargin)
                    : getOffset(y, height, viewport.current.height, contentSize.current.height, offset.current.y, revealMargin);
                if (target !== (horizontal ? offset.current.x : offset.current.y)) {
                    scrollView.current?.scrollTo({ [horizontal ? 'x' : 'y']: target, animated: true });
                }
            });
        };
        // Сам список тоже может лежать в прокрутке, и его строка сейчас за её краем.
        const show = (node: HostInstance) => {
            scrollTo(node);
            parent?.show(node);
        };
        const pin = (node: HostInstance | null) => {
            pinned.current = node;
            if (node) scrollTo(node);
        };
        return { show, pin };
    }, [horizontal, parent, revealMargin]);

    return (
        <ScrollView
            scrollEventThrottle={32}
            {...props}
            horizontal={horizontal}
            ref={scrollView}
            innerViewRef={content}
            onLayout={event => {
                viewport.current = event.nativeEvent.layout;
                if (pinned.current) reveal.pin(pinned.current);
                onLayout?.(event);
            }}
            onContentSizeChange={(width, height) => {
                contentSize.current = { width, height };
                onContentSizeChange?.(width, height);
            }}
            onScroll={event => {
                offset.current = event.nativeEvent.contentOffset;
                onScroll?.(event);
            }}
        >
            <RevealContext.Provider value={reveal}>{children}</RevealContext.Provider>
        </ScrollView>
    );
};

export default ScrollArea;
