// Backup route for barcode lookups. Only needed if the app says
// "Couldn't reach the lookup service" for every scan.
// Supabase > Edge Functions > Deploy a new function > Via Editor.
// Name it exactly: upc-lookup. Paste this file. Keep "Verify JWT" ON so only you two can call it.

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  let upc = "";
  try { upc = String((await req.json()).upc || "").trim(); } catch (_) { /* bad body */ }
  if (!/^\d{8,14}$/.test(upc)) {
    return new Response(JSON.stringify({ code: "INVALID_UPC", items: [] }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });
  }
  const r = await fetch("https://api.upcitemdb.com/prod/trial/lookup?upc=" + upc, { headers: { Accept: "application/json" } });
  const body = await r.text();
  return new Response(body, { status: r.status, headers: { ...cors, "Content-Type": "application/json" } });
});
