#pragma once

#include <stdint.h>

enum class ThermalStrokePhase : uint32_t { begin, move, end, cancel };

// Координаты обеих осей измеряются в ширинах поверхности.
void sendThermalStroke(uint64_t id, ThermalStrokePhase phase, float x, float y);
