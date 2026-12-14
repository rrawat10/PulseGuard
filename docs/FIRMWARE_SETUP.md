# Firmware setup

Canonical source: `firmware/PulseGuard`. The old root sketch deliberately fails compilation to prevent accidental flashing.

Pinned build: PlatformIO Core 6.1.18; espressif32 platform 6.9.0; classic `esp32dev`; platform's Arduino ESP32 framework 2.0.17 (ESP-IDF 4.4 family). Do not substitute an ESP32-C3/S3 target.

Windows PowerShell:

```powershell
py -m venv .venv-pio
.\.venv-pio\Scripts\python -m pip install platformio==6.1.18
.\.venv-pio\Scripts\pio run -d firmware
Copy-Item firmware\PulseGuard\secrets.example.h firmware\PulseGuard\secrets.h
# Edit secrets.h, then build again
.\.venv-pio\Scripts\pio run -d firmware -e esp32-cloud -t upload --upload-port COM3
.\.venv-pio\Scripts\pio device monitor --port COM3 --baud 115200
```

Replace COM3 with the actual serial port; use a data-capable micro-USB cable. Hold BOOT during initial connection if automatic bootloader entry fails. Never flash while attached to a person. For Arduino Serial Plotter use 115200 baud and add explicit numeric-only logging in serial mode; default output is labeled diagnostics rather than a false ECG plot.

## Modes and configuration

`PG_MODE` in config.h (or a compiler define): 0 sensor + serial diagnostics (default); 1 sensor + HTTPS; 2 explicitly labeled synthetic replay + HTTPS. Mode 2 is synthetic bench replay, not the dataset replay client; use the repository's development replay client for PTB-XL packets. Backend must isolate replay and suppress external notifications. The firmware never invokes notification endpoints.

Register a device and start an owned session in the frontend. Configure UUID device/session identifiers and the one-time device secret in ignored secrets.h. A session must be open and correspond to the selected hardware/replay source. Change session ID after reboot; do not reuse sample indices in an existing session. Configure SSID/password, HTTPS ingestion URL and an appropriate PEM root CA. Empty CA/secret fails closed. No service-role key belongs on the ESP32. NTP synchronizes time before certificate validation. Provisioning and CA trust updates remain a local configuration step.

## Acquisition and transport

An esp_timer task-dispatch callback wakes a core-1 priority-4 acquisition task every 2 ms. ADC reads occur in that task, never in an ISR/callback. Missed nominal time slots produce a timestamp gap and cumulative missed-deadline count; readings are never duplicated to catch up. Each packet preserves all 500 raw samples, individual monotonic timestamps, lead-off bitmask (bit0 LO+, bit1 LO−), nominal rate, index, sequence, source, calibration and diagnostics. The backend rejects or marks invalid timing gaps. This is a target cadence, not a measured hardware achievement.

Core-0 transport task serializes/uploads independently. A preallocated eight-chunk queue occupies approximately 44 KiB (compiler struct padding applies), plus acquisition/transport chunks and task stacks. Network serialization allocates only on transport task. Maximum queued retention is about eight seconds plus one in-flight packet. Full queue drops the newest complete chunk and increments buffer_overflows; indices/sequence expose dropped chunks. No flash retention. An immutable in-flight body is retried with 1–30 second exponential backoff. HTTP responses 2xx acknowledge; all other responses retain the packet. Permanent 4xx requires correcting credentials/session/config and rebooting into a new session. A stalled packet therefore intentionally bounds RAM while losing subsequent data visibly.

Current firmware initializes the supported esp_adc_cal characterization API and reports eFuse-versus-default-Vref calibration. The helper converts an existing raw count to ADC-input millivolts without taking a second sample; default 1100mV Vref is provisional. It does not establish module input-referred amplitude. Packets use ADC counts and default to an unverified calibration label. Configure a bench-verified server-side LUT and matching version before using physical amplitude for measurements or model input. The server independently applies its model eligibility gates. GPIO36 uses ADC1, 12-bit raw conversion, 11 dB attenuation; no ideal voltage conversion.

Continuous ADC DMA was rejected for direct 500 Hz: classic ESP32 IDF hardware capability specifies minimum 20 kHz. Oversampling would require an anti-alias/decimation design. esp_timer software scheduling is simpler; physical jitter under load remains an acceptance test. See [official esp_timer](https://docs.espressif.com/projects/esp-idf/en/v4.4.7/esp32/api-reference/system/esp_timer.html) and [ESP32 capabilities](https://github.com/espressif/esp-idf/blob/v5.1.4/components/soc/esp32/include/soc/soc_caps.h).

## Limitations

Cloud compilation validates APIs and linking only. Actual jitter, scheduler contention, watchdog behavior under real networking, calibration, lead-off electrical behavior and recovery after long outages require off-body hardware validation. Synthetic replay tests protocol behavior, not ADC performance. Host timing tests and a 24-hour bounded-queue scheduling model are supplied in firmware/tests. The model verifies policy under slow transport, not real FreeRTOS scheduling or physical timing.

Build all modes with `pio run -d firmware`. To upload one mode, specify `-e esp32dev` (serial), `-e esp32-cloud` (sensor cloud), or `-e esp32-replay` (synthetic cloud). For example, PowerShell: `.\.venv-pio\Scripts\pio run -d firmware -e esp32-cloud -t upload --upload-port COM3`. Do not try to upload every environment consecutively.

Host validation (Linux with C++ compiler):

```sh
g++ -std=c++11 firmware/tests/timing.cpp -o /tmp/pulseguard-timing
/tmp/pulseguard-timing
python firmware/tests/buffer_model.py
```

The simulated 24-hour transport tests retain at most nine chunks (eight queued plus one in flight). At 1-second upload latency: zero drops; 5 seconds: 69,112 drops; 30 seconds: 83,512; 120 seconds: 85,672. Slower-than-acquisition transport necessarily loses data after capacity is exhausted. Conservation assertions account for every produced chunk. These are deterministic model results, not physical throughput measurements. Backend validation rejects counter changes within a window, timing gaps and missing chunk indices; stable cumulative totals permit subsequent complete contiguous windows to recover without concealing prior losses.

Cloud validation on 2026-12-14: all three final environments compiled and linked successfully. Static RAM / flash: serial 76,976 / 271,897 bytes; cloud 100,508 / 742,693 bytes; replay 100,504 / 741,661 bytes. The final calibration-version rebuild results are recorded below. Runtime heap/TLS peak usage remains physically unmeasured. Both host tests passed. Cloud command used `PLATFORMIO_CORE_DIR=/workspace/.platformio /workspace/pio-venv/bin/pio run -d firmware` because the Cloud home directory is read-only; this environment setting is unnecessary on a normal writable Windows profile.

Set `PG_CALIBRATION_VERSION` in ignored secrets.h to the exact active session `calibration.version` only after off-body verification and server-side bench LUT configuration. Default is `unverified`. Packets still carry raw ADC counts; the configured backend conversion establishes calibrated units. Changing this label alone never establishes calibration. Use a short version identifier containing letters, digits, underscores or hyphens.

After making the calibration version configurable, a fresh full official-toolchain rebuild again passed all three environments (serial 49.971 s, cloud 29.580 s, replay 22.970 s; total 102.521 s including installation). Earlier disk-exhaustion installation attempts were resolved by deleting task-owned development infrastructure/caches; they were not firmware compilation failures.
