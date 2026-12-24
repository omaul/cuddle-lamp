import { codegenNativeComponent, type CodegenTypes, type ViewProps } from 'react-native';

interface NativeProps extends ViewProps {
    scene: string;
    playing: boolean;
    motionAllowed: boolean;
    rms: CodegenTypes.Float;
    space: CodegenTypes.Float;
    localMinute: CodegenTypes.Int32;
    frequencyHz: CodegenTypes.Float;
    /** Место, не занятое управлением. Нулевой размер значит, что занят весь холст: так рисуются миниатюры. */
    area?: Readonly<{
        x: CodegenTypes.Float;
        y: CodegenTypes.Float;
        width: CodegenTypes.Float;
        height: CodegenTypes.Float;
    }>;
    bells: ReadonlyArray<Readonly<{ midi: CodegenTypes.Int32; level: CodegenTypes.Float }>>;
}

export default codegenNativeComponent<NativeProps>('LampSceneView', { excludedPlatforms: ['android'] });
