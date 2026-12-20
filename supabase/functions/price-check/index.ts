// price-check: looks up current Google Shopping prices for a product name (via Serper).
// Called by the Pallet Tracker app. Only signed-in users can call it.
// Uses the same SERPER_API_KEY secret as find-photo. 1 Serper credit per check.

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const parsePrice = (v: unknown) => {
  const m = String(v ?? "").replace(/,/g, "").match(/(\d+(?:\.\d{1,2})?)/);
  const n = m ? parseFloat(m[1]) : NaN;
  return n > 0 && n < 100000 ? n : NaN;
};
const pct = (sorted: number[], p: number) => {
  const i = (sorted.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
};
const round2 = (n: number) => Math.round(n * 100) / 100;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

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

  const r = await fetch("https://google.serper.dev/shopping", {
    method: "POST",
    headers: { "X-API-KEY": key, "Content-Type": "application/json" },
    body: JSON.stringify({ q, gl: "us", hl: "en", num: 20 }),
  });
  if (!r.ok) return json({ error: r.status === 401 || r.status === 403 ? "bad_key" : r.status === 429 ? "busy" : "search_error", status: r.status }, 502);

  const data = await r.json();
  const offers = (data.shopping || [])
    .map((s: Record<string, unknown>) => ({
      title: String(s.title || "").slice(0, 160),
      store: String(s.source || "").slice(0, 60),
      price: parsePrice(s.price),
      link: typeof s.link === "string" && s.link.startsWith("https://") ? s.link : "",
    }))
    .filter((o: { price: number }) => !isNaN(o.price));

  if (offers.length === 0) return json({ ok: true, count: 0 });

  // Drop outliers (accessories, bundles, used parts): keep prices within 1/3x to 3x of the median.
  const all = offers.map((o: { price: number }) => o.price).sort((a: number, b: number) => a - b);
  const med0 = pct(all, 0.5);
  const kept = offers.filter((o: { price: number }) => o.price >= med0 / 3 && o.price <= med0 * 3);
  const prices = kept.map((o: { price: number }) => o.price).sort((a: number, b: number) => a - b);

  return json({
    ok: true,
    count: prices.length,
    low: round2(pct(prices, 0.25)),     // typical low end
    high: round2(pct(prices, 0.75)),    // typical high end
    median: round2(pct(prices, 0.5)),
    min: round2(prices[0]),
    max: round2(prices[prices.length - 1]),
    offers: kept.sort((a: { price: number }, b: { price: number }) => a.price - b.price).slice(0, 5),
  });
});
