export function getTrainVelocity(speed: number): number {
    const tempo = 50 + 36 * Math.min(1, Math.max(0, speed));
    return 0.41 * tempo / 67.28;
}

export function getScrollingOffset(distance: number, width: number, rate: number, period: number): number {
    'worklet';
    return -(distance * rate % period) * width;
}
