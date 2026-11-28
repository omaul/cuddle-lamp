import React from 'react';
import { Pressable, Text, View } from 'react-native';
import type { Scene } from '../../player/catalog';
import styles from './styles';

interface SceneOrderProps {
    scenes: readonly Scene[];
    isDefault: boolean;
    onReorder: (ids: readonly string[]) => void;
}

const SceneOrder: React.FC<SceneOrderProps> = ({ scenes, isDefault, onReorder }) => {
    const handleMove = (index: number, offset: -1 | 1) => {
        const nextIndex = index + offset;
        if (nextIndex < 0 || nextIndex >= scenes.length) return;
        const ids = scenes.map(scene => scene.id);
        [ids[index], ids[nextIndex]] = [ids[nextIndex], ids[index]];
        onReorder(ids);
    };

    return (
        <View style={styles.content}>
            <View style={styles.list}>
                {scenes.map((scene, index) => (
                    <View key={scene.id} style={[styles.row, index > 0 && styles.separator]}>
                        <Text style={styles.name}>{scene.name}</Text>
                        {([-1, 1] as const).map(offset => {
                            const isUp = offset < 0;
                            const isDisabled = isUp ? index === 0 : index === scenes.length - 1;
                            return (
                                <Pressable
                                    key={offset}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Переместить «${scene.name}» ${isUp ? 'выше' : 'ниже'}`}
                                    accessibilityState={{ disabled: isDisabled }}
                                    disabled={isDisabled}
                                    onPress={() => handleMove(index, offset)}
                                    style={({ pressed }) => [styles.button, pressed && styles.pressed, isDisabled && styles.disabled]}
                                >
                                    <View style={[styles.chevron, isUp ? styles.up : styles.down]} />
                                </Pressable>
                            );
                        })}
                    </View>
                ))}
            </View>
            <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: isDefault }}
                disabled={isDefault}
                onPress={() => onReorder([])}
                style={({ pressed }) => [styles.reset, pressed && styles.pressed, isDefault && styles.disabled]}
            >
                <Text style={styles.resetLabel}>Вернуть исходный порядок</Text>
            </Pressable>
        </View>
    );
};

export default SceneOrder;
