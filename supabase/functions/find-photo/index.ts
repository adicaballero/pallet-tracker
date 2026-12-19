// find-photo: searches Google Images (via Serper) for stock photos of a product.
// Called by the Pallet Tracker app. Only signed-in users can call it.
// Needs one secret: SERPER_API_KEY (Supabase > Edge Functions > Secrets), from serper.dev.

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  // Only signed-in Pallet Tracker users (each search uses a paid credit).
  const auth = req.headers.get("Authorization") || "";
  const sbUrl = Deno.env.get("SUPABASE_URL"), anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!auth.startsWith("Bearer ") || !sbUrl || !anon) return json({ error: "signed_out" }, 401);
  const who = await fetch(sbUrl + "/auth/v1/user", { headers: { Authorization: auth, apikey: anon } });
  if (!who.ok) return json({ error: "signed_out" }, 401);

  const key = Deno.env.get("SERPER_API_KEY");
  if (!key) return json({ error: "no_key" }, 500);

  let q = "";
  try { q = String((await req.json()).q || "").trim().slice(0, 150); } catch (_) { /* bad body */ }
  if (q.length < 3) return json({ error: "bad_query" }, 400);

  const r = await fetch("https://google.serper.dev/images", {
    method: "POST",
    headers: { "X-API-KEY": key, "Content-Type": "application/json" },
    body: JSON.stringify({ q, gl: "us", hl: "en", num: 10 }),
  });
  if (!r.ok) return json({ error: r.status === 401 || r.status === 403 ? "bad_key" : r.status === 429 ? "busy" : "search_error", status: r.status }, 502);

  const data = await r.json();
  const https = (u: unknown) => typeof u === "string" && u.startsWith("https://") ? u : "";
  const photos = (data.images || [])
    .map((i: Record<string, unknown>) => ({
      url: https(i.imageUrl),
      thumb: https(i.thumbnailUrl),
      title: String(i.title || "").slice(0, 120),
      site: String(i.domain || i.source || "").slice(0, 60),
      w: Number(i.imageWidth) || 0,
      h: Number(i.imageHeight) || 0,
    }))
    .filter((p: { url: string; thumb: string }) => p.url && p.thumb)
    .slice(0, 8);
  return json({ ok: true, photos });
});
