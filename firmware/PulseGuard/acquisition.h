#pragma once
#include "config.h"
#include <freertos/FreeRTOS.h>
#include <freertos/queue.h>
struct Chunk {
  uint32_t sequence;
  uint64_t firstIndex;
  uint64_t timestamps[PG_SAMPLES];
  uint16_t raw[PG_SAMPLES];
  uint8_t leadOff[PG_SAMPLES];
  uint32_t missed, dropped, maxJitter;
};
extern QueueHandle_t chunks;
void startAcquisition();
