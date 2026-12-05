import { codegenNativeComponent, type CodegenTypes, type ViewProps } from 'react-native';

interface NativeProps extends ViewProps {
    pigmentRGB?: CodegenTypes.WithDefault<CodegenTypes.Int32, 0>;
    glowRGB?: CodegenTypes.WithDefault<CodegenTypes.Int32, 0>;
    yaw?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
    pitch?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
    roll?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
    elevation?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
    flowTime?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
    cloudSpread?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
    energy?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
    stir?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
    onUnavailable?: CodegenTypes.DirectEventHandler<Readonly<{}>>;
}

export default codegenNativeComponent<NativeProps>('MoodGlassView', { excludedPlatforms: ['android'] });
