import React from 'react';
import Touchable from '../../../components/Touchable';
import { t } from '../../../i18n';
import { colors } from '../../../theme';
import CollapseIcon from './icons/collapse.svg';
import ExpandIcon from './icons/expand.svg';
import styles from './styles';

interface FullscreenButtonProps {
    isFullscreen: boolean;
    /** Поверх картинки во весь экран у кнопки нет подложки, как и у меню рядом. */
    isTransparent?: boolean;
    onPress: () => void;
}

/** Вход в полный экран и выход из него. */
const FullscreenButton: React.FC<FullscreenButtonProps> = ({ isFullscreen, isTransparent = false, onPress }) => {
    const Icon = isFullscreen ? CollapseIcon : ExpandIcon;

    return (
        <Touchable
            accessibilityRole="button"
            accessibilityLabel={t(isFullscreen ? 'player.fullscreen.exit' : 'player.fullscreen.enter')}
            onPress={onPress}
            style={[styles.button, isTransparent && styles.transparentButton]}
        >
            <Icon width={22} height={22} color={colors.text} />
        </Touchable>
    );
};

export default FullscreenButton;
