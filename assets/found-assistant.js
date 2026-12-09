/* FOUND Studio: "book a call" pop-up and question-and-answer box, on every page.
   Set BOOKING_URL to Dan's Google Calendar appointment schedule booking page. */
(() => {
  // Paused 2026-12-09: Google shows "Appointment not found" to the public. Put the URL back to turn the calendar on again:
  // "https://calendar.google.com/calendar/appointments/schedules/AcZssZ0xczQ7jf_jsUG4kw09JFzG8GkWlIB1414U-1j2-TP2Js5Q0GocSYBYqdNhMIVCdM_7He-_p44N"
  const BOOKING_URL = ""; // studioleadsnj@gmail.com, 30 min (short link: https://calendar.app.google/TLtsTo278KHrRzSk8)
  const MINUTES = 30;
  const SHOW_AFTER_MS = 20000;   // or after the visitor scrolls 40% of the page
  const SNOOZE_DAYS = 3;         // hide the pop-up this long after it's closed
  const CHAT = true;

  if (window.__foundAssistant) return; window.__foundAssistant = 1;
  const ls = { get: (k) => { try { return localStorage.getItem(k) } catch { return null } }, set: (k, v) => { try { localStorage.setItem(k, v) } catch {} } };
  const ev = (name, p) => { if (window.gtag) gtag("event", name, Object.assign({ page_path: location.pathname }, p || {})) };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const linkify = (s) => esc(s).replace(/https:\/\/befoundstudio\.co(\/[\w\-\/#]*)?/g, (u) => `<a href="${u}">${u.replace("https://", "")}</a>`).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>");

  const css = `
.fa-card,.fa-chat,.fa-pill,.fa-modal{font-family:Jost,system-ui,sans-serif;color:#0B2A45;--o:#E2731B;--n:#0B2A45;--d:#071D31;--c:#C2A878;--l:#E2DACB}
.fa-card{position:fixed;right:22px;bottom:22px;z-index:60;width:360px;max-width:calc(100vw - 24px);background:#FFFDF9;border:1px solid var(--l);box-shadow:0 18px 50px #071d3133;padding:24px 24px 22px;transform:translateY(16px);opacity:0;transition:.35s;pointer-events:none}
.fa-card.on{transform:none;opacity:1;pointer-events:auto}
.fa-x{position:absolute;top:10px;right:12px;background:none;border:0;font-size:24px;line-height:1;color:#5b6977;cursor:pointer;padding:6px}
.fa-who{display:flex;align-items:center;gap:14px;margin-bottom:16px}
.fa-av{position:relative;width:52px;height:52px;flex:none}.fa-av img{width:52px;height:52px;border-radius:50%;object-fit:cover;object-position:50% 20%}
.fa-av i{position:absolute;right:1px;top:1px;width:12px;height:12px;border-radius:50%;background:#3fb950;border:2px solid #FFFDF9}
.fa-who b{display:block;font:500 19px/1.2 "Cormorant Garamond",Georgia,serif;font-size:21px}.fa-who span{font-size:14px;color:#5b6977}
.fa-card h3{font:500 25px/1.15 "Cormorant Garamond",Georgia,serif;margin:0 0 6px}
.fa-card p{margin:0 0 16px;font-size:15px;line-height:1.55;color:#4a5866}
.fa-days{display:grid;grid-template-columns:repeat(5,1fr);gap:7px;margin-bottom:16px}
.fa-days button{background:#fff;border:1px solid var(--l);padding:9px 0 8px;cursor:pointer;font:400 13px/1.3 Jost,sans-serif;color:var(--n)}
.fa-days button b{display:block;font-weight:500;font-size:18px}
.fa-days button.sel{border:2px solid var(--o);padding:8px 0 7px}
.fa-go{display:block;width:100%;background:var(--o);color:#fff;border:0;padding:14px;font:500 16px Jost,sans-serif;letter-spacing:.03em;cursor:pointer}
.fa-go:hover{background:#c9620f}
.fa-alt{display:block;margin:12px auto 0;background:none;border:0;color:var(--n);font:400 14.5px Jost,sans-serif;text-decoration:underline;cursor:pointer}
.fa-pill{position:fixed;right:22px;bottom:22px;z-index:59;display:none;align-items:center;gap:10px;background:var(--d);color:#EFE9DF;border:1px solid #C2A87866;border-radius:40px;padding:8px 18px 8px 8px;cursor:pointer;font-size:15px;box-shadow:0 10px 30px #071d3140}
.fa-pill img{width:34px;height:34px;border-radius:50%;object-fit:cover;object-position:50% 20%}
.fa-pill.on{display:flex}
.fa-chat{position:fixed;right:22px;bottom:22px;z-index:61;width:380px;max-width:calc(100vw - 24px);height:560px;max-height:calc(100vh - 120px);display:none;flex-direction:column;background:#FFFDF9;border:1px solid var(--l);box-shadow:0 18px 50px #071d3133}
.fa-chat.on{display:flex}
.fa-ch{display:flex;align-items:center;gap:12px;padding:14px 16px;background:var(--d);color:#EFE9DF}
.fa-ch .fa-av,.fa-ch .fa-av img{width:40px;height:40px}.fa-ch .fa-av i{border-color:var(--d)}
.fa-ch b{display:block;font:500 19px "Cormorant Garamond",serif}.fa-ch span{font-size:13px;color:#b3c1cd}
.fa-ch .fa-x{position:static;margin-left:auto;color:#EFE9DF}
.fa-ch .fa-av i{display:none}
.fa-body{flex:1;overflow:auto;padding:16px;font-size:15px;line-height:1.55}
.fa-intro{margin:0 0 12px;color:#4a5866}
.fa-q{display:block;width:100%;text-align:left;background:#fff;border:1px solid var(--l);padding:11px 14px;margin:0 0 8px;cursor:pointer;font:500 15px/1.35 Jost,sans-serif;color:var(--n)}
.fa-q:hover{border-color:var(--o)}
.fa-q small{display:block;font-weight:400;font-size:13px;color:#6b7885;margin-top:2px}
.fa-back{background:none;border:0;padding:0;margin:0 0 12px;color:#5b6977;font:400 14px Jost,sans-serif;cursor:pointer;text-decoration:underline}
.fa-body h4{font:500 22px/1.2 "Cormorant Garamond",Georgia,serif;margin:0 0 10px;color:var(--n)}
.fa-ans{background:#F2EDE4;padding:14px 16px;margin-bottom:14px}.fa-ans a{color:var(--o)}.fa-ans p{margin:0 0 10px}.fa-ans p:last-child{margin:0}
.fa-ans.wait{color:#5b6977;font-style:italic}
.fa-body .fa-go{padding:12px;font-size:15px;margin-bottom:8px}
.fa-more{display:block;width:100%;background:#fff;border:1px solid var(--l);padding:11px;font:400 15px Jost,sans-serif;color:var(--n);cursor:pointer}
.fa-chat form.fa-in{display:flex;border-top:1px solid var(--l);margin:0;padding:0;gap:0;background:#fff;max-width:none;box-shadow:none;border-left:0;border-right:0;border-bottom:0}
.fa-chat .fa-in input[type=text]{flex:1;border:0;padding:14px;margin:0;font:15px/1.4 Jost,sans-serif;height:52px;min-height:0;background:#fff;color:var(--n);box-shadow:none;outline-offset:-2px;width:auto;max-width:none}
.fa-chat .fa-in button{margin:0;border:0;background:var(--o);color:#fff;padding:0 18px;font:500 15px Jost,sans-serif;cursor:pointer}
.fa-note{font-size:11.5px;color:#7a8794;padding:6px 14px 8px;background:#fff}
.fa-modal{position:fixed;inset:0;z-index:70;background:#071d31b3;display:none;align-items:center;justify-content:center;padding:16px}
.fa-modal.on{display:flex}
.fa-mb{background:#fff;width:min(980px,100%);height:min(760px,100%);display:flex;flex-direction:column}
.fa-mh{display:flex;align-items:center;padding:10px 14px;border-bottom:1px solid var(--l);font-size:14px;gap:12px}
.fa-mh a{color:var(--n)}.fa-mh .fa-x{position:static;margin-left:auto}
.fa-mb iframe{flex:1;border:0;width:100%}
@media(max-width:760px){.fa-card,.fa-pill,.fa-chat{right:12px;bottom:calc(84px + env(safe-area-inset-bottom))}.fa-card{padding:20px}.fa-chat{height:calc(100vh - 140px)}}
@media(prefers-reduced-motion:reduce){.fa-card{transition:none}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  const AV = '<span class="fa-av"><img src="/assets/img/dan-dougherty.webp" alt="" width="52" height="52" loading="lazy"><i></i></span>';
  const days = []; for (let d = new Date(), n = 0; days.length < 5 && n < 14; n++) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) days.push(new Date(d)); }
  const dayBtns = days.map((d, i) => `<button type="button" class="${i ? "" : "sel"}" data-day="${d.toISOString().slice(0, 10)}">${d.toLocaleDateString("en-US", { weekday: "short" })}<b>${String(d.getDate()).padStart(2, "0")}</b></button>`).join("");

  const wrap = document.createElement("div");
  wrap.innerHTML = `
<div class="fa-card" role="dialog" aria-label="Book a call with Dan" aria-hidden="true">
  <button class="fa-x" type="button" aria-label="Close">&times;</button>
  <div class="fa-who">${AV}<div><b>Dan Dougherty</b><span>Founder, FOUND Studio</span></div></div>
  <h3>Book a free ${MINUTES}-minute call</h3>
  <p>See how we can get your phone ringing. Your site is live in one week, and you don't pay until it brings you your first call.</p>
  ${BOOKING_URL ? `<div class="fa-days">${dayBtns}</div><button class="fa-go" type="button" data-book>Schedule your call</button>` : `<a class="fa-go" href="/#contact" style="text-align:center;text-decoration:none">Send an enquiry</a>`}
  ${CHAT ? `<button class="fa-alt" type="button" data-chat>Or ask a question</button>` : ""}
</div>
<button class="fa-pill" type="button" aria-label="Questions or book a call"><img src="/assets/img/dan-dougherty.webp" alt="">Questions? Book a call</button>
${CHAT ? `<div class="fa-chat" role="dialog" aria-label="Questions and answers">
  <div class="fa-ch">${AV}<div><b>Questions &amp; answers</b><span>Ask anything, or book a call with Dan</span></div><button class="fa-x" type="button" aria-label="Close">&times;</button></div>
  <div class="fa-body" aria-live="polite"></div>
  <form class="fa-in"><input type="text" maxlength="600" placeholder="Ask anything…" aria-label="Your question"><input name="website_url" tabindex="-1" autocomplete="off" style="display:none"><button type="submit">Ask</button></form>
  <div class="fa-note">Typed questions are answered by AI and can be wrong; Dan will confirm anything important on a call.</div>
</div>` : ""}
${BOOKING_URL ? `<div class="fa-modal" role="dialog" aria-label="Book a call"><div class="fa-mb"><div class="fa-mh"><b>Book a call with Dan</b><a href="${BOOKING_URL}" target="_blank" rel="noopener">Open in a new tab</a><button class="fa-x" type="button" aria-label="Close">&times;</button></div><iframe title="Booking calendar" loading="lazy"></iframe></div></div>` : ""}`;
  document.body.appendChild(wrap);

  const $ = (s) => wrap.querySelector(s);
  const card = $(".fa-card"), pill = $(".fa-pill"), chat = $(".fa-chat"), modal = $(".fa-modal");
  const hideCard = () => { card.classList.remove("on"); card.setAttribute("aria-hidden", "true"); };
  const showCard = (auto) => { if (chat && chat.classList.contains("on")) return; card.classList.add("on"); card.setAttribute("aria-hidden", "false"); pill.classList.remove("on"); if (auto) ev("booking_popup_shown"); };
  const toPill = () => { hideCard(); if (!chat || !chat.classList.contains("on")) pill.classList.add("on"); };

  $(".fa-card .fa-x").onclick = () => { ls.set("fa_snooze", String(Date.now())); toPill(); ev("booking_popup_closed"); };
  pill.onclick = () => (CHAT ? openChat() : showCard());
  wrap.querySelectorAll(".fa-days button").forEach((b) => (b.onclick = () => { wrap.querySelectorAll(".fa-days button").forEach((x) => x.classList.remove("sel")); b.classList.add("sel"); }));

  function openBooking(src) {
    ev("booking_open", { source: src });
    if (!BOOKING_URL) { if (chat) chat.classList.remove("on"); pill.classList.add("on"); location.href = "/#contact"; return; }
    if (innerWidth < 640) { window.open(BOOKING_URL, "_blank", "noopener"); return; }
    const f = modal.querySelector("iframe"); if (!f.src) f.src = BOOKING_URL + (BOOKING_URL.includes("?") ? "&" : "?") + "gv=true";
    modal.classList.add("on");
  }
  wrap.addEventListener("click", (e) => { const b = e.target.closest("[data-book]"); if (b) { e.preventDefault(); hideCard(); openBooking(b.closest(".fa-chat") ? "chat" : "popup"); } });
  if (modal) { modal.querySelector(".fa-x").onclick = () => { modal.classList.remove("on"); toPill(); }; modal.onclick = (e) => { if (e.target === modal) { modal.classList.remove("on"); toPill(); } }; }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { if (modal && modal.classList.contains("on")) { modal.classList.remove("on"); toPill(); } else if (card.classList.contains("on")) $(".fa-card .fa-x").click(); } });
  // Any link on the site to #book opens the booking calendar
  document.addEventListener("click", (e) => { const a = e.target.closest('a[href$="#book"]'); if (a && !wrap.contains(a)) { e.preventDefault(); openBooking("link"); } });

  // When to show the pop-up
  const snoozed = Date.now() - Number(ls.get("fa_snooze") || 0) < SNOOZE_DAYS * 864e5;
  if (snoozed) pill.classList.add("on");
  else {
    let shown = false; const go = () => { if (shown) return; shown = true; removeEventListener("scroll", onScroll); showCard(true); };
    const onScroll = () => { if (scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight) > 0.4) go(); };
    addEventListener("scroll", onScroll, { passive: true }); setTimeout(go, SHOW_AFTER_MS);
  }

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
  const actions = `<button class="fa-go" type="button" data-book>${BOOKING_URL ? `Book a free ${MINUTES}-minute call` : "Ask Dan for a free call"}</button><button class="fa-more" type="button" data-home>Ask another question</button>`;
  const fmt = (t) => linkify(t).split(/(?:<br>){2,}/).map((x) => `<p>${x}</p>`).join("");
  let asked = 0;
  function home() {
    body.innerHTML = `<p class="fa-intro">Pick a common question, or type your own below.</p>` +
      QA.map(([q, sub], i) => `<button class="fa-q" type="button" data-qa="${i}">${esc(q)}<small>${esc(sub)}</small></button>`).join("");
    body.scrollTop = 0;
  }
  function show(q, html, wait) {
    body.innerHTML = `<button class="fa-back" type="button" data-home>&larr; All questions</button><h4>${esc(q)}</h4><div class="fa-ans${wait ? " wait" : ""}">${html}</div>` + (wait ? "" : actions);
    body.scrollTop = 0;
  }
  function openChat() {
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
      show(text, fmt(j.reply || j.error || "Sorry, something went wrong. You can book a call with Dan instead."));
    } catch { show(text, "<p>Sorry, I couldn't connect. You can book a call with Dan instead.</p>"); }
  };
})();
