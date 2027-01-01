export interface TimerInputProps {
    canPlay: boolean;
    /** С этого времени начинается выбор. */
    initialSeconds: number;
    onSelect: (seconds: number) => void;
}
