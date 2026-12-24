import { codegenNativeComponent, type CodegenTypes, type ViewProps } from 'react-native';

interface NativeProps extends ViewProps {
    onMetrics?: CodegenTypes.DirectEventHandler<Readonly<{
        width: CodegenTypes.Float;
        height: CodegenTypes.Float;
        top: CodegenTypes.Float;
        right: CodegenTypes.Float;
        bottom: CodegenTypes.Float;
        left: CodegenTypes.Float;
    }>>;
}

export default codegenNativeComponent<NativeProps>('WindowMetricsView', { excludedPlatforms: ['android'] });
