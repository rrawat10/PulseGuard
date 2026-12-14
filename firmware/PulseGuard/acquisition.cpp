#include "acquisition.h"
#include "test_mode.h"
#include "timing.h"
#include <esp_timer.h>
QueueHandle_t chunks;
static StaticQueue_t queueControl;
static uint8_t queueStorage[PG_QUEUE_CHUNKS * sizeof(Chunk)];
static TaskHandle_t acquisitionTask;
static esp_timer_handle_t timerHandle;
static void tick(void*) { xTaskNotifyGive(acquisitionTask); }
static void acquire(void*) {
  static Chunk chunk{};
  uint64_t index = 0, last = 0;
  Timing timing;
  uint32_t n = 0, sequence = 0, missed = 0, dropped = 0, jitter = 0;
  for (;;) {
    ulTaskNotifyTake(pdTRUE, portMAX_DELAY);
    uint64_t now = esp_timer_get_time();
    if (!timing.accept(now)) continue;
    missed = timing.missed;
    if (last) {
      uint32_t delta = uint32_t(now - last);
      uint32_t error = delta > PG_PERIOD_US ? delta - PG_PERIOD_US : PG_PERIOD_US - delta;
      if (error > jitter) jitter = error;
    }
    last = now;
    if (!n) chunk.firstIndex = index;
    chunk.timestamps[n] = now;
    chunk.leadOff[n] = PG_MODE == 2 ? 0 : (digitalRead(PG_LO_PLUS) | (digitalRead(PG_LO_MINUS) << 1));
    chunk.raw[n] = PG_MODE == 2 ? replaySample(index) : analogRead(PG_ECG);
    ++index;
    if (++n == PG_SAMPLES) {
      chunk.sequence = sequence++;
      chunk.missed = missed; chunk.dropped = dropped; chunk.maxJitter = jitter;
      if (xQueueSend(chunks, &chunk, 0) != pdTRUE) ++dropped;
      n = 0;
    }
  }
}
void startAcquisition() {
  pinMode(PG_LO_PLUS, INPUT); pinMode(PG_LO_MINUS, INPUT);
  analogReadResolution(12); analogSetPinAttenuation(PG_ECG, ADC_11db);
  chunks = xQueueCreateStatic(PG_QUEUE_CHUNKS, sizeof(Chunk), queueStorage, &queueControl);
  configASSERT(chunks);
  configASSERT(xTaskCreatePinnedToCore(acquire, "acquire", 4096, nullptr, 4, &acquisitionTask, 1) == pdPASS);
  esp_timer_create_args_t args{};
  args.callback = tick; args.dispatch_method = ESP_TIMER_TASK; args.name = "ecg500";
  ESP_ERROR_CHECK(esp_timer_create(&args, &timerHandle));
  ESP_ERROR_CHECK(esp_timer_start_periodic(timerHandle, PG_PERIOD_US));
}
