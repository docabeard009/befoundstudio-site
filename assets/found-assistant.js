/* FOUND Studio: "book a call" pop-up, booking straight into Dan's Google Calendar (/api/booking),
   and a question-and-answer box (/api/chat), on every page.
   If online booking is off or unavailable, every booking button falls back to the enquiry form. */
(() => {
  const BOOKING_API = "/api/booking";
  const MINUTES = 30;
  const SHOW_AFTER_MS = 800;     // pop-up appears right away and stays until the visitor closes it
  const CHAT = true;
  // Live chat with Dan (FOUND Chat). When set, "Or ask a question" and the Dan button open it instead of the AI Q&A box.
  const LIVE_CHAT = "https://found-chat.netlify.app/widget.js";

  if (window.__foundAssistant) return; window.__foundAssistant = 1;
  const ev = (name, p) => { if (window.gtag) gtag("event", name, Object.assign({ page_path: location.pathname }, p || {})) };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const linkify = (s) => esc(s).replace(/https:\/\/befoundstudio\.co(\/[\w\-\/#]*)?/g, (u) => `<a href="${u}">${u.replace("https://", "")}</a>`).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>");

  const css = `
.fa-card,.fa-chat,.fa-pill,.fa-modal{font-family:"Schibsted Grotesk",system-ui,sans-serif;color:#0A1C1B;--o:#FF6A2B;--n:#0A1C1B;--d:#0A1C1B;--c:#FF6A2B;--l:#D6CDB8}
.fa-card{border:2px solid #0A1C1B!important;box-shadow:10px 10px 0 #FF6A2B!important;position:fixed;right:22px;bottom:22px;z-index:60;width:360px;max-width:calc(100vw - 24px);background:#FFF9EE;border:1px solid var(--l);box-shadow:0 18px 50px #0a1c1b33;padding:24px 24px 22px;transform:translateY(16px);opacity:0;transition:.35s;pointer-events:none}
.fa-card.on{transform:none;opacity:1;pointer-events:auto}
.fa-x{position:absolute;top:10px;right:12px;background:none;border:0;font-size:24px;line-height:1;color:#3E524F;cursor:pointer;padding:6px}
.fa-who{display:flex;align-items:center;gap:14px;margin-bottom:16px}
.fa-av{position:relative;width:52px;height:52px;flex:none}.fa-av img{width:52px;height:52px;border-radius:50%;object-fit:cover;object-position:50% 20%}
.fa-av i{position:absolute;right:1px;top:1px;width:12px;height:12px;border-radius:50%;background:#3fb950;border:2px solid #FFF9EE}
.fa-who b{display:block;font:800 19px/1.2 "Big Shoulders Display","Arial Narrow",sans-serif;font-size:21px}.fa-who span{font-size:14px;color:#3E524F}
.fa-card h3{text-transform:uppercase;font:800 25px/1.15 "Big Shoulders Display","Arial Narrow",sans-serif;margin:0 0 6px}
.fa-card p{margin:0 0 16px;font-size:15px;line-height:1.55;color:#3E524F}
.fa-days{display:grid;grid-template-columns:repeat(5,1fr);gap:7px;margin-bottom:16px}
.fa-days button{background:#fff;border:1px solid var(--l);padding:9px 0 8px;cursor:pointer;font:400 13px/1.3 "Schibsted Grotesk",system-ui,sans-serif;color:var(--n)}
.fa-days button b{display:block;font-weight:500;font-size:18px}
.fa-days button.sel{border:2px solid var(--o);padding:8px 0 7px}
.fa-go{display:block;width:100%;background:var(--o);color:#0A1C1B;border:0;padding:14px;font:700 16px "Schibsted Grotesk",system-ui,sans-serif;letter-spacing:.03em;cursor:pointer}
.fa-go:hover{background:#FF8247}
.fa-alt{display:block;margin:12px auto 0;background:none;border:0;color:var(--n);font:400 14.5px "Schibsted Grotesk",system-ui,sans-serif;text-decoration:underline;cursor:pointer}
.fa-pill{position:fixed;right:22px;bottom:22px;z-index:59;display:none;align-items:center;gap:10px;background:var(--d);color:#EDE6D6;border:1px solid #FF6A2B88;border-radius:0;padding:8px 18px 8px 8px;cursor:pointer;font-size:15px;box-shadow:0 10px 30px #0a1c1b40}
.fa-pill img{width:34px;height:34px;border-radius:50%;object-fit:cover;object-position:50% 20%}
.fa-pill.on{display:flex}
.fa-chat{position:fixed;right:22px;bottom:22px;z-index:61;width:380px;max-width:calc(100vw - 24px);height:560px;max-height:calc(100vh - 120px);display:none;flex-direction:column;background:#FFF9EE;border:1px solid var(--l);box-shadow:0 18px 50px #0a1c1b33}
.fa-chat.on{display:flex}
.fa-ch{display:flex;align-items:center;gap:12px;padding:14px 16px;background:var(--d);color:#EDE6D6}
.fa-ch .fa-av,.fa-ch .fa-av img{width:40px;height:40px}.fa-ch .fa-av i{border-color:var(--d)}
.fa-ch b{display:block;font:800 19px "Big Shoulders Display","Arial Narrow",sans-serif}.fa-ch span{font-size:13px;color:#B9C9C5}
.fa-ch .fa-x{position:static;margin-left:auto;color:#EDE6D6}
.fa-ch .fa-av i{display:none}
.fa-body{flex:1;overflow:auto;padding:16px;font-size:15px;line-height:1.55}
.fa-intro{margin:0 0 12px;color:#3E524F}
.fa-q{display:block;width:100%;text-align:left;background:#fff;border:1px solid var(--l);padding:11px 14px;margin:0 0 8px;cursor:pointer;font:500 15px/1.35 "Schibsted Grotesk",system-ui,sans-serif;color:var(--n)}
.fa-q:hover{border-color:var(--o)}
.fa-q small{display:block;font-weight:400;font-size:13px;color:#4C5E5B;margin-top:2px}
.fa-back{background:none;border:0;padding:0;margin:0 0 12px;color:#3E524F;font:400 14px "Schibsted Grotesk",system-ui,sans-serif;cursor:pointer;text-decoration:underline}
.fa-body h4{text-transform:uppercase;font:800 22px/1.2 "Big Shoulders Display","Arial Narrow",sans-serif;margin:0 0 10px;color:var(--n)}
.fa-ans{background:#EDE6D6;padding:14px 16px;margin-bottom:14px}.fa-ans a{color:var(--o)}.fa-ans p{margin:0 0 10px}.fa-ans p:last-child{margin:0}
.fa-ans.wait{color:#3E524F;font-style:italic}
.fa-body .fa-go{padding:12px;font-size:15px;margin-bottom:8px}
.fa-more{display:block;width:100%;background:#fff;border:1px solid var(--l);padding:11px;font:400 15px "Schibsted Grotesk",system-ui,sans-serif;color:var(--n);cursor:pointer}
.fa-chat form.fa-in{color:#0A1C1B;display:flex;border-top:1px solid var(--l);margin:0;padding:0;gap:0;background:#fff;max-width:none;box-shadow:none;border-left:0;border-right:0;border-bottom:0}
.fa-chat .fa-in input[type=text]{flex:1;border:0;padding:14px;margin:0;font:15px/1.4 "Schibsted Grotesk",system-ui,sans-serif;height:52px;min-height:0;background:#fff;color:var(--n);box-shadow:none;outline-offset:-2px;width:auto;max-width:none}
.fa-chat .fa-in button{margin:0;border:0;background:var(--o);color:#0A1C1B;padding:0 18px;font:500 15px "Schibsted Grotesk",system-ui,sans-serif;cursor:pointer}
.fa-note{font-size:11.5px;color:#4C5E5B;padding:6px 14px 8px;background:#fff}
.fa-modal{position:fixed;inset:0;z-index:70;background:#0a1c1bb3;display:none;align-items:center;justify-content:center;padding:16px}
.fa-modal.on{display:flex}
.fa-bk{background:#FFF9EE;width:min(560px,100%);max-height:min(720px,100%);display:flex;flex-direction:column;box-shadow:0 18px 50px #0a1c1b55}
.fa-bh{display:flex;align-items:center;gap:12px;padding:14px 16px;background:var(--d);color:#EDE6D6}
.fa-bh .fa-av,.fa-bh .fa-av img{width:40px;height:40px}.fa-bh .fa-av i{display:none}
.fa-bh b{display:block;font:800 20px "Big Shoulders Display","Arial Narrow",sans-serif}.fa-bh span{font-size:13px;color:#B9C9C5}
.fa-bh .fa-x{position:static;margin-left:auto;color:#EDE6D6}
.fa-bb{overflow:auto;padding:18px 20px 20px;font-size:15px;line-height:1.5}
.fa-bb h4{font:800 22px/1.2 "Big Shoulders Display","Arial Narrow",sans-serif;margin:0 0 10px}
.fa-bb .fa-days{grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:64px;overflow-x:auto;padding-bottom:4px}
.fa-times{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;margin:6px 0 4px}
.fa-times button{background:#fff;border:1px solid var(--o);color:var(--n);padding:11px 0;font:500 15px "Schibsted Grotesk",system-ui,sans-serif;cursor:pointer}
.fa-times button:hover{background:#fdf1e6}
.fa-tz{font-size:13px;color:#4C5E5B;margin:0 0 12px}
.fa-bk form{display:grid;gap:10px;margin:0;padding:0;background:none;box-shadow:none;color:#0A1C1B;border:0;max-width:none}
.fa-bk label{display:grid;gap:4px;font-size:13.5px;color:#3E524F;margin:0}
.fa-bk input,.fa-bk textarea{font:15px "Schibsted Grotesk",system-ui,sans-serif;padding:11px 12px;border:1px solid var(--l);background:#fff;color:var(--n);margin:0;width:100%;box-sizing:border-box;min-height:0;border-radius:0;box-shadow:none}
.fa-bk textarea{height:72px;resize:vertical}
.fa-err{color:#b3261e;font-size:14px;min-height:0;margin:0}
.fa-pick{background:#EDE6D6;padding:10px 14px;margin:0 0 14px;display:flex;justify-content:space-between;gap:10px;align-items:center}
.fa-pick button,.fa-link{background:none;border:0;padding:0;color:var(--n);text-decoration:underline;cursor:pointer;font:14px "Schibsted Grotesk",system-ui,sans-serif}
.fa-done{text-align:center;padding:10px 0}.fa-done p{margin:0 0 12px}.fa-done a{color:var(--o)}
.fa-ok{width:54px;height:54px;border-radius:50%;background:#3fb950;color:#fff;font-size:30px;line-height:54px;margin:0 auto 12px}
@media(max-width:640px){.fa-modal{padding:0;align-items:stretch}.fa-bk{width:100%;max-height:none;height:100%}}
@media(max-width:760px){.fa-card,.fa-pill,.fa-chat{right:12px;bottom:calc(84px + env(safe-area-inset-bottom))}.fa-card{padding:20px}.fa-chat{height:calc(100vh - 140px)}}
@media(prefers-reduced-motion:reduce){.fa-card{transition:none}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  const AV = '<span class="fa-av"><img src="/assets/img/dan-dougherty.webp" alt="" width="52" height="52" loading="lazy"><i></i></span>';
  let canBook = false, slots = [], tz = "America/New_York", pick = null;
  const T = { // wording that depends on whether online booking is working
    h3: () => (canBook ? `Book a free ${MINUTES}-minute call` : "Let's get your phone ringing"),
    pill: () => (canBook ? "Questions? Book a call" : "Questions? Send an enquiry"),
    sub: () => (canBook ? "Ask anything, or book a call with Dan" : "Ask anything, or send Dan an enquiry"),
    btn: () => (canBook ? `Book a free ${MINUTES}-minute call` : "Send an enquiry"),
  };
  const dayKey = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const fmt = (d, o) => new Intl.DateTimeFormat("en-US", Object.assign({ timeZone: tz }, o)).format(d);
  const byDay = () => { const m = new Map(); slots.forEach((iso) => { const d = new Date(iso), k = dayKey(d); if (!m.has(k)) m.set(k, []); m.get(k).push(d); }); return m; };
  const chips = (keys, sel) => keys.map((k) => { const d = byDay().get(k)[0]; return `<button type="button" class="${k === sel ? "sel" : ""}" data-day="${k}">${fmt(d, { weekday: "short" })}<b>${fmt(d, { day: "2-digit" })}</b></button>`; }).join("");

  const wrap = document.createElement("div");
  wrap.innerHTML = `
<div class="fa-card" role="dialog" aria-label="Talk to Dan" aria-hidden="true">
  <button class="fa-x" type="button" aria-label="Close">&times;</button>
  <div class="fa-who">${AV}<div><b>Dan Dougherty</b><span>Founder, FOUND Studio</span></div></div>
  <h3></h3>
  <p>See how we can get your phone ringing. Your site is live in one week, and you don't pay until it brings you your first call.</p>
  <div class="fa-cta"></div>
  ${CHAT ? `<button class="fa-alt" type="button" data-chat>Or ask a question</button>` : ""}
</div>
<button class="fa-pill" type="button" aria-label="Questions or book a call"><img src="/assets/img/dan-dougherty.webp" alt=""><span></span></button>
${CHAT ? `<div class="fa-chat" role="dialog" aria-label="Questions and answers">
  <div class="fa-ch">${AV}<div><b>Questions &amp; answers</b><span class="fa-sub"></span></div><button class="fa-x" type="button" aria-label="Close">&times;</button></div>
  <div class="fa-body" aria-live="polite"></div>
  <form class="fa-in"><input type="text" maxlength="600" placeholder="Ask anything…" aria-label="Your question"><input name="website_url" tabindex="-1" autocomplete="off" style="display:none"><button type="submit">Ask</button></form>
  <div class="fa-note">Typed questions are answered by AI and can be wrong; Dan will confirm anything important on a call.</div>
</div>` : ""}
<div class="fa-modal" role="dialog" aria-label="Book a call with Dan"><div class="fa-bk">
  <div class="fa-bh">${AV}<div><b>Book a free ${MINUTES}-minute call</b><span>Dan Dougherty, FOUND Studio · phone call</span></div><button class="fa-x" type="button" aria-label="Close">&times;</button></div>
  <div class="fa-bb" aria-live="polite"></div>
</div></div>`;
  document.body.appendChild(wrap);

  const $ = (s) => wrap.querySelector(s);
  const card = $(".fa-card"), pill = $(".fa-pill"), chat = $(".fa-chat"), modal = $(".fa-modal"), bb = $(".fa-bb");
  const hideCard = () => { card.classList.remove("on"); card.setAttribute("aria-hidden", "true"); };
  const showCard = (auto) => { if ((chat && chat.classList.contains("on")) || modal.classList.contains("on") || window.__fcOpen) return; card.classList.add("on"); card.setAttribute("aria-hidden", "false"); pill.classList.remove("on"); if (auto) ev("booking_popup_shown"); };
  const toPill = () => { hideCard(); if ((!chat || !chat.classList.contains("on")) && !modal.classList.contains("on")) pill.classList.add("on"); };

  function render() {
    $(".fa-card h3").textContent = T.h3();
    pill.querySelector("span").textContent = T.pill();
    if (chat) chat.querySelector(".fa-sub").textContent = T.sub();
    wrap.querySelectorAll("[data-book]:not(.fa-keep)").forEach((b) => (b.textContent = T.btn()));
    const keys = [...byDay().keys()];
    $(".fa-cta").innerHTML = canBook
      ? `<div class="fa-days">${chips(keys.slice(0, 5), keys[0])}</div><button class="fa-go fa-keep" type="button" data-book>Schedule your call</button>`
      : `<a class="fa-go" href="/#contact" data-enquire style="text-align:center;text-decoration:none">Send an enquiry</a>`;
  }
  card.addEventListener("click", (e) => { const b = e.target.closest(".fa-days button"); if (b) { card.querySelectorAll(".fa-days button").forEach((x) => x.classList.toggle("sel", x === b)); } });

  // ---- Booking ----
  const loaded = fetch(BOOKING_API, { headers: { accept: "application/json" } })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => { if (j && Array.isArray(j.slots) && j.slots.length) { slots = j.slots; tz = j.tz || tz; canBook = true; } })
    .catch(() => {})
    .finally(render);

  const closeModal = () => { modal.classList.remove("on"); toPill(); };
  function enquire() { if (chat) chat.classList.remove("on"); hideCard(); pill.classList.add("on"); location.href = "/#contact"; }
  function openBooking(src, day) {
    ev("booking_open", { source: src });
    if (!canBook) return enquire();
    hideCard(); pill.classList.remove("on"); if (chat) chat.classList.remove("on");
    modal.classList.add("on"); stepTimes(day);
  }
  function stepTimes(day, msg) {
    const m = byDay(), keys = [...m.keys()];
    if (!keys.length) { bb.innerHTML = `<h4>No open times right now</h4><p>Please send an enquiry and Dan will get back to you within one business day.</p><button class="fa-go" type="button" data-enquire>Send an enquiry</button>`; return; }
    const sel = keys.includes(day) ? day : keys[0];
    bb.innerHTML = `${msg ? `<p class="fa-err">${esc(msg)}</p>` : ""}<h4>Pick a day and time</h4>
      <div class="fa-days">${chips(keys, sel)}</div>
      <p class="fa-tz">${esc(fmt(m.get(sel)[0], { weekday: "long", month: "long", day: "numeric" }))} · Eastern Time</p>
      <div class="fa-times">${m.get(sel).map((d) => `<button type="button" data-slot="${d.toISOString()}">${fmt(d, { hour: "numeric", minute: "2-digit" })}</button>`).join("")}</div>`;
    const c = bb.querySelector(".fa-days button.sel"); if (c) c.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  const when = (d) => `${fmt(d, { weekday: "long", month: "long", day: "numeric" })} at ${fmt(d, { hour: "numeric", minute: "2-digit" })} ET`;
  function stepForm(iso, err) {
    pick = new Date(iso);
    bb.innerHTML = `<div class="fa-pick"><span><b>${esc(when(pick))}</b><br>${MINUTES}-minute phone call with Dan</span><button type="button" data-back>Change</button></div>
      <form novalidate>
        <label>Your name *<input name="name" autocomplete="name" required maxlength="80"></label>
        <label>Phone number Dan should call *<input name="phone" type="tel" autocomplete="tel" required maxlength="40"></label>
        <label>Email<input name="email" type="email" autocomplete="email" maxlength="120"></label>
        <label>Business name and town<input name="business" autocomplete="organization" maxlength="120"></label>
        <label>Anything Dan should know?<textarea name="note" maxlength="600"></textarea></label>
        <input name="website_url" tabindex="-1" autocomplete="off" style="display:none">
        <p class="fa-err">${err ? esc(err) : ""}</p>
        <button class="fa-go" type="submit">Confirm my call</button>
      </form>`;
    bb.querySelector("input[name=name]").focus();
  }
  async function submit(form) {
    const fd = Object.fromEntries(new FormData(form));
    const errEl = form.querySelector(".fa-err"), btn = form.querySelector("button[type=submit]");
    if (!fd.name.trim() || fd.phone.replace(/\D/g, "").length < 10) { errEl.textContent = "Please add your name and a phone number Dan can call."; return; }
    btn.disabled = true; btn.textContent = "Booking…"; errEl.textContent = "";
    try {
      const r = await fetch(BOOKING_API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign(fd, { start: pick.toISOString(), page: location.pathname })) });
      const j = await r.json().catch(() => ({}));
      if (j.taken) { slots = slots.filter((s) => new Date(s).getTime() !== pick.getTime()); render(); return stepTimes(dayKey(pick), j.error); }
      if (!r.ok || !j.ok) { btn.disabled = false; btn.textContent = "Confirm my call"; errEl.textContent = j.error || "Sorry, booking failed. Please try again."; return; }
      slots = slots.filter((s) => new Date(s).getTime() !== pick.getTime()); render();
      ev("booking_complete"); ev("generate_lead", { form_name: "booking" });
      // Also send it through the site's enquiry form so it lands in Dan's inbox
      fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ "form-name": "contact", name: fd.name, email: fd.email, phone: fd.phone, type: "Booked call", message: `Booked a ${MINUTES}-minute call: ${when(pick)}.\nBusiness: ${fd.business || "-"}\n${fd.note || ""}` }).toString() }).catch(() => {});
      const end = new Date(pick.getTime() + MINUTES * 6e4), z = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
      const gcal = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent("Call with Dan, FOUND Studio")}&dates=${z(pick)}/${z(end)}&details=${encodeURIComponent("Dan will call you at " + fd.phone)}`;
      bb.innerHTML = `<div class="fa-done"><div class="fa-ok">✓</div><h4>You're booked</h4><p><b>${esc(when(pick))}</b></p><p>Dan will call you at ${esc(fd.phone)}. If something comes up, send an enquiry and mention your booking.</p><p><a href="${gcal}" target="_blank" rel="noopener">Add it to your Google Calendar</a></p><button class="fa-go" type="button" data-close>Done</button></div>`;
    } catch { btn.disabled = false; btn.textContent = "Confirm my call"; errEl.textContent = "Couldn't connect. Please try again."; }
  }
  bb.addEventListener("click", (e) => {
    const t = e.target;
    const d = t.closest(".fa-days button"); if (d) return stepTimes(d.dataset.day);
    const sl = t.closest("[data-slot]"); if (sl) return stepForm(sl.dataset.slot);
    if (t.closest("[data-back]")) return stepTimes(dayKey(pick));
    if (t.closest("[data-close]")) return closeModal();
    if (t.closest("[data-enquire]")) { modal.classList.remove("on"); return enquire(); }
  });
  bb.addEventListener("submit", (e) => { e.preventDefault(); submit(e.target); });

  $(".fa-card .fa-x").onclick = () => { toPill(); ev("booking_popup_closed"); };
  pill.onclick = () => (CHAT ? openChat() : showCard());
  wrap.addEventListener("click", (e) => {
    const b = e.target.closest("[data-book]"); if (!b || b.closest(".fa-bb")) return;
    e.preventDefault(); const sel = card.querySelector(".fa-days button.sel");
    openBooking(b.closest(".fa-chat") ? "chat" : "popup", sel && sel.dataset.day);
  });
  modal.querySelector(".fa-bh .fa-x").onclick = closeModal;
  modal.onclick = (e) => { if (e.target === modal) closeModal(); };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { if (modal.classList.contains("on")) closeModal(); else if (card.classList.contains("on")) $(".fa-card .fa-x").click(); } });
  // Any link on the site to #book opens booking
  document.addEventListener("click", (e) => { const a = e.target.closest('a[href$="#book"]'); if (a && !wrap.contains(a)) { e.preventDefault(); loaded.then(() => openBooking("link")); } });

  // Show the pop-up right away on every page load (once times have loaded, at most ~2.5s); closing hides it only on the current page
  try { sessionStorage.removeItem("fa_closed") } catch {}
  render();
  { let done = false; const go = () => { if (!done) { done = true; showCard(true); } }; setTimeout(() => loaded.then(go), SHOW_AFTER_MS); setTimeout(go, 2500); }

  // Questions & answers
  const QA = [
    ["How much does a website cost?", "Why there's no price list",
      `<p>Every site is sized to the business, so we don't publish a price list. FOUND is a lean studio with little overhead, so our sites usually cost less than a typical agency's.</p><p>And you don't pay anything until your new site brings you its first phone call. Dan can give you a straight number on a free call.</p><p><a href="/answers/how-much-does-a-lead-generation-website-cost/">What lead generation websites cost in general</a></p>`],
    ["How fast can my site be live?", "The one-week promise",
      `<p>One week. After a short conversation about your business, we design, write and build the site in-house and launch it within a week, with analytics and your listings set up.</p><p>You don't pay until the new site brings you your first phone call.</p>`],
    ["Why isn't my website getting calls?", "The usual leaks",
      `<p>Usually it's one of a few things: Google doesn't show the site for the searches your customers use, the site is slow or clumsy on a phone, or it doesn't make calling, texting or asking for a quote easy.</p><p>Our <a href="/free-lead-audit/">free lead audit</a> checks all of it and sends you a short list of fixes. <a href="/answers/why-isnt-my-website-getting-calls/">Read the full answer</a></p>`],
    ["Where do I rank on Google right now?", "Free checker",
      `<p>Run our free <a href="/google-visibility-checker/">Google Visibility Checker</a>. Enter your business, your town and up to three services, and it shows where you rank in each search and who's ahead of you.</p><p><a href="/answers/how-to-rank-in-the-google-map-pack/">How to get into the Google map pack</a></p>`],
    ["Do you work in my area?", "Anywhere in New Jersey",
      `<p>Yes. We're based in Hackettstown and serve all of New Jersey, from South Jersey to North Jersey.</p><p><a href="/new-jersey/">Find your county</a></p>`],
    ["What results have your sites had?", "Real numbers",
      `<p>Hackettstown Junk Removal brings in 40 to 50 leads a month, and Lakeland Surveying on the Jersey Shore brings in 50 to 70. Those are calls, texts and emails that belong to the business and are never shared.</p><p><a href="/work/lakeland-surveying/">Lakeland case study</a> · <a href="/work/hackettstown-junk-removal/">Junk removal case study</a></p>`],
  ];
  const body = chat.querySelector(".fa-body"), form = chat.querySelector(".fa-in"), inp = form.querySelector('input[type=text]');
  const actions = () => `<button class="fa-go" type="button" data-book>${T.btn()}</button><button class="fa-more" type="button" data-home>Ask another question</button>`;
  const para = (t) => linkify(t).split(/(?:<br>){2,}/).map((x) => `<p>${x}</p>`).join("");
  let asked = 0;
  function home() {
    body.innerHTML = `<p class="fa-intro">Pick a common question, or type your own below.</p>` +
      QA.map(([q, sub], i) => `<button class="fa-q" type="button" data-qa="${i}">${esc(q)}<small>${esc(sub)}</small></button>`).join("");
    body.scrollTop = 0;
  }
  function show(q, html, wait) {
    body.innerHTML = `<button class="fa-back" type="button" data-home>&larr; All questions</button><h4>${esc(q)}</h4><div class="fa-ans${wait ? " wait" : ""}">${html}</div>` + (wait ? "" : actions());
    body.scrollTop = 0;
  }
  if (LIVE_CHAT) {
    const s = document.createElement("script");
    s.src = LIVE_CHAT; s.defer = true; s.dataset.site = "found"; s.dataset.launcher = "none";
    document.body.appendChild(s);
    addEventListener("foundchat:open", () => { window.__fcOpen = 1; hideCard(); pill.classList.remove("on"); });
    addEventListener("foundchat:close", () => { window.__fcOpen = 0; pill.classList.add("on"); });
    addEventListener("foundchat:book", (e) => { e.preventDefault(); window.FoundChat && FoundChat.close(); loaded.then(() => openBooking("live_chat")); });
    addEventListener("foundchat:unread", () => { if (!window.__fcOpen) { hideCard(); pill.classList.add("on"); pill.querySelector("span").textContent = "Dan replied"; } });
  }
  function openChat() {
    if (LIVE_CHAT && window.FoundChat) { hideCard(); pill.classList.remove("on"); ev("chat_open", { type: "live" }); return window.FoundChat.open(); }
    hideCard(); pill.classList.remove("on"); chat.classList.add("on"); ev("chat_open");
    if (!body.children.length) home();
    setTimeout(() => inp.focus(), 50);
  }
  wrap.querySelectorAll("[data-chat]").forEach((b) => (b.onclick = openChat));
  chat.querySelector(".fa-ch .fa-x").onclick = () => { chat.classList.remove("on"); pill.classList.add("on"); };
  body.addEventListener("click", (e) => {
    const q = e.target.closest("[data-qa]"); if (q) { const [t, , a] = QA[+q.dataset.qa]; show(t, a); ev("qa_question", { question: t }); return; }
    if (e.target.closest("[data-home]")) { home(); inp.focus(); }
  });
  form.onsubmit = async (e) => {
    e.preventDefault(); const text = inp.value.trim(); if (!text) return;
    inp.value = ""; show(text, "Finding an answer…", true);
    if (!asked++) ev("chat_message");
    try {
      const r = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: text }], website_url: form.website_url.value }) });
      const j = await r.json().catch(() => ({}));
      show(text, para(j.reply || j.error || "Sorry, something went wrong. You can book a call or send an enquiry instead."));
    } catch { show(text, "<p>Sorry, I couldn't connect. You can book a call or send an enquiry instead.</p>"); }
  };
})();
