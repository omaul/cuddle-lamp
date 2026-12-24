#pragma once

#include <CoreGraphics/CoreGraphics.h>
#include <array>

namespace lamp::gallery {

using Glints = std::array<double, 8>;

/** area — место, не занятое управлением. Пустая зона значит, что картинке отдан весь холст. */
void drawArchitecture(CGContextRef context, CGSize size, CGRect area, int localMinute);
void drawReflections(CGContextRef context, CGSize size, CGRect area, int localMinute, double energy,
                     const Glints &glints);

}
