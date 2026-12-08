// AI Visibility Checker: compares Google's local results with one AI assistant's answer.
// Keys live in Netlify environment variables only: GOOGLE_PLACES_API_KEY, ANTHROPIC_API_KEY.
// Optional: CLAUDE_MODEL (default claude-opus-5-5), CHECKS_PER_IP_PER_DAY (default 3),
// CHECKS_PER_DAY (site-wide cap, default 100).
import Anthropic from "@anthropic-ai/sdk";
import { getStore } from "@netlify/blobs";
import { createHash } from "node:crypto";

export const config = { path: "/api/ai-visibility" };

const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";
const PER_IP = Number(process.env.CHECKS_PER_IP_PER_DAY || 3);
const PER_DAY = Number(process.env.CHECKS_PER_DAY || 100);
const CACHE_HOURS = 24;

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

const clean = (s, max) => String(s || "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

// Loose name normalisation so "Smith Plumbing & Heating LLC" matches "Smith Plumbing and Heating".
const norm = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\b(llc|inc|co|corp|company|the|nj|of)\b/g, " ")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export function sameBusiness(a, b) {
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  if (x === y || x.includes(y) || y.includes(x)) return true;
  const xs = new Set(x.split(" ").filter((w) => w.length > 2));
  const ys = y.split(" ").filter((w) => w.length > 2);
  if (!xs.size || !ys.length) return false;
  const hit = ys.filter((w) => xs.has(w)).length;
  return hit / Math.max(xs.size, ys.length) >= 0.67;
}

async function googlePlaces(query) {
  const r = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "X-Goog-Api-Key": process.env.GOOGLE_PLACES_API_KEY,
      "X-Goog-FieldMask":
        "places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.websiteUri,places.googleMapsUri",
    },
    body: JSON.stringify({ textQuery: query, pageSize: 10, languageCode: "en", regionCode: "US" }),
  });
  if (!r.ok) throw new Error(`places ${r.status}`);
  const data = await r.json();
  return (data.places || []).map((p, i) => ({
    rank: i + 1,
    name: p.displayName?.text || "",
    address: p.formattedAddress || "",
    rating: p.rating ?? null,
    reviews: p.userRatingCount ?? 0,
    website: p.websiteUri || null,
    maps: p.googleMapsUri || null,
  }));
}

async function askClaude(trade, town) {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const prompt =
    `I'm a homeowner in ${town}, New Jersey and I need a ${trade}. ` +
    `Who would you recommend I call? Give me your top picks (up to 5 local businesses) with one short reason each.\n\n` +
    `After your answer, on the last line, output exactly: PICKS: followed by a JSON array of the business names you recommended, in order. Example: PICKS: ["A Plumbing", "B Plumbing"]`;
  const msg = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low" },
    tools: [
      {
        type: "web_search_20260318",
        name: "web_search",
        max_uses: 3,
        user_location: { type: "approximate", city: town, region: "New Jersey", country: "US", timezone: "America/New_York" },
      },
    ],
    messages: [{ role: "user", content: prompt }],
  });
  if (msg.stop_reason === "refusal") return { answer: "", picks: [], model: msg.model };
  const text = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
  let picks = [];
  const m = text.match(/PICKS:\s*(\[[\s\S]*?\])\s*$/);
  if (m) {
    try {
      picks = JSON.parse(m[1]).map((s) => clean(s, 120)).filter(Boolean).slice(0, 5);
    } catch {}
  }
  const answer = text.replace(/PICKS:\s*\[[\s\S]*?\]\s*$/, "").trim().slice(0, 3000);
  return { answer, picks, model: msg.model };
}

export default async (req, context) => {
  if (req.method !== "POST") return json(405, { error: "POST only" });
  if (!process.env.GOOGLE_PLACES_API_KEY || !process.env.ANTHROPIC_API_KEY)
    return json(503, { error: "The checker isn't switched on yet. Please request a free lead audit instead." });

  // Same-site requests only; stops other sites from spending our API budget.
  const origin = req.headers.get("origin") || "";
  const host = new URL(req.url).host;
  let originHost = host;
  try { if (origin) originHost = new URL(origin).host; } catch { originHost = ""; }
  if (originHost !== host) return json(403, { error: "Not allowed" });

  let body;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "Bad request" });
  }
  if (body.website_url) return json(200, { ok: true }); // honeypot: bots fill every field
  const business = clean(body.business, 80);
  const trade = clean(body.trade, 60);
  const town = clean(body.town, 60).replace(/,?\s*(nj|new jersey)$/i, "");
  if (!trade || !town) return json(400, { error: "Enter your trade and your town." });

  const store = getStore({ name: "ai-visibility", consistency: "strong" });
  const day = new Date().toISOString().slice(0, 10);
  const key = createHash("sha256").update(`${trade}|${town}`.toLowerCase()).digest("hex").slice(0, 32);

  // Cached snapshots are free to serve and don't count toward limits.
  let snap = await store.get(`cache/${key}`, { type: "json" });
  if (snap && Date.now() - snap.at > CACHE_HOURS * 3600e3) snap = null;

  if (!snap) {
    const ip = context.ip || req.headers.get("x-nf-client-connection-ip") || "unknown";
    const ipKey = `rate/${day}/${createHash("sha256").update(ip + day).digest("hex").slice(0, 24)}`;
    const used = Number((await store.get(ipKey)) || 0);
    if (used >= PER_IP)
      return json(429, { error: `You've used today's ${PER_IP} free checks. Request a free lead audit and a person will run a deeper one for you.` });
    const total = Number((await store.get(`total/${day}`)) || 0);
    if (total >= PER_DAY)
      return json(429, { error: "The checker is at its daily limit. Request a free lead audit and we'll run it for you by hand." });
    await store.set(ipKey, String(used + 1));
    await store.set(`total/${day}`, String(total + 1));

    const query = `${trade} in ${town}, NJ`;
    try {
      const [places, ai] = await Promise.all([googlePlaces(query), askClaude(trade, town)]);
      snap = { at: Date.now(), query, places, ai };
      await store.setJSON(`cache/${key}`, snap);
    } catch (e) {
      console.error("ai-visibility failed", e?.message || e);
      return json(502, { error: "We couldn't finish the check just now. Please try again in a minute." });
    }
  }

  const googleRank = business ? snap.places.find((p) => sameBusiness(p.name, business))?.rank ?? null : null;
  const aiIndex = business ? snap.ai.picks.findIndex((p) => sameBusiness(p, business)) : -1;
  const aiMention = aiIndex >= 0;
  const mentionedInText = business ? norm(snap.ai.answer).includes(norm(business)) : false;

  return json(200, {
    query: snap.query,
    checkedAt: new Date(snap.at).toISOString(),
    business: business || null,
    google: { results: snap.places, rank: googleRank },
    ai: {
      assistant: "Claude (Anthropic)",
      answer: snap.ai.answer,
      picks: snap.ai.picks,
      rank: aiIndex >= 0 ? aiIndex + 1 : null,
      mentioned: aiMention || mentionedInText,
    },
  });
};
