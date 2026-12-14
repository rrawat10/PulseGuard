#include "transport.h"
#include "acquisition.h"
#include "calibration.h"
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <time.h>
static String packet(const Chunk& c) {
  String s; s.reserve(15000);
  s = "{\"protocol_version\":1,\"device_id\":\"" PG_DEVICE_ID "\",\"session_id\":\"" PG_SESSION_ID "\",\"sequence\":";
  s += c.sequence; s += ",\"first_sample_index\":"; char indexText[24]; snprintf(indexText,sizeof(indexText),"%llu",c.firstIndex); s += indexText;
  s += ",\"first_timestamp_us\":"; char firstTime[24]; snprintf(firstTime,sizeof(firstTime),"%llu",c.timestamps[0]); s += firstTime;
  s += ",\"sample_count\":500,\"sample_rate\":500,\"units\":\"adc_counts\",\"calibration_version\":\"" PG_CALIBRATION_VERSION "\",\"source\":\"";
  s += PG_MODE == 2 ? "replay" : "hardware";
  s += "\",\"raw_samples\":[";
  for (unsigned i=0;i<PG_SAMPLES;++i) { if(i) s+=','; s+=c.raw[i]; }
  s += "],\"timestamps_us\":[";
  for (unsigned i=0;i<PG_SAMPLES;++i) { if(i) s+=','; char b[24]; snprintf(b,sizeof(b),"%llu",c.timestamps[i]); s+=b; }
  s += "],\"lead_off\":[";
  for (unsigned i=0;i<PG_SAMPLES;++i) { if(i) s+=','; s+=c.leadOff[i]; }
  s += "],\"diagnostics\":{\"missed_deadlines\":"; s+=c.missed;
  s += ",\"buffer_overflows\":"; s+=c.dropped; s+=",\"max_jitter_us\":"; s+=c.maxJitter; s+="}}";
  return s;
}
static void transport(void*) {
  static Chunk chunk;
  uint32_t backoff = 1000;
  for (;;) {
    if (xQueueReceive(chunks,&chunk,portMAX_DELAY)!=pdTRUE) continue;
    if (PG_MODE == 0) {
      Serial.printf("sensor seq=%u first=%llu missed=%u dropped=%u jitter_us=%u lead=%u raw=%u\n",chunk.sequence,chunk.firstIndex,chunk.missed,chunk.dropped,chunk.maxJitter,chunk.leadOff[0],chunk.raw[0]);
      continue;
    }
    String body = packet(chunk);
    // Retain this immutable packet until acknowledged. Queue drops newest on overflow.
    for (;;) {
      if (!strlen(PG_ROOT_CA) || !strlen(PG_DEVICE_SECRET)) {
        Serial.println("Streaming disabled: configure trusted CA and registered credentials");
        vTaskDelay(pdMS_TO_TICKS(30000)); continue;
      }
      if(WiFi.status()!=WL_CONNECTED) { WiFi.begin(PG_WIFI_SSID,PG_WIFI_PASSWORD); }
      if(WiFi.status()==WL_CONNECTED && time(nullptr)>1700000000) {
        WiFiClientSecure tls; tls.setCACert(PG_ROOT_CA);
        HTTPClient http; http.setConnectTimeout(5000); http.setTimeout(5000);
        if(http.begin(tls,PG_INGEST_URL)) {
          http.addHeader("Content-Type","application/json");
          http.addHeader("x-device-secret",PG_DEVICE_SECRET);
          int status=http.POST(body); http.end();
          if(status>=200 && status<300) { backoff=1000; break; }
          Serial.printf("Ingest status=%d; retained seq=%u\n",status,chunk.sequence);
        }
      }
      vTaskDelay(pdMS_TO_TICKS(backoff)); backoff = min(backoff*2, uint32_t(30000));
    }
  }
}
void startTransport() {
  if(PG_MODE != 0) { WiFi.mode(WIFI_STA); configTime(0,0,"pool.ntp.org","time.google.com"); }
  configASSERT(xTaskCreatePinnedToCore(transport,"transport",12000,nullptr,1,nullptr,0)==pdPASS);
}
