#import <React/RCTViewComponentView.h>
#import <react/renderer/components/CuddleLampSpecs/ComponentDescriptors.h>

using namespace facebook::react;

/** Сообщает в JS размер окна вместе с безопасными зонами: при повороте они приходят одним событием. */
@interface WindowMetricsComponentView : RCTViewComponentView
@end

@implementation WindowMetricsComponentView {
    CGSize _size;
    UIEdgeInsets _insets;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider {
    return concreteComponentDescriptorProvider<WindowMetricsViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame {
    if ((self = [super initWithFrame:frame])) {
        _props = WindowMetricsViewShadowNode::defaultSharedProps();
    }
    return self;
}

- (void)reportMetrics {
    UIWindow *window = self.window;
    if (!window || !_eventEmitter) return;
    CGSize size = window.bounds.size;
    UIEdgeInsets insets = window.safeAreaInsets;
    if (CGSizeEqualToSize(size, _size) && UIEdgeInsetsEqualToEdgeInsets(insets, _insets)) return;
    _size = size;
    _insets = insets;
    std::static_pointer_cast<const WindowMetricsViewEventEmitter>(_eventEmitter)->onMetrics({
        .width = Float(size.width), .height = Float(size.height),
        .top = Float(insets.top), .right = Float(insets.right),
        .bottom = Float(insets.bottom), .left = Float(insets.left),
    });
}

- (void)didMoveToWindow {
    [super didMoveToWindow];
    [self reportMetrics];
}

- (void)layoutSubviews {
    [super layoutSubviews];
    [self reportMetrics];
}

- (void)safeAreaInsetsDidChange {
    [super safeAreaInsetsDidChange];
    [self reportMetrics];
}

- (void)updateEventEmitter:(const EventEmitter::Shared &)eventEmitter {
    [super updateEventEmitter:eventEmitter];
    [self reportMetrics];
}

- (void)prepareForRecycle {
    [super prepareForRecycle];
    _size = CGSizeZero;
    _insets = UIEdgeInsetsZero;
}

@end
