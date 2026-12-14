#pragma once
#include <math.h>
// Explicit synthetic bench replay; never a substitute for physical measurements.
inline uint16_t replaySample(uint64_t index) {
  float phase = float(index % 500) / 500;
  return uint16_t(2048 + 600 * expf(-powf((phase - .2f) / .015f, 2)));
}
