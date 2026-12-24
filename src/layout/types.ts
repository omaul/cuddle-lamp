import type { ReactNode } from 'react';
import type { LayoutKind } from './getLayout';

export interface Insets {
    top: number;
    right: number;
    bottom: number;
    left: number;
}

export interface Area {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface WindowSize {
    width: number;
    height: number;
    insets: Insets;
}

export interface WindowMetricsProps {
    onMetrics: (metrics: WindowSize) => void;
    children: ReactNode;
}

export interface Layout extends WindowSize {
    kind: LayoutKind;
    /** Блоки идут слева направо, навигация сбоку. Иначе сверху вниз, навигация внизу. */
    isLandscape: boolean;
    /** Места хватает на панели окном и мини-плеер строкой. */
    isSpacious: boolean;
    /** Подписи переносятся, колонка управления шире. Саму раскладку крупный текст не меняет. */
    isLargeText: boolean;
}
