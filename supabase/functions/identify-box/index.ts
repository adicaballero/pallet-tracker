// identify-box: reads a photo of a box and says what's in it.
// Called by the Pallet Tracker app. Only signed-in users can call it (keep "Verify JWT" ON).
// Needs one secret: ANTHROPIC_API_KEY (Supabase > Edge Functions > Secrets).
// Optional secret: ANTHROPIC_MODEL (defaults to claude-haiku-5-5, the low-cost model).

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const PROMPT = `You are helping a small reseller log overstock and liquidation inventory.
The photo shows a product box, package, label or the item itself. Identify the product.
Read every printed word: product drawings, model numbers, SKUs, colors, sizes, weights and dimensions all help.
Give a short, plain listing-style name a buyer would search for, like "Gold Arched Full-Length Floor Mirror".
Estimate the typical NEW retail price range in US dollars for this kind of product, based on what similar items usually sell for.
Do not invent a brand. If no brand is printed, use null.
Be honest about confidence: "high" only if the product type and key details are clearly printed.
Always answer with the report_product tool.`;

const TOOL = {
  name: "report_product",
  description: "Report what product is in the photo.",
  input_schema: {
    type: "object",
    properties: {
      name: { type: "string", description: "Short listing-style product name" },
      brand: { type: ["string", "null"], description: "Brand if printed, else null" },
      category: { type: "string", description: "e.g. Home decor, Fitness, Kitchen, Furniture" },
      details: { type: "string", description: "One line: color, size, dimensions, weight, model or other key specs read from the box" },
      retail_low: { type: ["number", "null"], description: "Low end of typical new retail price, USD" },
      retail_high: { type: ["number", "null"], description: "High end of typical new retail price, USD" },
      confidence: { type: "string", enum: ["high", "medium", "low"] },
      codes_seen: { type: "array", items: { type: "string" }, description: "SKUs, model numbers or barcode numbers printed on the box" },
    },
    required: ["name", "category", "details", "confidence"],
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  // Only signed-in Pallet Tracker users may use this (it costs money per call).
  const auth = req.headers.get("Authorization") || "";
  const sbUrl = Deno.env.get("SUPABASE_URL"), anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!auth.startsWith("Bearer ") || !sbUrl || !anon) return json({ error: "signed_out" }, 401);
  const who = await fetch(sbUrl + "/auth/v1/user", { headers: { Authorization: auth, apikey: anon } });
  if (!who.ok) return json({ error: "signed_out" }, 401);

  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) return json({ error: "no_key" }, 500);

  let image = "", mediaType = "image/jpeg";
  try {
    const b = await req.json();
    image = String(b.image || "");
    if (b.media_type === "image/png" || b.media_type === "image/webp") mediaType = b.media_type;
  } catch (_) { /* bad body */ }
  if (!image || image.length > 3_000_000) return json({ error: "bad_image" }, 400);

  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: Deno.env.get("ANTHROPIC_MODEL") || "claude-haiku-5-5",
      max_tokens: 700,
      tools: [TOOL],
      tool_choice: { type: "tool", name: "report_product" },
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: image } },
          { type: "text", text: PROMPT },
        ],
      }],
    }),
  });
  if (!r.ok) {
    const detail = (await r.text()).slice(0, 300);
    return json({ error: r.status === 401 ? "bad_key" : r.status === 429 ? "busy" : "ai_error", status: r.status, detail }, 502);
  }
  const out = await r.json();
  const use = (out.content || []).find((c: { type: string }) => c.type === "tool_use");
  if (!use) return json({ error: "no_answer" }, 502);
  return json({ ok: true, product: use.input });
});
