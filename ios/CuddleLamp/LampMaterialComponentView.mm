#import <AVFAudio/AVFAudio.h>
#import <QuartzCore/QuartzCore.h>
#import <React/RCTViewComponentView.h>
#import <react/renderer/components/CuddleLampSpecs/ComponentDescriptors.h>

#import "MetalCanvas.h"
#include "../../cpp/artwork/MaterialField.h"

using namespace facebook::react;

// Точек картинки на пункт экрана. При меньшем числе на тонких линиях видна лесенка, при большем пропадает матовость.
static constexpr CGFloat playerDensity = .55, cardDensity = 1;

@interface LampMaterialSurface : MetalCanvas
- (void)applyProps:(const LampMaterialViewProps &)props;
@end

@implementation LampMaterialSurface {
    lamp::material::Field _field;
    CADisplayLink *_clock;
    CFTimeInterval _lastFrame;
    BOOL _thumbnail;
}

- (instancetype)initWithFrame:(CGRect)frame {
    if ((self = [super initWithFrame:frame])) {
        self.multipleTouchEnabled = YES;
    }
    return self;
}

- (void)updateClock {
    if (!self.window || !_field.moving()) {
        [_clock invalidate];
        _clock = nil;
        _lastFrame = 0;
    } else if (!_clock) {
        _clock = [CADisplayLink displayLinkWithTarget:self selector:@selector(tick:)];
        _clock.preferredFramesPerSecond = 30;
        [_clock addToRunLoop:NSRunLoop.mainRunLoop forMode:NSRunLoopCommonModes];
    }
}

- (void)didMoveToWindow {
    [super didMoveToWindow];
    if (!self.window) _field.cancelTouches();
    [self updateClock];
}

- (void)tick:(CADisplayLink *)clock {
    if (_lastFrame) _field.advance(clock.timestamp - _lastFrame);
    _lastFrame = clock.timestamp;
    [self setNeedsDisplay];
    [self updateClock];
}

- (void)applyProps:(const LampMaterialViewProps &)props {
    const auto &a = props.area;
    const auto &s = props.signal;
    _thumbnail = a.width == 0;
    self.userInteractionEnabled = props.motionAllowed && !_thumbnail;
    const float latency = props.scene == "groove" && props.playing && !props.preview
        ? AVAudioSession.sharedInstance.outputLatency : 0;
    _field.configure(props.scene, props.playing, props.motionAllowed, props.preview,
                     {float(a.x), float(a.y), float(a.width), float(a.height)},
                     {float(s.rms), s.strike, s.midi, float(s.beat), float(s.bpm), float(s.drive)}, latency);
    if (props.scene == "groove") {
        std::vector<lamp::material::Step> steps;
        for (const auto &step : props.steps) {
            steps.push_back({float(step.at), float(step.body), float(step.click), float(step.accent)});
        }
        _field.setPattern(props.cycleBeats, std::move(steps));
    }
    [self updateClock];
    if (!_clock) [self setNeedsDisplay];
}

- (void)markTouches:(NSSet<UITouch *> *)touches down:(BOOL)down {
    const CGSize size = self.bounds.size;
    if (size.width <= 0 || size.height <= 0) return;
    for (UITouch *touch in touches) {
        CGPoint point = [touch locationInView:self];
        _field.touch(reinterpret_cast<uintptr_t>((__bridge void *)touch),
                     point.x/size.width, point.y/size.height, down);
    }
    [self updateClock];
}

- (void)touchesBegan:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event {
    [self markTouches:touches down:YES];
}

- (void)touchesMoved:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event {
    [self markTouches:touches down:YES];
}

- (void)touchesEnded:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event {
    [self markTouches:touches down:NO];
}

- (void)touchesCancelled:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event {
    [self markTouches:touches down:NO];
}

- (void)drawFrame {
    const CGSize size = self.bounds.size;
    const auto grid = lamp::material::rasterSize(size.width, size.height, _thumbnail);
    _field.resize(grid);
    const auto frame = _field.getFrame();
    const CGFloat density = _thumbnail ? cardDensity : playerDensity;
    [self drawShader:@"materialFragment" variant:int(frame.kind)
                size:CGSizeMake(size.width * density, size.height * density) frame:&frame length:sizeof frame
               field:_field.trace() columns:grid.width rows:grid.height];
}
@end

@interface LampMaterialComponentView : RCTViewComponentView
@end

@implementation LampMaterialComponentView

+ (ComponentDescriptorProvider)componentDescriptorProvider {
    return concreteComponentDescriptorProvider<LampMaterialViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame {
    if ((self = [super initWithFrame:frame])) {
        _props = LampMaterialViewShadowNode::defaultSharedProps();
        self.contentView = [[LampMaterialSurface alloc] initWithFrame:self.bounds];
    }
    return self;
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps {
    const auto &next = *std::static_pointer_cast<const LampMaterialViewProps>(props);
    [(LampMaterialSurface *)self.contentView applyProps:next];
    [super updateProps:props oldProps:oldProps];
}

- (void)prepareForRecycle {
    [super prepareForRecycle];
    _props = LampMaterialViewShadowNode::defaultSharedProps();
    self.contentView = [[LampMaterialSurface alloc] initWithFrame:self.bounds];
}
@end
