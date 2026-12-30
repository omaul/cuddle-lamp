import React, { useRef } from 'react';
import { Animated, KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import Reanimated, { LayoutAnimationConfig } from 'react-native-reanimated';
import { t } from '../../i18n';
import Chevron from '../../components/Chevron';
import ScrollArea from '../../components/ScrollArea';
import Touchable from '../../components/Touchable';
import { FocusScopeContext } from '../../input/focusContext';
import { useLayout } from '../../layout/LayoutProvider';
import { PAGE_PADDING } from '../../layout/metrics';
import PanelHost from './PanelHost';
import type { Panel } from './getPanelShell';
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
/** Панели из одних строк: без карточек внутри им нужен больший отступ от скруглённых краёв. */
const ROW_PANELS: readonly (Panel | null)[] = ['menu', 'settings', 'scenarios'];
/** В этих панелях поля ввода: лист сам поднимается над клавиатурой. */
const INPUT_PANELS: readonly (Panel | null)[] = ['timer', 'scenarioSetup'];
/** Уровни вложенности: сценарии → настройка сценария, настройки → порядок сцен, всё это внутри меню. */
const LEVELS = [0, 1, 2];

/** Оболочка панели: лист снизу или справа, окно по центру или список под кнопкой меню. Содержимое везде одно. */
const PanelSheet: React.FC<PanelSheetProps> = ({ sheet, title, children }) => {
    const {
        openPanel, parentPanel, level, pageTransition, shell, isSheet, close, goBack, offset, resetOffset, panHandlers,
    } = sheet;
    const { kind, width, insets } = useLayout();
    const gripStart = useRef(0);
    const isBottom = shell === 'bottom';
    const isSide = shell === 'side';
    const isWindow = shell === 'window';
    const isPopover = shell === 'popover';
    const isScrollable = openPanel !== 'menu';
    const isSceneOrder = openPanel === 'sceneOrder';
    const hasInput = INPUT_PANELS.includes(openPanel);
    const Content = isScrollable && !isSceneOrder ? ScrollArea : View;
    // Смахнуть лист можно и за полоску, и за заголовок. Списки под ними прокручиваются сами.
    const headerPanHandlers = isSheet && isScrollable ? panHandlers : {};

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

    const renderPage = () => (
        <Reanimated.View
            key={openPanel}
            entering={pageTransition?.entering}
            exiting={pageTransition?.exiting}
            style={[styles.level, styles.page, isBottom && !title && styles.untitledPage]}
        >
            {(title || isWindow) && (
                <View style={[styles.header, isWindow && styles.windowHeader]} {...headerPanHandlers}>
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
                    {title && <Text accessibilityRole="header" style={styles.title}>{title}</Text>}
                </View>
            )}
            <Content
                style={[styles.panel, (isBottom || isWindow) && ROW_PANELS.includes(openPanel) && styles.rows]}
                {...(isScrollable && !isSceneOrder && {
                    keyboardShouldPersistTaps: 'handled',
                    automaticallyAdjustKeyboardInsets: openPanel === 'tools',
                    bounces: false,
                })}
            >
                {children}
            </Content>
        </Reanimated.View>
    );

    return (
        <PanelHost onRequestClose={goBack}>
            <FocusScopeContext.Provider value="panel">
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    enabled={hasInput}
                    style={[
                        styles.layout,
                        isWindow && {
                            paddingTop: insets.top, paddingRight: insets.right,
                            paddingBottom: insets.bottom, paddingLeft: insets.left,
                        },
                        isPopover && { paddingTop: insets.top + HEADER_HEIGHT, paddingRight: insets.right + PAGE_PADDING[kind] },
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
                    {/* Выезжает вся область, а не сам лист: иначе смена его высоты спорила бы с этим движением. */}
                    <Animated.View
                        pointerEvents="box-none"
                        style={[
                            styles.stage,
                            isBottom && styles.bottomStage,
                            isSide && styles.sideStage,
                            isPopover && styles.popoverStage,
                            sheet.sheetStyle,
                        ]}
                    >
                        <Reanimated.View
                            layout={hasInput ? undefined : pageTransition?.resize}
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
                            ]}
                            accessibilityViewIsModal
                            onAccessibilityEscape={goBack}
                            {...(isSheet && !isScrollable ? panHandlers : {})}
                        >
                            {isSide && renderGrip()}
                            <View
                                style={[
                                    styles.content,
                                    isSide && styles.sideContent,
                                    isSheet && { paddingBottom: Math.max(insets.bottom, spacing.sm) },
                                ]}
                            >
                                {isBottom && <View style={styles.grip} {...headerPanHandlers}>{renderGrip()}</View>}
                                <LayoutAnimationConfig skipEntering skipExiting>
                                    <View style={styles.level}>
                                        {LEVELS.map(item => (
                                            <View
                                                key={item}
                                                collapsable={false}
                                                pointerEvents="box-none"
                                                style={item === level ? styles.level : styles.emptyLevel}
                                            >
                                                {item === level && renderPage()}
                                            </View>
                                        ))}
                                    </View>
                                </LayoutAnimationConfig>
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
                        </Reanimated.View>
                    </Animated.View>
                </KeyboardAvoidingView>
            </FocusScopeContext.Provider>
        </PanelHost>
    );
};

export default PanelSheet;
