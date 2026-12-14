// Retired: use owner-scoped Realtime and the versioned ingest-ecg protocol.
Deno.serve((request) => new Response(
  request.method === "OPTIONS" ? null : JSON.stringify({
    error: "This legacy endpoint is retired. Use device registration, ingest-ecg and authenticated Realtime.",
  }),
  { status: request.method === "OPTIONS" ? 204 : 410, headers: {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  } },
));
