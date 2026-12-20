// search-code: Googles a factory/seller code (via Serper) to find store listings that mention it.
// Called by the Pallet Tracker app. Only signed-in users can call it.
// Uses the same SERPER_API_KEY secret as find-photo. 1 Serper credit per search.

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const norm = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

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

  let code = "";
  try { code = String((await req.json()).code || "").trim().slice(0, 60); } catch (_) { /* bad body */ }
  if (norm(code).length < 5) return json({ error: "bad_query" }, 400);

  const r = await fetch("https://google.serper.dev/search", {
    method: "POST",
    headers: { "X-API-KEY": key, "Content-Type": "application/json" },
    body: JSON.stringify({ q: `"${code}"`, gl: "us", hl: "en", num: 10 }),
  });
  if (!r.ok) return json({ error: r.status === 401 || r.status === 403 ? "bad_key" : r.status === 429 ? "busy" : "search_error", status: r.status }, 502);

  const data = await r.json();
  const want = norm(code);
  const results = (data.organic || [])
    .map((o: Record<string, unknown>) => {
      const title = String(o.title || ""), snippet = String(o.snippet || ""), link = String(o.link || "");
      let site = "";
      try { site = new URL(link).hostname.replace(/^www\./, ""); } catch (_) { /* bad link */ }
      return {
        title: title.slice(0, 200),
        snippet: snippet.slice(0, 240),
        link: link.startsWith("https://") ? link : "",
        site,
        match: norm(title + " " + snippet + " " + link).includes(want),
      };
    })
    .filter((x: { title: string }) => x.title)
    .sort((a: { match: boolean }, b: { match: boolean }) => Number(b.match) - Number(a.match))
    .slice(0, 6);
  return json({ ok: true, results });
});
