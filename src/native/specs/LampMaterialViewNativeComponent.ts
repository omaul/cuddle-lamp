import { codegenNativeComponent, type CodegenTypes, type ViewProps } from 'react-native';

interface NativeProps extends ViewProps {
    scene: string;
    playing: boolean;
    motionAllowed: boolean;
    preview: boolean;
    /** Свободная зона в долях холста, одинаковая в точках iOS и пикселях Android. */
    area?: Readonly<{
        x: CodegenTypes.Float;
        y: CodegenTypes.Float;
        width: CodegenTypes.Float;
        height: CodegenTypes.Float;
    }>;
    signal: Readonly<{
        rms: CodegenTypes.Float;
        strike: CodegenTypes.Int32;
        midi: CodegenTypes.Int32;
        beat: CodegenTypes.Float;
        bpm: CodegenTypes.Float;
        drive: CodegenTypes.Float;
    }>;
    cycleBeats?: CodegenTypes.Float;
    steps?: ReadonlyArray<Readonly<{
        at: CodegenTypes.Float;
        body: CodegenTypes.Float;
        click: CodegenTypes.Float;
        accent: CodegenTypes.Float;
    }>>;
}

export default codegenNativeComponent<NativeProps>('LampMaterialView');
