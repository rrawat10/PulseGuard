// External notifications are deferred. This endpoint has no provider or database side effects.
Deno.serve((request) => new Response(
  request.method === "OPTIONS" ? null : JSON.stringify({
    error: "Notifications are not supported. Contacts are not automatically notified. Use direct manual calling for help.",
  }),
  { status: request.method === "OPTIONS" ? 204 : 410, headers: {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  } },
));
