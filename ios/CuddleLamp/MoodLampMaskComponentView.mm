#import <QuartzCore/QuartzCore.h>
#import <React/RCTViewComponentView.h>
#import <react/renderer/components/CuddleLampSpecs/ComponentDescriptors.h>

#include <algorithm>
#include <array>
#include <cmath>

using namespace facebook::react;

namespace {

constexpr size_t pointCount = 108;

CGPathRef CreateSilhouette(CGSize size, const MoodLampMaskViewProps &props) {
    std::array<CGPoint, pointCount> points;
    const double exponent = 2 + 5 * props.squareness;
    double maxX = 0;
    double maxY = 0;

    for (size_t index = 0; index < pointCount; ++index) {
        const double angle = 2 * M_PI * index / pointCount;
        const double shapeAngle = angle - props.angle;
        const double squareRadius = std::pow(
            std::pow(std::abs(std::cos(shapeAngle)), exponent) + std::pow(std::abs(std::sin(shapeAngle)), exponent),
            -1 / exponent
        );
        const double crest = std::pow(0.5 + 0.5 * std::cos(9 * shapeAngle), 5);
        const double relief = 1 + props.spikes * (crest - 0.23)
            + props.lobes * std::cos(5 * shapeAngle)
            + props.asymmetry * std::sin(3 * shapeAngle + 0.4);
        const double r = squareRadius * relief;
        const double x = std::cos(angle) * r * props.widthRatio;
        const double y = std::sin(angle) * r * props.heightRatio;
        maxX = std::max(maxX, std::abs(x));
        maxY = std::max(maxY, std::abs(y));
        points[index] = CGPointMake(x, y);
    }

    const double radius = std::min({std::min(size.width, size.height) * 0.46,
                                   size.width * 0.48 / maxX, size.height * 0.48 / maxY});
    for (auto &point : points) {
        point.x = size.width / 2 + point.x * radius;
        point.y = size.height / 2 + point.y * radius;
    }

    CGMutablePathRef path = CGPathCreateMutable();
    CGPathMoveToPoint(path, nullptr, points.front().x, points.front().y);
    for (size_t index = 0; index < pointCount; ++index) {
        const auto &prev = points[(index + pointCount - 1) % pointCount];
        const auto &start = points[index];
        const auto &end = points[(index + 1) % pointCount];
        const auto &next = points[(index + 2) % pointCount];
        CGPathAddCurveToPoint(path, nullptr,
                              start.x + (end.x - prev.x) / 6, start.y + (end.y - prev.y) / 6,
                              end.x - (next.x - start.x) / 6, end.y - (next.y - start.y) / 6,
                              end.x, end.y);
    }
    CGPathCloseSubpath(path);
    return path;
}

}

@interface MoodLampMaskComponentView : RCTViewComponentView
@end

@implementation MoodLampMaskComponentView {
    CAShapeLayer *_silhouette;
    CAShapeLayer *_rim;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider {
    return concreteComponentDescriptorProvider<MoodLampMaskViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame {
    if ((self = [super initWithFrame:frame])) {
        _props = MoodLampMaskViewShadowNode::defaultSharedProps();
        self.contentView = [[UIView alloc] initWithFrame:self.bounds];

        _silhouette = [CAShapeLayer layer];
        _silhouette.fillColor = UIColor.blackColor.CGColor;
        self.contentView.layer.mask = _silhouette;

        _rim = [CAShapeLayer layer];
        _rim.fillColor = UIColor.clearColor.CGColor;
        _rim.strokeColor = [UIColor colorWithWhite:1 alpha:0.36].CGColor;
        _rim.lineWidth = 1.25;
        _rim.zPosition = 1;
        [self.contentView.layer addSublayer:_rim];
    }
    return self;
}

- (void)mountChildComponentView:(UIView<RCTComponentViewProtocol> *)child index:(NSInteger)index {
    [self.contentView insertSubview:child atIndex:index];
}

- (void)unmountChildComponentView:(UIView<RCTComponentViewProtocol> *)child index:(NSInteger)index {
    [child removeFromSuperview];
}

- (void)updateLayoutMetrics:(const LayoutMetrics &)layoutMetrics
           oldLayoutMetrics:(const LayoutMetrics &)oldLayoutMetrics {
    [super updateLayoutMetrics:layoutMetrics oldLayoutMetrics:oldLayoutMetrics];
    [self updateSilhouette];
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps {
    [super updateProps:props oldProps:oldProps];
    [self updateSilhouette];
}

- (void)prepareForRecycle {
    [super prepareForRecycle];
    _props = MoodLampMaskViewShadowNode::defaultSharedProps();
    [self updateSilhouette];
}

- (void)updateSilhouette {
    const CGRect bounds = self.contentView.bounds;
    if (CGRectIsEmpty(bounds)) return;
    const auto &props = static_cast<const MoodLampMaskViewProps &>(*_props);
    CGPathRef path = CreateSilhouette(bounds.size, props);
    [CATransaction begin];
    [CATransaction setDisableActions:YES];
    _silhouette.frame = bounds;
    _silhouette.path = path;
    _rim.frame = bounds;
    _rim.path = path;
    [CATransaction commit];
    CGPathRelease(path);
}

@end
