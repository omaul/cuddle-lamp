#import <CuddleLampSpecs/CuddleLampSpecs.h>

/** Связывает JS с окном и строкой меню: сами нажатия ловят AppWindow и AppDelegate. */
@interface KeyboardModule : NativeKeyboardSpecBase <NativeKeyboardSpec>
@end

@implementation KeyboardModule

RCT_EXPORT_MODULE(NativeKeyboard)

- (instancetype)init {
    if ((self = [super init])) {
        NSNotificationCenter *center = NSNotificationCenter.defaultCenter;
        [center addObserver:self selector:@selector(handleKey:) name:@"CuddleLampKey" object:nil];
        [center addObserver:self selector:@selector(handleCommand:) name:@"CuddleLampCommand" object:nil];
    }
    return self;
}

- (void)dealloc {
    [NSNotificationCenter.defaultCenter removeObserver:self];
}

- (void)handleKey:(NSNotification *)notification {
    if (_eventEmitterCallback) [self emitOnKey:notification.userInfo];
}

- (void)handleCommand:(NSNotification *)notification {
    if (_eventEmitterCallback) [self emitOnCommand:notification.object];
}

- (void)setMenu:(NSString *)json {
    dispatch_async(dispatch_get_main_queue(), ^{
        [NSNotificationCenter.defaultCenter postNotificationName:@"CuddleLampMenu" object:json];
    });
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
    return std::make_shared<facebook::react::NativeKeyboardSpecJSI>(params);
}

@end
