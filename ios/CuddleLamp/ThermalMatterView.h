#import <UIKit/UIKit.h>

@interface ThermalMatterView : UIView
- (void)setMotionAllowed:(BOOL)allowed;
- (void)updateResonances:(NSIndexSet *)notes;
@end
