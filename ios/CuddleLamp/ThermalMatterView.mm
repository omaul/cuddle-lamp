#import "ThermalMatterView.h"
#import <QuartzCore/QuartzCore.h>
#include "ThermalField.h"
#include "ThermalStrokeAudio.h"
#include "../../cpp/artwork/TouchResponse.h"

@implementation ThermalMatterView {
    lamp::thermal::Field _field;
    lamp::TouchResponse _touches;
    NSMutableSet<UITouch *> *_contacts;
    NSMapTable<UITouch *, NSNumber *> *_strokeIds;
    NSIndexSet *_notes;
    CADisplayLink *_clock;
    CFTimeInterval _lastFrame;
    BOOL _motionAllowed;
    CGColorSpaceRef _colorSpace;
}

- (instancetype)initWithFrame:(CGRect)frame {
    if ((self = [super initWithFrame:frame])) {
        self.multipleTouchEnabled = YES;
        self.contentMode = UIViewContentModeRedraw;
        _contacts = [NSMutableSet set];
        _strokeIds = [NSMapTable strongToStrongObjectsMapTable];
        _colorSpace = CGColorSpaceCreateDeviceRGB();
    }
    return self;
}

- (void)dealloc {
    CGColorSpaceRelease(_colorSpace);
}

- (void)layoutSubviews {
    [super layoutSubviews];
    CGSize size = self.bounds.size;
    if (size.width <= 0 || size.height <= 0) return;
    CGFloat scale = MIN(110 / MIN(size.width, size.height), 240 / MAX(size.width, size.height));
    _field.resize(MAX(2, lround(size.width * scale)), MAX(2, lround(size.height * scale)));
    [self setNeedsDisplay];
}

- (void)updateClock {
    if (!_motionAllowed || !self.window) {
        [_clock invalidate];
        _clock = nil;
        _lastFrame = 0;
        for (UITouch *touch in _contacts) {
            [self trackStroke:ThermalStrokePhase::cancel touch:touch];
        }
        _touches.clear();
        [_contacts removeAllObjects];
        [_strokeIds removeAllObjects];
    } else if (!_clock) {
        _clock = [CADisplayLink displayLinkWithTarget:self selector:@selector(tick:)];
        _clock.preferredFramesPerSecond = 30;
        [_clock addToRunLoop:NSRunLoop.mainRunLoop forMode:NSRunLoopCommonModes];
    }
}

- (void)setMotionAllowed:(BOOL)allowed {
    _motionAllowed = allowed;
    self.userInteractionEnabled = allowed;
    [self updateClock];
}

- (void)didMoveToWindow {
    [super didMoveToWindow];
    [self updateClock];
}

- (void)updateResonances:(NSIndexSet *)notes {
    if (_motionAllowed) {
        [notes enumerateIndexesUsingBlock:^(NSUInteger midi, BOOL *stop) {
            if (![self->_notes containsIndex:midi]) self->_field.addResonance((int)midi);
        }];
    }
    _notes = [notes copy];
}

- (void)tick:(CADisplayLink *)clock {
    CGFloat elapsed = _lastFrame ? MIN(0.08, clock.timestamp - _lastFrame) : 0;
    _lastFrame = clock.timestamp;
    _touches.advance(elapsed, _field.width, _field.height, .7f, [self](float x, float y, float duration) {
        self->_field.addTouch(x, y, duration);
    });
    _field.advance(elapsed);
    [self setNeedsDisplay];
}

- (void)trackStroke:(ThermalStrokePhase)phase touch:(UITouch *)touch {
    NSNumber *identifier = [_strokeIds objectForKey:touch];
    CGSize size = self.bounds.size;
    if (!identifier || size.width <= 0) return;
    CGPoint p = [touch locationInView:self];
    if (size.height > 0) {
        const bool down = phase == ThermalStrokePhase::begin || phase == ThermalStrokePhase::move;
        _touches.update(identifier.unsignedLongLongValue, p.x / size.width, p.y / size.height, down);
    }
    sendThermalStroke(identifier.unsignedLongLongValue, phase,
        std::clamp(p.x / size.width, 0.0, 1.0), std::clamp(p.y, 0.0, size.height) / size.width);
}

- (void)touchesBegan:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event {
    [_contacts unionSet:touches];
    for (UITouch *touch in touches) {
        static uint64_t nextId = 0;
        [_strokeIds setObject:@(++nextId) forKey:touch];
        [self trackStroke:ThermalStrokePhase::begin touch:touch];
    }
}

- (void)touchesMoved:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event {
    for (UITouch *touch in touches) {
        [self trackStroke:ThermalStrokePhase::move touch:touch];
    }
}

- (void)touchesEnded:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event {
    for (UITouch *touch in touches) {
        [self trackStroke:ThermalStrokePhase::move touch:touch];
        [self trackStroke:ThermalStrokePhase::end touch:touch];
        [_strokeIds removeObjectForKey:touch];
    }
    [_contacts minusSet:touches];
}

- (void)touchesCancelled:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event {
    for (UITouch *touch in touches) {
        [self trackStroke:ThermalStrokePhase::cancel touch:touch];
        [_strokeIds removeObjectForKey:touch];
    }
    [_contacts minusSet:touches];
}

- (void)drawRect:(CGRect)rect {
    if (!_field.width || !_field.height) return;
    size_t stride = _field.width * 4;
    CFDataRef data = CFDataCreate(nullptr, _field.colors(), stride * _field.height);
    CGDataProviderRef provider = CGDataProviderCreateWithCFData(data);
    CGImageRef image = CGImageCreate(_field.width, _field.height, 8, 32, stride, _colorSpace,
        kCGImageAlphaNoneSkipLast, provider, nullptr, true, kCGRenderingIntentDefault);
    CGContextRef context = UIGraphicsGetCurrentContext();
    CGContextSetInterpolationQuality(context, kCGInterpolationHigh);
    CGContextTranslateCTM(context, 0, self.bounds.size.height);
    CGContextScaleCTM(context, 1, -1);
    CGContextDrawImage(context, self.bounds, image);
    CGImageRelease(image);
    CGDataProviderRelease(provider);
    CFRelease(data);
}
@end
