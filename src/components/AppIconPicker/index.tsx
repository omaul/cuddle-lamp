import React, { useEffect, useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import { t } from '../../i18n';
import NativeAppIcon from '../../native/specs/NativeAppIcon';
import styles from './styles';

const lamps = [
    { name: 'AppIcon', title: t('appIcon.classic'), image: require('./images/AppIcon.png') },
    { name: 'Spiral', title: t('appIcon.spiral'), image: require('./images/Spiral.png') },
    { name: 'Bloom', title: t('appIcon.bloom'), image: require('./images/Bloom.png') },
    { name: 'Flow', title: t('appIcon.flow'), image: require('./images/Flow.png') },
    { name: 'Embrace', title: t('appIcon.embrace'), image: require('./images/Embrace.png') },
];

const companions = [
    { name: 'SleepingCat', title: t('appIcon.sleepingCat'), image: require('./images/SleepingCat.png') },
    { name: 'DogInFlowers', title: t('appIcon.dogInFlowers'), image: require('./images/DogInFlowers.png') },
    { name: 'NightBirds', title: t('appIcon.nightBirds'), image: require('./images/NightBirds.png') },
    { name: 'BlackCat', title: t('appIcon.blackCat'), image: require('./images/BlackCat.png') },
    { name: 'SeasideDog', title: t('appIcon.seasideDog'), image: require('./images/SeasideDog.png') },
    { name: 'Rabbit', title: t('appIcon.rabbit'), image: require('./images/Rabbit.png') },
];

export function useAppIcon() {
    const [currentIcon, setCurrentIcon] = useState<string | null>(null);
    const [isChanging, setIsChanging] = useState(false);

    useEffect(() => {
        NativeAppIcon?.getCurrentIcon().then(setCurrentIcon).catch(() => setCurrentIcon(null));
    }, []);

    const handleSelect = async (name: string) => {
        if (!NativeAppIcon || isChanging || currentIcon === name) {
            return;
        }
        setIsChanging(true);
        try {
            await NativeAppIcon.setIcon(name);
            setCurrentIcon(name);
        } catch (error) {
            // Системное уведомление может дать сбой после смены иконки.
            const actualIcon = await NativeAppIcon.getCurrentIcon().catch(() => undefined);
            if (actualIcon !== undefined) {
                setCurrentIcon(actualIcon);
            }
            if (actualIcon === name) {
                return;
            }
            const code = (error as { code?: string } | null)?.code;
            const message = code === 'simulator_icon_unavailable'
                ? 'Симулятор iOS не смог показать системное уведомление. Проверьте смену иконки на устройстве.'
                : t('common.tryAgain');
            Alert.alert(t('appIcon.changeFailed'), message);
        } finally {
            setIsChanging(false);
        }
    };

    return { currentIcon, isChanging, onSelect: handleSelect };
}

interface AppIconPickerProps {
    currentIcon: string | null;
    isChanging: boolean;
    onSelect: (name: string) => void;
}

const AppIconPicker: React.FC<AppIconPickerProps> = ({ currentIcon, isChanging, onSelect }) => {
    const renderIcon = ({ name, title, image }: (typeof lamps)[number]) => {
        const isSelected = name === currentIcon;
        return (
            <Pressable
                key={name}
                accessibilityRole="radio"
                accessibilityLabel={name === 'AppIcon' ? t('appIcon.default.accessibility') : title}
                accessibilityState={{ checked: isSelected, disabled: isChanging }}
                disabled={isChanging || isSelected}
                onPress={() => onSelect(name)}
                style={({ pressed }) => [
                    styles.option,
                    pressed && styles.pressed,
                ]}
            >
                <View style={[styles.frame, isSelected && styles.selected]}>
                    <Image source={image} style={styles.image} />
                </View>
                <Text style={[styles.title, isSelected && styles.selectedTitle]}>
                    {title}
                </Text>
                {name === 'AppIcon' && <Text style={styles.caption}>{t('appIcon.default')}</Text>}
            </Pressable>
        );
    };

    return (
        <View>
            <Text accessibilityRole="header" style={styles.heading}>{t('appIcon.lamps')}</Text>
            <View style={styles.grid}>{lamps.map(renderIcon)}</View>
            <Text accessibilityRole="header" style={styles.heading}>{t('appIcon.companions')}</Text>
            <View style={styles.grid}>{companions.map(renderIcon)}</View>
        </View>
    );
};

export default AppIconPicker;
