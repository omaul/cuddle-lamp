import { Alert } from 'react-native';
import { t } from '../../i18n';

export function confirmSceneChange(sceneName: string): Promise<boolean> {
    return new Promise(resolve => {
        Alert.alert(
            t('session.change.title'),
            t('session.change.message', { name: sceneName }),
            [
                { text: t('session.change.cancel'), style: 'cancel', onPress: () => resolve(false) },
                { text: t('session.change.confirm'), style: 'destructive', onPress: () => resolve(true) },
            ],
            { cancelable: true, onDismiss: () => resolve(false) },
        );
    });
}
