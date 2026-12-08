// Google Visibility Checker: runs up to 3 Google business searches (one per service line
// or phrase) in the visitor's town and reports where their business ranks in each.
// Key lives in a Netlify environment variable only: GOOGLE_PLACES_API_KEY.
// Optional: CHECKS_PER_IP_PER_DAY (default 3), CHECKS_PER_DAY (site-wide cap, default 100).
import { getStore } from "@netlify/blobs";
import { createHash } from "node:crypto";

export const config = { path: "/api/google-visibility" };

const PER_IP = Number(process.env.CHECKS_PER_IP_PER_DAY || 3);
const PER_DAY = Number(process.env.CHECKS_PER_DAY || 100);
const CACHE_HOURS = 24;

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

const clean = (s, max) => String(s || "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const hash = (s, n = 32) => createHash("sha256").update(s).digest("hex").slice(0, n);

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
      "X-Goog-FieldMask": "places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.googleMapsUri",
    },
    body: JSON.stringify({ textQuery: query, pageSize: 20, languageCode: "en", regionCode: "US" }),
  });
  if (!r.ok) throw new Error(`places ${r.status} ${await r.text().catch(() => "")}`.slice(0, 300));
  const data = await r.json();
  return (data.places || []).map((p, i) => ({
    rank: i + 1,
    name: p.displayName?.text || "",
    address: p.formattedAddress || "",
    rating: p.rating ?? null,
    reviews: p.userRatingCount ?? 0,
    maps: p.googleMapsUri || null,
  }));
}

export default async (req, context) => {
  if (req.method !== "POST") return json(405, { error: "POST only" });
  if (!process.env.GOOGLE_PLACES_API_KEY)
    return json(503, { error: "The checker isn't switched on yet. Please request a free lead audit instead." });

  // Same-site requests only; stops other sites from spending the API budget.
  const host = new URL(req.url).host;
  const origin = req.headers.get("origin") || "";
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
  const town = clean(body.town, 60).replace(/,?\s*(nj|new jersey)$/i, "");
  const raw = Array.isArray(body.keywords) ? body.keywords : [];
  const keywords = [...new Set(raw.map((k) => clean(k, 60)).filter(Boolean).map((k) => k.toLowerCase()))].slice(0, 3);
  if (!business || !town || !keywords.length)
    return json(400, { error: "Enter your business name, your town and at least one service." });

  const store = getStore({ name: "google-visibility", consistency: "strong" });
  const day = new Date().toISOString().slice(0, 10);

  // Load any searches already cached in the last 24 hours; they're free and don't count.
  const searches = await Promise.all(
    keywords.map(async (kw) => {
      const query = `${kw} in ${town}, NJ`;
      const key = `cache/${hash(query.toLowerCase())}`;
      let snap = await store.get(key, { type: "json" });
      if (snap && Date.now() - snap.at > CACHE_HOURS * 3600e3) snap = null;
      return { keyword: kw, query, key, snap };
    })
  );

  if (searches.some((s) => !s.snap)) {
    const ip = context.ip || req.headers.get("x-nf-client-connection-ip") || "unknown";
    const ipKey = `rate/${day}/${hash(ip + day, 24)}`;
    const used = Number((await store.get(ipKey)) || 0);
    if (used >= PER_IP)
      return json(429, { error: `You've used today's ${PER_IP} free checks. Request a free lead audit and a person will run a deeper one for you.` });
    const total = Number((await store.get(`total/${day}`)) || 0);
    if (total >= PER_DAY)
      return json(429, { error: "The checker is at its daily limit. Request a free lead audit and we'll run it for you by hand." });
    await store.set(ipKey, String(used + 1));
    await store.set(`total/${day}`, String(total + 1));

    try {
      await Promise.all(
        searches
          .filter((s) => !s.snap)
          .map(async (s) => {
            s.snap = { at: Date.now(), places: await googlePlaces(s.query) };
            await store.setJSON(s.key, s.snap);
          })
      );
    } catch (e) {
      console.error("google-visibility failed", e?.message || e);
      return json(502, { error: "We couldn't finish the check just now. Please try again in a minute." });
    }
  }

  return json(200, {
    business,
    town,
    checkedAt: new Date(Math.min(...searches.map((s) => s.snap.at))).toISOString(),
    searches: searches.map((s) => {
      const places = s.snap.places;
      const you = places.find((p) => sameBusiness(p.name, business)) || null;
      return { keyword: s.keyword, query: s.query, rank: you ? you.rank : null, of: places.length, you, top: places.slice(0, 5) };
    }),
  });
};
