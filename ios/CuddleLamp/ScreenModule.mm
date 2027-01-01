#import <CuddleLampSpecs/CuddleLampSpecs.h>
#import <UIKit/UIKit.h>

/** Полный экран и запрет гасить экран. Системные полосы прячет RootViewController. */
@interface ScreenModule : NativeScreenSpecBase <NativeScreenSpec>
@end

#if TARGET_OS_MACCATALYST
static id getMacApplication(void) {
    return [NSClassFromString(@"NSApplication") valueForKey:@"sharedApplication"];
}

static BOOL isMacWindowFullscreen(id window) {
    const NSUInteger fullScreenMask = 1 << 14; // NSWindowStyleMaskFullScreen
    return ([[window valueForKey:@"styleMask"] unsignedIntegerValue] & fullScreenMask) != 0;
}
#endif

@implementation ScreenModule {
    BOOL _isFullscreen;
    BOOL _isAwake;
    // Окно, которое развернули мы. Если его заранее развернул человек, при выходе оно таким и остаётся.
    id _macWindow;
    // Окно разворачивается или сворачивается. Команды в это время система пропускает.
    BOOL _isMacWindowMoving;
    id<NSObject> _macActivity;
}

RCT_EXPORT_MODULE(NativeScreen)

- (instancetype)init {
    if ((self = [super init])) {
#if TARGET_OS_MACCATALYST
        NSNotificationCenter *center = NSNotificationCenter.defaultCenter;
        [center addObserver:self selector:@selector(handleMacWillEnter) name:@"NSWindowWillEnterFullScreenNotification" object:nil];
        [center addObserver:self selector:@selector(handleMacDidEnter) name:@"NSWindowDidEnterFullScreenNotification" object:nil];
        [center addObserver:self selector:@selector(handleMacWillExit) name:@"NSWindowWillExitFullScreenNotification" object:nil];
        [center addObserver:self selector:@selector(handleMacDidExit) name:@"NSWindowDidExitFullScreenNotification" object:nil];
        [center addObserver:self selector:@selector(updateMacActivity) name:@"NSApplicationDidChangeOcclusionStateNotification" object:nil];
#endif
    }
    return self;
}

- (void)dealloc {
    [NSNotificationCenter.defaultCenter removeObserver:self];
}

- (void)setFullscreen:(BOOL)isFullscreen {
    dispatch_async(dispatch_get_main_queue(), ^{
        if (isFullscreen == self->_isFullscreen) return;
        self->_isFullscreen = isFullscreen;
        [NSNotificationCenter.defaultCenter postNotificationName:@"CuddleLampFullscreen" object:@(isFullscreen)];
#if TARGET_OS_MACCATALYST
        [self updateMacWindow];
#endif
    });
}

- (void)setAwake:(BOOL)isAwake {
    dispatch_async(dispatch_get_main_queue(), ^{
        self->_isAwake = isAwake;
#if TARGET_OS_MACCATALYST
        [self updateMacActivity];
#else
        UIApplication.sharedApplication.idleTimerDisabled = isAwake;
#endif
    });
}

- (void)hidePointer {
#if TARGET_OS_MACCATALYST
    dispatch_async(dispatch_get_main_queue(), ^{
        [NSClassFromString(@"NSCursor") setValue:@YES forKey:@"hiddenUntilMouseMoves"];
    });
#endif
}

#if TARGET_OS_MACCATALYST
/** На Mac idleTimerDisabled ничего не меняет, экран всё равно гаснет. Пока картинку не видно, гаснуть ему можно. */
- (void)updateMacActivity {
    const NSUInteger visibleMask = 1 << 1; // NSApplicationOcclusionStateVisible
    const BOOL isVisible = ([[getMacApplication() valueForKey:@"occlusionState"] unsignedIntegerValue] & visibleMask) != 0;
    const BOOL isNeeded = _isAwake && isVisible;
    NSProcessInfo *process = NSProcessInfo.processInfo;
    if (isNeeded && !_macActivity) {
        _macActivity = [process beginActivityWithOptions:NSActivityIdleDisplaySleepDisabled reason:@"Fullscreen scene"];
    } else if (!isNeeded && _macActivity) {
        [process endActivity:_macActivity];
        _macActivity = nil;
    }
}

/** Приводит окно к тому, что выбрано в приложении. Развернуть его умеет лишь окно AppKit, в UIKit такой команды нет. */
- (void)updateMacWindow {
    // Когда окно остановится, handleMacDidEnter и handleMacDidExit вызовут этот метод снова.
    if (_isMacWindowMoving) return;
    if (_isFullscreen) {
        id window = [getMacApplication() valueForKey:@"mainWindow"];
        if (isMacWindowFullscreen(window)) return;
        _macWindow = window;
    } else if (!isMacWindowFullscreen(_macWindow)) {
        return;
    }
    [_macWindow performSelector:NSSelectorFromString(@"toggleFullScreen:") withObject:nil];
}

- (void)handleMacWillEnter {
    _isMacWindowMoving = YES;
}

- (void)handleMacDidEnter {
    [self finishMacMove];
}

- (void)handleMacWillExit {
    _isMacWindowMoving = YES;
    if (!_isFullscreen) return;
    // Окно свернули средствами системы. Сбрасываем состояние сразу, иначе в конце окно развернулось бы обратно.
    _isFullscreen = NO;
    if (_eventEmitterCallback) [self emitOnFullscreenExit];
}

- (void)handleMacDidExit {
    _macWindow = nil;
    [self finishMacMove];
}

- (void)finishMacMove {
    // Во время самого уведомления окно ещё не принимает новую команду.
    dispatch_async(dispatch_get_main_queue(), ^{
        self->_isMacWindowMoving = NO;
        [self updateMacWindow];
    });
}
#endif

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
    return std::make_shared<facebook::react::NativeScreenSpecJSI>(params);
}

@end
