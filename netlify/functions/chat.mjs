// Website chat assistant for FOUND Studio. Answers visitors' questions from the site's own
// llms.txt and offers to book a call with Dan.
// Key lives in a Netlify environment variable only: ANTHROPIC_API_KEY.
// Optional: CLAUDE_MODEL (default claude-opus-5-5), CHAT_MESSAGES_PER_IP_PER_DAY (default 30),
// CHAT_MESSAGES_PER_DAY (site-wide cap, default 500).
import Anthropic from "@anthropic-ai/sdk";
import { getStore } from "@netlify/blobs";
import { createHash } from "node:crypto";

export const config = { path: "/api/chat" };

const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";
const PER_IP = Number(process.env.CHAT_MESSAGES_PER_IP_PER_DAY || 30);
const PER_DAY = Number(process.env.CHAT_MESSAGES_PER_DAY || 500);
const MAX_TURNS = 16;

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
const hash = (s, n = 24) => createHash("sha256").update(s).digest("hex").slice(0, n);

let siteFacts = null;
async function facts(req) {
  if (siteFacts) return siteFacts;
  try {
    const r = await fetch(new URL("/llms.txt", req.url));
    if (r.ok) siteFacts = (await r.text()).slice(0, 60000);
  } catch {}
  return siteFacts || "FOUND Studio builds lead generation websites for New Jersey service businesses.";
}

const RULES = `You are the question-and-answer assistant on befoundstudio.co, the website of FOUND Studio, a small marketing studio in Hackettstown, New Jersey, run by Dan Dougherty. Visitors are mostly owners of local service businesses (plumbers, HVAC, roofers, junk removal, dentists, contractors and so on).

How to answer:
- Each question stands on its own, like an FAQ: give one complete, useful answer. Don't ask the visitor questions back and don't make small talk.
- Be warm, plain-spoken and brief: two to five short sentences unless the question needs more. No jargon, no bullet-point walls.
- Answer only from the facts about FOUND Studio below and general, widely known marketing knowledge. If you don't know something (for example a specific price, availability or a detail not in the facts), say so and offer a call with Dan.
- Never quote specific prices for FOUND's work. You can say sites go live in one week, clients don't pay until the new site brings them their first phone call, and prices are usually below typical agencies because FOUND has little overhead.
- When a visitor wants to talk to someone, book a meeting, get a quote, or seems ready to move forward, offer a free 30-minute call with Dan and include the exact token [BOOK] on its own at the end of your reply. The website turns that token into a booking button. Don't use the token more than once per reply, and don't paste booking links yourself.
- Useful pages you can link to (full URLs): free lead audit https://befoundstudio.co/free-lead-audit/ , Google visibility checker https://befoundstudio.co/google-visibility-checker/ , services https://befoundstudio.co/services/ , answers https://befoundstudio.co/answers/ , about Dan https://befoundstudio.co/about/
- Don't ask for or accept passwords, payment details or other sensitive data. If a visitor shares contact details, thank them and suggest booking a call or using the enquiry form so a person sees it.
- Answer any question a business owner might reasonably ask here: FOUND Studio, websites, marketing, local SEO, Google Business Profile, reviews, AEO and AI search, advertising, and getting more calls and customers. Politely decline only things clearly unrelated to business or marketing.

Facts about FOUND Studio (from the website):
`;

export default async (req, context) => {
  if (req.method !== "POST") return json(405, { error: "POST only" });
  if (!process.env.ANTHROPIC_API_KEY) return json(503, { error: "Chat isn't switched on yet." });

  const host = new URL(req.url).host;
  const origin = req.headers.get("origin") || "";
  let originHost = host;
  try { if (origin) originHost = new URL(origin).host; } catch { originHost = ""; }
  if (originHost !== host) return json(403, { error: "Not allowed" });

  let body;
  try { body = await req.json(); } catch { return json(400, { error: "Bad request" }); }
  if (body.website_url) return json(200, { reply: "" }); // honeypot

  const raw = Array.isArray(body.messages) ? body.messages.slice(-MAX_TURNS) : [];
  const messages = raw
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }));
  while (messages.length && messages[0].role !== "user") messages.shift();
  if (!messages.length || messages[messages.length - 1].role !== "user") return json(400, { error: "Bad request" });

  const store = getStore({ name: "chat", consistency: "strong" });
  const day = new Date().toISOString().slice(0, 10);
  const ip = context.ip || req.headers.get("x-nf-client-connection-ip") || "unknown";
  const ipKey = `rate/${day}/${hash(ip + day)}`;
  const used = Number((await store.get(ipKey)) || 0);
  const total = Number((await store.get(`total/${day}`)) || 0);
  if (used >= PER_IP || total >= PER_DAY)
    return json(429, { error: "Chat is resting for today. Book a call with Dan instead, or use the enquiry form.", book: true });
  await store.set(ipKey, String(used + 1));
  await store.set(`total/${day}`, String(total + 1));

  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const msg = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 1200,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: [{ type: "text", text: RULES + (await facts(req)), cache_control: { type: "ephemeral" } }],
      messages,
    });
    if (msg.stop_reason === "refusal")
      return json(200, { reply: "I can't help with that one, but Dan can. Want to book a quick call?", book: true });
    let reply = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
    const book = reply.includes("[BOOK]");
    reply = reply.replace(/\s*\[BOOK\]\s*/g, " ").trim();
    return json(200, { reply, book });
  } catch (e) {
    console.error("chat failed", e?.status || "", e?.message || e);
    return json(502, { error: "Sorry, I couldn't answer just now. You can book a call with Dan instead.", book: true });
  }
};
