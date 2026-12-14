#pragma once
#include <Arduino.h>
// 0 serial acquisition; 1 HTTPS acquisition; 2 explicitly synthetic replay.
#ifndef PG_MODE
#define PG_MODE 0
#endif
constexpr uint32_t PG_FS = 500, PG_PERIOD_US = 2000, PG_SAMPLES = 500;
constexpr uint8_t PG_ECG = 36, PG_LO_PLUS = 34, PG_LO_MINUS = 35;
constexpr uint8_t PG_QUEUE_CHUNKS = 8;
static_assert(PG_MODE >= 0 && PG_MODE <= 2, "Invalid PG_MODE");
#if __has_include("secrets.h")
#include "secrets.h"
#else
#include "secrets.example.h"
#endif
