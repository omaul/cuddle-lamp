export function formatRemainingSeconds(seconds: number): string {
    const rounded = Math.ceil(seconds);
    return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`;
}
