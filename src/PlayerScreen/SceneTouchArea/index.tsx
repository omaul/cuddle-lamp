import React from 'react';
import { View, type HostInstance, type ViewProps } from 'react-native';
import type { SceneVisualInput } from '../../components/SceneVisual';
import type { Area } from '../../layout/types';

interface SceneTouchAreaProps extends Pick<ViewProps, 'style' | 'onLayout'> {
    ref?: React.Ref<HostInstance>;
    sceneId: string | null;
    visualInput: React.RefObject<SceneVisualInput | null>;
    /** Где эта зона лежит на картинке. */
    getArea: () => Area;
}

/** Передаёт картинке касания «Сна». Остальные сцены ловят касания сами, и зона их пропускает. */
const SceneTouchArea: React.FC<SceneTouchAreaProps> = ({ sceneId, visualInput, getArea, ...props }) => (
    <View
        {...props}
        collapsable={false}
        pointerEvents={sceneId === 'sleep' ? 'auto' : 'none'}
        onTouchStart={event => visualInput.current?.handleTouches(event, getArea())}
        onTouchMove={event => visualInput.current?.handleTouches(event, getArea())}
        onTouchEnd={event => visualInput.current?.handleTouchEnd(event)}
        onTouchCancel={event => visualInput.current?.handleTouchEnd(event)}
    />
);

export default SceneTouchArea;
