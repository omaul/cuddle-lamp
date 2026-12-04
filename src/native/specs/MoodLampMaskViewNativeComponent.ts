import { codegenNativeComponent, type CodegenTypes, type ViewProps } from 'react-native';

interface NativeProps extends ViewProps {
    widthRatio?: CodegenTypes.WithDefault<CodegenTypes.Float, 1>;
    heightRatio?: CodegenTypes.WithDefault<CodegenTypes.Float, 1>;
    squareness?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
    lobes?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
    spikes?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
    asymmetry?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
    angle?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
}

export default codegenNativeComponent<NativeProps>('MoodLampMaskView', { excludedPlatforms: ['android'] });
