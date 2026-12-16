import React, { useEffect, useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import NativeAppIcon from '../../native/specs/NativeAppIcon';
import styles from './styles';

const lamps = [
    { name: 'AppIcon', title: 'Классика', image: require('./images/AppIcon.png') },
    { name: 'Spiral', title: 'Спираль', image: require('./images/Spiral.png') },
    { name: 'Bloom', title: 'Цветок', image: require('./images/Bloom.png') },
    { name: 'Flow', title: 'Поток', image: require('./images/Flow.png') },
    { name: 'Embrace', title: 'Объятие', image: require('./images/Embrace.png') },
];

const companions = [
    { name: 'SleepingCat', title: 'Спящий кот', image: require('./images/SleepingCat.png') },
    { name: 'DogInFlowers', title: 'Пёс в цветах', image: require('./images/DogInFlowers.png') },
    { name: 'NightBirds', title: 'Ночные птицы', image: require('./images/NightBirds.png') },
    { name: 'BlackCat', title: 'Чёрный кот', image: require('./images/BlackCat.png') },
    { name: 'SeasideDog', title: 'Пёс у моря', image: require('./images/SeasideDog.png') },
    { name: 'Rabbit', title: 'Кролик', image: require('./images/Rabbit.png') },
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
                : 'Попробуйте ещё раз.';
            Alert.alert('Не удалось сменить иконку', message);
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
                accessibilityLabel={name === 'AppIcon' ? 'Классика, по умолчанию' : title}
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
                {name === 'AppIcon' && <Text style={styles.caption}>По умолчанию</Text>}
            </Pressable>
        );
    };

    return (
        <View>
            <Text accessibilityRole="header" style={styles.heading}>Лампы</Text>
            <View style={styles.grid}>{lamps.map(renderIcon)}</View>
            <Text accessibilityRole="header" style={styles.heading}>Животные</Text>
            <View style={styles.grid}>{companions.map(renderIcon)}</View>
        </View>
    );
};

export default AppIconPicker;
