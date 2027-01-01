#import "MetalCanvas.h"

@interface ThermalMatterView : MetalCanvas
- (void)setMotionAllowed:(BOOL)allowed;
- (void)updateResonances:(NSIndexSet *)notes;
@end
