#pragma once

#import <UIKit/UIKit.h>

/// Холст, который целиком закрашивает один шейдер из Materials.metal. На видеочипе это дешевле, чем на процессоре.
/// Картинка намеренно меньше экрана: растянутая, она остаётся мягкой, как матовое стекло лампы.
@interface MetalCanvas : UIView

/// Наследник вызывает здесь drawShader. Кадр запрашивается через setNeedsDisplay.
- (void)drawFrame;

/// size — размер картинки до растягивания, от него зависят мягкость, величина зерна и расход энергии.
/// field — небольшая сетка, растянутая на весь холст: след касания или тепло. nullptr значит, что она пустая.
- (void)drawShader:(NSString *)shader
           variant:(int)variant
              size:(CGSize)size
             frame:(const void *)frame
            length:(NSUInteger)length
             field:(const float *)field
           columns:(int)columns
              rows:(int)rows;

@end
