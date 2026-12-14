#include "acquisition.h"
#include "transport.h"
#include "calibration.h"
AdcCalibration adcCalibration;
void setup() {
  Serial.begin(115200);
  Serial.println(PG_MODE == 2 ? "REPLAY / SYNTHETIC — NO REAL ALERTS" : "PulseGuard research sensor; off-body testing only");
  adcCalibration.begin();
  Serial.println(adcCalibration.usesEfuse() ? "ADC uses eFuse calibration; module ECG gain UNVERIFIED" : "ADC default Vref provisional; module ECG gain UNVERIFIED");
  startAcquisition(); startTransport();
}
void loop() { delay(1000); }
