import React, { useRef } from 'react';
import { Animated, KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import { t } from '../../i18n';
import Chevron from '../../components/Chevron';
import ScrollArea from '../../components/ScrollArea';
import Touchable from '../../components/Touchable';
import { FocusScopeContext } from '../../input/focusContext';
import { useLayout } from '../../layout/LayoutProvider';
import { PAGE_PADDING } from '../../layout/metrics';
import PanelHost from './PanelHost';
import { spacing } from '../../theme';
import styles from './styles';
import type { PanelSheetState } from './usePanelSheet';

interface PanelSheetProps {
    sheet: PanelSheetState;
    title?: string;
    children: React.ReactNode;
}

const HEADER_HEIGHT = 60;
const SIDE_SHEET_WIDTH = 400;

/** Оболочка панели: лист снизу или справа, окно по центру или список под кнопкой меню. Содержимое везде одно. */
const PanelSheet: React.FC<PanelSheetProps> = ({ sheet, title, children }) => {
    const { openPanel, parentPanel, shell, isSheet, close, goBack, offset, resetOffset, panHandlers } = sheet;
    const { kind, width, insets } = useLayout();
    const gripStart = useRef(0);
    const isBottom = shell === 'bottom';
    const isSide = shell === 'side';
    const isWindow = shell === 'window';
    const isPopover = shell === 'popover';
    const isScrollable = openPanel !== 'menu';
    const isSceneOrder = openPanel === 'sceneOrder';
    const Content = isScrollable && !isSceneOrder ? ScrollArea : View;

    const renderGrip = () => (
        <View
            collapsable={false}
            accessible
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            accessibilityActions={[{ name: 'activate' }]}
            onAccessibilityAction={close}
            onAccessibilityTap={close}
            style={isSide ? styles.sideGrabArea : styles.grabArea}
            onStartShouldSetResponder={() => true}
            onResponderGrant={({ nativeEvent }) => {
                gripStart.current = isSide ? nativeEvent.pageX : nativeEvent.pageY;
                offset.stopAnimation();
            }}
            onResponderMove={({ nativeEvent }) => {
                offset.setValue(Math.max(0, (isSide ? nativeEvent.pageX : nativeEvent.pageY) - gripStart.current));
            }}
            onResponderRelease={({ nativeEvent }) => {
                if ((isSide ? nativeEvent.pageX : nativeEvent.pageY) - gripStart.current >= 24) {
                    close();
                } else {
                    resetOffset();
                }
            }}
            onResponderTerminationRequest={() => false}
            onResponderTerminate={resetOffset}
        >
            <View pointerEvents="none" style={[styles.grabber, isSide && styles.sideGrabber]} />
        </View>
    );

    return (
        <PanelHost onRequestClose={goBack}>
            <FocusScopeContext.Provider value="panel">
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    enabled={openPanel === 'timer' || openPanel === 'scenarioSetup'}
                    style={[
                        styles.layout,
                        isBottom && styles.bottomLayout,
                        isSide && styles.sideLayout,
                        isWindow && {
                            paddingTop: insets.top, paddingRight: insets.right,
                            paddingBottom: insets.bottom, paddingLeft: insets.left,
                        },
                        isPopover && { paddingTop: insets.top + HEADER_HEIGHT, paddingRight: insets.right + PAGE_PADDING[kind] },
                        isPopover && styles.popoverLayout,
                    ]}
                >
                    <Animated.View
                        pointerEvents="none"
                        style={[styles.backdrop, isPopover && styles.lightBackdrop, { opacity: sheet.backdropOpacity }]}
                    />
                    <Pressable
                        accessible={false}
                        importantForAccessibility="no"
                        onPress={close}
                        style={styles.dismissArea}
                    />
                    <Animated.View
                        style={[
                            styles.sheet,
                            isBottom && [styles.bottomSheet, { paddingLeft: insets.left, paddingRight: insets.right }],
                            isSide && [styles.sideSheet, {
                                width: Math.min(SIDE_SHEET_WIDTH + insets.right, width * 0.75),
                                paddingTop: insets.top,
                                paddingRight: insets.right,
                            }],
                            isWindow && styles.window,
                            isPopover && styles.popover,
                            sheet.sheetStyle,
                        ]}
                        accessibilityViewIsModal
                        onAccessibilityEscape={goBack}
                        {...(isSheet && !isScrollable ? panHandlers : {})}
                    >
                        {isSide && renderGrip()}
                        <View style={[styles.content, isSheet && { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
                            <View {...(isSheet && isScrollable ? panHandlers : {})}>
                                {isBottom && renderGrip()}
                                {title && (
                                    <View style={[styles.header, isWindow && styles.windowHeader]}>
                                        {parentPanel && (
                                            <Touchable
                                                accessibilityRole="button"
                                                accessibilityLabel={t('common.back')}
                                                onPress={goBack}
                                                style={styles.back}
                                            >
                                                <Chevron direction="back" />
                                            </Touchable>
                                        )}
                                        <Text accessibilityRole="header" style={styles.title}>{title}</Text>
                                        {isWindow && (
                                            <Touchable
                                                accessibilityRole="button"
                                                accessibilityLabel={t('common.close')}
                                                onPress={close}
                                                style={styles.close}
                                            >
                                                <View style={[styles.closeLine, styles.closeLineDown]} />
                                                <View style={[styles.closeLine, styles.closeLineUp]} />
                                            </Touchable>
                                        )}
                                    </View>
                                )}
                            </View>
                            <Content
                                style={styles.panel}
                                {...(isScrollable && !isSceneOrder && {
                                    keyboardShouldPersistTaps: 'handled',
                                    automaticallyAdjustKeyboardInsets: openPanel === 'tools',
                                    bounces: false,
                                })}
                            >
                                {children}
                            </Content>
                        </View>
                    </Animated.View>
                </KeyboardAvoidingView>
            </FocusScopeContext.Provider>
        </PanelHost>
    );
};

export default PanelSheet;
