#import <CuddleLampSpecs/CuddleLampSpecs.h>
#import <UIKit/UIKit.h>
#include <errno.h>

@interface AppIconModule : NSObject <NativeAppIconSpec>
@end

@implementation AppIconModule

RCT_EXPORT_MODULE(NativeAppIcon)

- (void)getCurrentIcon:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
    dispatch_async(dispatch_get_main_queue(), ^{
        UIApplication *app = UIApplication.sharedApplication;
        resolve(app.supportsAlternateIcons ? (app.alternateIconName ?: @"AppIcon") : nil);
    });
}

- (void)setIcon:(NSString *)name resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
    dispatch_async(dispatch_get_main_queue(), ^{
        NSString *alternateName = [name isEqualToString:@"AppIcon"] ? nil : name;
        [UIApplication.sharedApplication setAlternateIconName:alternateName completionHandler:^(NSError *error) {
            if (error) {
                NSString *code = @"icon_change_failed";
#if TARGET_OS_SIMULATOR
                if ([error.domain isEqualToString:NSPOSIXErrorDomain] &&
                    (error.code == EIO || error.code == EAGAIN)) {
                    code = @"simulator_icon_unavailable";
                }
#endif
                reject(code, error.localizedDescription, error);
            } else {
                resolve(nil);
            }
        }];
    });
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
    return std::make_shared<facebook::react::NativeAppIconSpecJSI>(params);
}

@end
