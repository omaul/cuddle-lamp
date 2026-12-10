declare module '*.svg' {
    import type React from 'react';
    import type { SvgProps } from 'react-native-svg';

    const SvgIcon: React.FC<SvgProps>;
    export default SvgIcon;
}
