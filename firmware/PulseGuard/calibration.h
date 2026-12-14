#pragma once
#include <esp_adc_cal.h>
// Input-referred mV requires independently verified board gain and offset.
// Default Vref fallback is explicitly provisional until independently calibrated.
class AdcCalibration {
  esp_adc_cal_characteristics_t characteristics{};
  esp_adc_cal_value_t method = ESP_ADC_CAL_VAL_DEFAULT_VREF;
public:
  void begin() { method = esp_adc_cal_characterize(ADC_UNIT_1, ADC_ATTEN_DB_11, ADC_WIDTH_BIT_12, 1100, &characteristics); }
  uint32_t adcInputMillivolts(uint16_t raw) const { return esp_adc_cal_raw_to_voltage(raw, &characteristics); }
  bool usesEfuse() const { return method != ESP_ADC_CAL_VAL_DEFAULT_VREF; }
};
// API above supplies ADC-input voltage only; hardware streams raw counts until a
// reviewed bench calibration establishes complete module gain/offset and units.
#ifndef PG_CALIBRATION_VERSION
#define PG_CALIBRATION_VERSION "unverified"
#endif
