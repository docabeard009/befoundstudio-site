// Booking for FOUND Studio: shows open 30-minute times from Dan's Google Calendar and puts the
// booked call straight onto that calendar.
//
// Netlify environment variables:
//   GOOGLE_SERVICE_ACCOUNT_JSON  the whole JSON key file of a Google Cloud service account (secret)
//   BOOKING_CALENDAR_ID          calendar to read and write (default studioleadsnj@gmail.com).
//                                Share it with the service account's email: "Make changes to events".
// Optional: BOOKING_TZ (America/New_York), BOOKING_DAYS (1,2,3,4,5 = Mon-Fri),
//   BOOKING_START (09:00), BOOKING_END (11:00), BOOKING_MINUTES (30),
//   BOOKING_NOTICE_HOURS (4), BOOKING_WINDOW_DAYS (30), BOOKINGS_PER_IP_PER_DAY (3).
import { getStore } from "@netlify/blobs";
import { createHash, createSign } from "node:crypto";

export const config = { path: "/api/booking" };

const env = (k, d) => process.env[k] || d;
const TZ = env("BOOKING_TZ", "America/New_York");
const CAL = env("BOOKING_CALENDAR_ID", "studioleadsnj@gmail.com");
const DAYS = env("BOOKING_DAYS", "1,2,3,4,5").split(",").map(Number);
const START = env("BOOKING_START", "09:00");
const END = env("BOOKING_END", "11:00");
const MIN = Number(env("BOOKING_MINUTES", 30));
const NOTICE_H = Number(env("BOOKING_NOTICE_HOURS", 4));
const WINDOW_D = Number(env("BOOKING_WINDOW_DAYS", 30));
const PER_IP = Number(env("BOOKINGS_PER_IP_PER_DAY", 3));

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const hash = (s) => createHash("sha256").update(s).digest("hex").slice(0, 24);
const b64u = (b) => Buffer.from(b).toString("base64url");

// ---- Google auth (service account, no extra dependencies) ----
let token = null;
async function accessToken() {
  if (token && token.exp > Date.now() + 60e3) return token.value;
  let sa;
  try { sa = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON.trim()); }
  catch { throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON must be the whole contents of the service account .json key file"); }
  if (!sa.client_email || !sa.private_key) throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON is missing client_email or private_key");
  sa.private_key = sa.private_key.replace(/\\n/g, "\n");
  const now = Math.floor(Date.now() / 1000);
  const claims = { iss: sa.client_email, scope: "https://www.googleapis.com/auth/calendar", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 };
  const unsigned = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." + b64u(JSON.stringify(claims));
  const sig = createSign("RSA-SHA256").update(unsigned).sign(sa.private_key, "base64url");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: unsigned + "." + sig }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("google auth " + r.status + " " + (j.error || ""));
  token = { value: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return token.value;
}
async function gcal(path, init = {}) {
  const r = await fetch("https://www.googleapis.com/calendar/v3" + path, {
    ...init,
    headers: { authorization: "Bearer " + (await accessToken()), "content-type": "application/json" },
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("google calendar " + r.status + " " + JSON.stringify(j.error || {}).slice(0, 300));
  return j;
}

// ---- Time zone helpers ----
const parts = (d) => Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short" }).formatToParts(d).map((p) => [p.type, p.value]));
// Wall-clock time in TZ -> Date (UTC)
function zoned(y, m, d, hh, mm) {
  let t = Date.UTC(y, m - 1, d, hh, mm);
  for (let i = 0; i < 2; i++) {
    const p = parts(new Date(t));
    const shown = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
    t += Date.UTC(y, m - 1, d, hh, mm) - shown;
  }
  return new Date(t);
}
const WD = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function candidateSlots(now = new Date()) {
  const [sh, sm] = START.split(":").map(Number), [eh, em] = END.split(":").map(Number);
  const earliest = now.getTime() + NOTICE_H * 3600e3, out = [];
  for (let i = 0; i <= WINDOW_D; i++) {
    const p = parts(new Date(now.getTime() + i * 864e5));
    if (!DAYS.includes(WD[p.weekday])) continue;
    for (let mins = sh * 60 + sm; mins + MIN <= eh * 60 + em; mins += MIN) {
      const s = zoned(+p.year, +p.month, +p.day, Math.floor(mins / 60), mins % 60);
      if (s.getTime() >= earliest) out.push(s);
    }
  }
  // de-dupe (DST edge) and sort
  return [...new Map(out.map((d) => [d.getTime(), d])).values()].sort((a, b) => a - b);
}

async function openSlots() {
  const slots = candidateSlots();
  if (!slots.length) return [];
  const fb = await gcal("/freeBusy", {
    method: "POST",
    body: JSON.stringify({ timeMin: slots[0].toISOString(), timeMax: new Date(slots.at(-1).getTime() + MIN * 60e3).toISOString(), timeZone: TZ, items: [{ id: CAL }] }),
  });
  const cal = fb.calendars?.[CAL] || {};
  if (cal.errors?.length) throw new Error("freeBusy " + JSON.stringify(cal.errors));
  const busy = (cal.busy || []).map((b) => [Date.parse(b.start), Date.parse(b.end)]);
  return slots.filter((s) => { const a = s.getTime(), z = a + MIN * 60e3; return !busy.some(([b, e]) => a < e && z > b); });
}

const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);

export default async (req, context) => {
  if (!process.env.GOOGLE_SERVICE_ACCOUNT_JSON) return json(503, { error: "Online booking isn't switched on yet." });
  const host = new URL(req.url).host;

  if (req.method === "GET") {
    try {
      const open = await openSlots();
      return json(200, { tz: TZ, minutes: MIN, slots: open.map((d) => d.toISOString()) });
    } catch (e) {
      console.error("slots failed", e.message);
      return json(502, { error: "Couldn't load times." });
    }
  }
  if (req.method !== "POST") return json(405, { error: "GET or POST" });

  const origin = req.headers.get("origin") || "";
  let oh = host; try { if (origin) oh = new URL(origin).host; } catch { oh = ""; }
  if (oh !== host) return json(403, { error: "Not allowed" });

  let b; try { b = await req.json(); } catch { return json(400, { error: "Bad request" }); }
  if (b.website_url) return json(200, { ok: true }); // honeypot
  const name = clean(b.name, 80), phone = clean(b.phone, 40), email = clean(b.email, 120), business = clean(b.business, 120), note = clean(b.note, 600);
  if (!name || phone.replace(/\D/g, "").length < 10) return json(400, { error: "Please add your name and a phone number Dan can call." });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { error: "That email doesn't look right." });
  const start = new Date(b.start);
  if (isNaN(start)) return json(400, { error: "Please pick a time." });

  const store = getStore({ name: "booking", consistency: "strong" });
  const day = new Date().toISOString().slice(0, 10);
  const ip = context.ip || req.headers.get("x-nf-client-connection-ip") || "unknown";
  const ipKey = `rate/${day}/${hash(ip + day)}`;
  const used = Number((await store.get(ipKey)) || 0);
  if (used >= PER_IP) return json(429, { error: "You've already booked today. Dan will be in touch." });

  try {
    const open = await openSlots();
    if (!open.some((d) => d.getTime() === start.getTime())) return json(409, { error: "Sorry, that time was just taken. Please pick another.", taken: true });
    const end = new Date(start.getTime() + MIN * 60e3);
    const ev = await gcal(`/calendars/${encodeURIComponent(CAL)}/events?sendUpdates=none`, {
      method: "POST",
      body: JSON.stringify({
        summary: `FOUND call: ${name}${business ? " (" + business + ")" : ""}`,
        description: [`Free ${MIN}-minute call booked on befoundstudio.co`, "", `Name: ${name}`, business ? `Business: ${business}` : null, `Phone: ${phone}`, email ? `Email: ${email}` : null, note ? `Notes: ${note}` : null, "", `Booked from: ${clean(b.page, 200) || "-"}`].filter((x) => typeof x === "string").join("\n"),
        location: `Phone call: ${phone}`,
        start: { dateTime: start.toISOString(), timeZone: TZ },
        end: { dateTime: end.toISOString(), timeZone: TZ },
        reminders: { useDefault: true },
      }),
    });
    await store.set(ipKey, String(used + 1));
    return json(200, { ok: true, start: start.toISOString(), end: end.toISOString(), id: ev.id });
  } catch (e) {
    console.error("booking failed", e.message);
    return json(502, { error: "Sorry, booking failed. Please send an enquiry instead." });
  }
};
