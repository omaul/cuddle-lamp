type Color = readonly [number, number, number];

export function mixColor(first: Color, second: Color, amount: number): Color {
    return [
        first[0] + (second[0] - first[0]) * amount,
        first[1] + (second[1] - first[1]) * amount,
        first[2] + (second[2] - first[2]) * amount,
    ];
}

export function formatColor(color: Color): string {
    return `#${color.map(channel => Math.round(channel).toString(16).padStart(2, '0')).join('')}`;
}

export function getWindowLighting(localMinute: number) {
    const sunHeight = Math.cos((localMinute / 60 - 12) * Math.PI / 12);
    const day = Math.min(1, Math.max(0, (sunHeight + 0.16) / 0.96));
    const lamps = 1 - Math.min(1, Math.max(0, (sunHeight + 0.12) / 0.47));
    const dusk = Math.max(0, 1 - Math.abs(sunHeight - 0.025) / 0.29);

    const sky = formatColor(mixColor(mixColor([21, 32, 48], [88, 131, 153], day), [107, 78, 107], dusk * 0.55));
    const horizon = formatColor(mixColor(mixColor([50, 67, 85], [171, 190, 190], day), [184, 119, 99], dusk * 0.83));
    const distance = formatColor(mixColor([33, 46, 59], [83, 107, 107], day));
    const foreground = formatColor(mixColor([19, 27, 37], [43, 60, 58], day));
    const poles = formatColor(mixColor([13, 20, 30], [43, 52, 53], day));
    return { sky, horizon, distance, foreground, poles, lamps, stars: 0.53 * lamps * (1 - dusk) };
}
