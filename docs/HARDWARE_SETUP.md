# Off-body hardware acceptance

PulseGuard is a research prototype, not a medical device. Initially test only off-body using an appropriately verified ECG simulator or bench source. Do not attach a person to this unverified circuit. USB power-bank operation does not establish electrical safety. Custom 18650/TP4056/MT3608 power circuitry is reserved for future development and is not part of this implementation.

| AD8232 breakout | Classic ESP32 30-pin board |
|---|---|
|3.3V|3V3|
|GND|GND|
|OUTPUT|GPIO36 / VP / ADC1 channel 0|
|LO+|GPIO34|
|LO−|GPIO35|
|SDN|Verify breakout schematic before leaving unconnected|

Verify board markings and continuity before powering. GPIO34–39 are input-only with no internal pull-up/down. ADC1 supports concurrent Wi-Fi; ADC2 is shared with Wi-Fi. Never apply a 5 V signal to the ADC input. Verify analog output stays in the configured ADC's documented usable range; 11 dB attenuation does not promise ideal rail-to-rail linearity.

The AD8232 reference IC has configurable gain/filter topology; generic breakouts differ in resistors, capacitors, SDN biasing and electrode connections. The nominal IC instrumentation-amplifier gain alone does not determine total module transfer function. Obtain the specific module schematic and component values.

## Exact bench calibration sequence

1. With power disconnected, verify wiring, supply polarity, SDN bias, and absence of shorts. Obtain source and measuring-equipment specifications.
2. Power through USB or independent power bank, off-body. Measure 3V3 and AD8232 REFOUT/output bias with a calibrated meter. Record meter uncertainty and board identifiers.
3. Independently calibrate ESP32 ADC using an accurate DC source and meter at multiple input voltages spanning the intended range. Record raw counts versus measured voltage, attenuation, temperature, eFuse calibration availability, fitted residuals and clipping limits. Never assume counts × 3.3/4095.
4. With a verified isolated ECG simulator or a suitable differential bench fixture, apply known input amplitudes at 1, 5, 10, 20 and 40 Hz. Respect differential/common-mode limits. Measure AD8232 output amplitude and offset on an oscilloscope. Derive the complete board gain/frequency response and uncertainty; never connect a grounded generator blindly across electrode inputs.
5. Test both lead-off outputs independently using the simulator fixture. Verify polarity and that raw data remains preserved alongside flags.
6. Record calibration version, input/output units, offset/gain, transfer response, instruments, date and uncertainty. Firmware preserves `adc_counts`. The shared `calibration.ts` maps measured raw-count/output-mV knots by piecewise interpolation, subtracts measured output bias and divides by measured complete module gain. Extrapolation is rejected. Enter the measured JSON in Advanced off-body bench calibration and explicitly attest the bench verification before starting a session; set firmware PG_CALIBRATION_VERSION to the identical version. The example numbers are not calibration. Hardware BPM remains unavailable without this verified mapping; hardware ML remains blocked independently until model training units are established.
7. Measure acquisition interval distribution and missed deadlines under Wi-Fi outages, TLS retries and sustained streaming. Validate actual sample rate, ADC behavior and power consumption physically; cloud compilation does not validate these.

Sources: [ESP32 datasheet](https://www.espressif.com/sites/default/files/documentation/esp32_datasheet_en.pdf), [AD8232 datasheet](https://www.analog.com/media/en/technical-documentation/data-sheets/ad8232.pdf), [ESP32 ADC](https://docs.espressif.com/projects/esp-idf/en/v4.4.7/esp32/api-reference/peripherals/adc.html). Check the actual breakout schematic separately.
