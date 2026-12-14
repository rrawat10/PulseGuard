#pragma once
#include <stdint.h>
struct Timing {
  uint64_t lastSlot = 0;
  uint32_t missed = 0;
  bool accept(uint64_t now) {
    uint64_t slot = now / 2000;
    if (lastSlot && slot <= lastSlot) return false;
    if (lastSlot && slot > lastSlot + 1) missed += uint32_t(slot-lastSlot-1);
    lastSlot = slot;
    return true;
  }
};
