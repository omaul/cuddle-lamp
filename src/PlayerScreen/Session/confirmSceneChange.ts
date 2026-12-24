import { Alert } from 'react-native';

export function confirmSceneChange(sceneName: string): Promise<boolean> {
    return new Promise(resolve => {
        Alert.alert(
            'Завершить сеанс и сменить сцену?',
            `Текущий сеанс завершится. Откроется сцена «${sceneName}».`,
            [
                { text: 'Продолжить сеанс', style: 'cancel', onPress: () => resolve(false) },
                { text: 'Сменить сцену', style: 'destructive', onPress: () => resolve(true) },
            ],
            { cancelable: true, onDismiss: () => resolve(false) },
        );
    });
}
