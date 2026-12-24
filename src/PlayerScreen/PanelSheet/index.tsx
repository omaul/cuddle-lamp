import React, { useRef } from 'react';
import { Animated, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { t } from '../../i18n';
import Chevron from '../../components/Chevron';
import { useScreenLayout } from '../../useScreenLayout';
import Overlay from '../lib/Overlay';
import styles from './styles';
import type { PanelSheetState } from './usePanelSheet';

interface PanelSheetProps {
    sheet: PanelSheetState;
    title?: string;
    children: React.ReactNode;
}

/** Выезжающий снизу лист, на большом экране — окно по центру: подложка, ручка, заголовок с кнопкой «Назад» и содержимое панели. */
const PanelSheet: React.FC<PanelSheetProps> = ({ sheet, title, children }) => {
    const { openPanel, parentPanel, close, goBack, offset, resetOffset, panHandlers } = sheet;
    const { isWide } = useScreenLayout();
    const gripStartY = useRef(0);
    const isScrollable = openPanel !== null && openPanel !== 'menu';
    const isSceneOrder = openPanel === 'sceneOrder';
    const Content = isScrollable && !isSceneOrder ? ScrollView : View;

    return (
        <Modal transparent visible={openPanel !== null} onShow={sheet.handleShow} onRequestClose={goBack}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                enabled={openPanel === 'timer' || openPanel === 'scenarioSetup'}
                style={[styles.layout, isWide && styles.layoutWide]}
            >
                <Animated.View pointerEvents="none" style={[styles.backdrop, { opacity: sheet.backdropOpacity }]} />
                <Pressable
                    accessible={false}
                    importantForAccessibility="no"
                    onPress={close}
                    style={styles.dismissArea}
                />
                <Animated.View
                    style={[styles.sheet, isWide && styles.sheetWide, { transform: [{ translateY: sheet.translateY }] }]}
                    accessibilityViewIsModal
                    onAccessibilityEscape={goBack}
                    {...(isScrollable ? {} : panHandlers)}
                >
                    <Overlay style={styles.content}>
                        <View {...(isScrollable ? panHandlers : {})}>
                            <View
                                collapsable={false}
                                accessible
                                accessibilityRole="button"
                                accessibilityLabel={t('common.close')}
                                accessibilityActions={[{ name: 'activate' }]}
                                onAccessibilityAction={close}
                                onAccessibilityTap={close}
                                style={styles.grabArea}
                                onStartShouldSetResponder={() => true}
                                onResponderGrant={({ nativeEvent }) => {
                                    gripStartY.current = nativeEvent.pageY;
                                    offset.stopAnimation();
                                }}
                                onResponderMove={({ nativeEvent }) => {
                                    offset.setValue(Math.max(0, nativeEvent.pageY - gripStartY.current));
                                }}
                                onResponderRelease={({ nativeEvent }) => {
                                    if (nativeEvent.pageY - gripStartY.current >= 24) {
                                        close();
                                    } else {
                                        resetOffset();
                                    }
                                }}
                                onResponderTerminationRequest={() => false}
                                onResponderTerminate={resetOffset}
                            >
                                <View pointerEvents="none" style={styles.grabber} />
                            </View>
                            {title && (
                                <View style={styles.header}>
                                    {parentPanel && (
                                        <Pressable
                                            accessibilityRole="button"
                                            accessibilityLabel={t('common.back')}
                                            onPress={goBack}
                                            style={styles.back}
                                        >
                                            <Chevron direction="back" />
                                        </Pressable>
                                    )}
                                    <Text accessibilityRole="header" style={styles.title}>{title}</Text>
                                </View>
                            )}
                        </View>
                        <Content
                            style={isSceneOrder ? styles.sceneOrderPanel : undefined}
                            {...(isScrollable && !isSceneOrder && {
                                keyboardShouldPersistTaps: 'handled',
                                automaticallyAdjustKeyboardInsets: openPanel === 'tools',
                                bounces: false,
                            })}
                        >
                            {children}
                        </Content>
                    </Overlay>
                </Animated.View>
            </KeyboardAvoidingView>
        </Modal>
    );
};

export default PanelSheet;
