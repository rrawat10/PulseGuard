#pragma once
#define PG_WIFI_SSID ""
#define PG_WIFI_PASSWORD ""
#define PG_INGEST_URL "https://YOUR_PROJECT.supabase.co/functions/v1/ingest-ecg"
#define PG_DEVICE_ID "REGISTERED_UUID"
#define PG_SESSION_ID "STARTED_SESSION_UUID"
#define PG_DEVICE_SECRET ""
// PEM root CA for the endpoint's certificate chain. Empty disables streaming.
#define PG_ROOT_CA ""

// Must match the active session calibration.version after verified bench LUT setup.
#define PG_CALIBRATION_VERSION "unverified"
