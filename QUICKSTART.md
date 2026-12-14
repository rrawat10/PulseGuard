# PulseGuard quickstart (Windows PowerShell)

Research prototype; use an off-body simulator/bench source only. Do not attach a person to an unverified DIY circuit. Start with USB/power-bank supply; no custom battery circuit.

1. Pull the feature branch and install frontend dependencies:
   ```powershell
   git clone https://github.com/rrawat10/PulseGuard.git
   cd PulseGuard
   git checkout feat/pulseguard-end-to-end-monitoring
   npm ci
   Copy-Item .env.example .env.local
   ```
   Set the URL and publishable key for an **isolated development Supabase project**. Never put a service-role key in Vite or firmware.
2. Follow [Supabase deployment](docs/SUPABASE_DEPLOYMENT.md): apply migrations, set server secrets, deploy current functions and retire old deployed functions. Configure the durable processing schedule. Do not point replay tests at production.
3. `npm run dev -- --port 3000`. Register/sign in; Settings → Register device. Copy the once-only device secret. Choose Hardware and start a session; copy both UUIDs.
4. Install Python 3.12, then:
   ```powershell
   py -m pip install platformio==6.1.18
   Copy-Item firmware/PulseGuard/secrets.example.h firmware/PulseGuard/secrets.h
   ```
   Configure Wi-Fi, device/session UUIDs, device secret, HTTPS ingest URL and trusted CA PEM. Do not disable certificate verification. See [firmware setup](docs/FIRMWARE_SETUP.md).
5. Build/flash/monitor (replace COM5):
   ```powershell
   py -m platformio run -d firmware -e esp32-cloud
   py -m platformio run -d firmware -e esp32-cloud --target upload --upload-port COM5
   py -m platformio device monitor --baud 115200 --port COM5
   ```
   A fresh firmware restart requires a **new session UUID** because sample numbering starts at zero. Stop old session first.
6. Live pulse → Live Device → select the device. Raw ADC counts stream before amplitude calibration. Unverified amplitude yields unavailable BPM/model. Complete the off-body LUT/gain calibration in [hardware setup](docs/HARDWARE_SETUP.md) before enabling measurement conversion. Hardware ML remains blocked until training-unit provenance is established.
7. ECG Analysis retains all five PTB-XL examples and CSV/TXT uploads. Uploads must be 5,000 Lead I **mV** samples at 500 Hz; confirm units. Replay is explicitly recorded data and never contributes to personal hardware statistics.

`npm run preflight` checks tools/local file presence without revealing secrets. `npm run typecheck`, `npm run lint`, `npm run build`; Deno 2.2.12: `deno test --allow-env --allow-read tests/`. See [testing](docs/TESTING.md) and [status](docs/IMPLEMENTATION_STATUS.md) for measured results and pending work. Contacts support direct calls only; no automatic notifications or voice services are active.
