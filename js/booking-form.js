/* ============================================================
   Book a Free Strategy Call: pop-up form + embedded Calendly
   ------------------------------------------------------------
   Opens from any element with [data-open-booking].

   Flow: four one-tap questions -> contact details -> Calendly
   embedded inside the pop-up (prefilled) -> confirmation, shown only
   once Calendly reports that the appointment was actually booked.

   Backend and tracking:
   - Answers go to the same Google Sheet Apps Script the old inline
     form used, as soon as contact details are submitted (so a lead is
     kept even if they never pick a time). The keys spend, bottleneck
     and site are kept so the sheet's existing columns keep filling.
   - If Google Analytics (gtag) is on the page, two events fire:
     generate_lead on contact submit, book_strategy_call on booking.
   - If the Meta Pixel is on the page, the same two moments fire Lead
     and Schedule.
   ============================================================ */
(() => {
  const SHEET_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbwq675jRYot5ghU8fmgBrWtzr0J-NB1WDo90VZT9dWwOFFnwckOCOMpcIwK2kAYTm38/exec";
  const CALENDLY_URL = "https://calendly.com/book-a-free-meta-ads-call/30min";
  const CALENDLY_SCRIPT = "https://assets.calendly.com/assets/external/widget.js";

  const $ = (id) => document.getElementById(id);
  const dialog = $("bookDialog");
  const form = $("bookForm");
  if (!dialog || !form) return;

  const steps = Array.from(form.querySelectorAll(".book-step"));
  const TOTAL = steps.length + 1; // + the calendar step
  const bars = Array.from(dialog.querySelectorAll(".book-bars li"));
  const head = dialog.querySelector(".book-head");
  const progress = $("bookProgress");
  const cal = $("bookCal");
  const calFrame = $("bookCalFrame");
  const done = $("bookDone");
  const backBtn = $("bookBack");
  const errorEl = $("bookError");

  let current = 0;      // 0..steps.length-1 = questions, steps.length = calendar
  let booked = false;
  let calLoadedFor = ""; // prefill signature the calendar was built with

  const PIXEL_ID = "2801493300305449";

  const track = (name, params) => {
    try { if (typeof window.gtag === "function") window.gtag("event", name, params || {}); } catch (e) {}
  };

  // Meta Pixel. Only fires if the pixel loaded (blockers just skip it).
  // eventId lets Meta match this browser event to the server copy sent
  // through the Conversions API, so it counts once, not twice.
  const fbTrack = (name, params, eventId) => {
    try {
      if (typeof window.fbq !== "function") return;
      if (eventId) window.fbq("track", name, params || {}, { eventID: eventId });
      else window.fbq("track", name, params || {});
    } catch (e) {}
  };

  /* ---------- Conversions API (server copy of each event) ----------
     The browser hands Meta's cookies and a shared event id to the Apps
     Script, which forwards the event to Meta server to server. That copy
     still arrives when an ad blocker or iOS stops the pixel. */
  const newEventId = (prefix) => prefix + "-" + (
    window.crypto && window.crypto.randomUUID
      ? window.crypto.randomUUID()
      : Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
  );
  const readCookie = (n) => {
    const m = document.cookie.match(new RegExp("(?:^|; )" + n + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : "";
  };
  const capiBlock = (name, eventId) => ({
    event_name: name,
    event_id: eventId,
    event_time: Math.floor(Date.now() / 1000),
    event_source_url: window.location.href,
    fbp: readCookie("_fbp"),
    fbc: readCookie("_fbc"),
    user_agent: navigator.userAgent,
  });
  // Booking confirmations have no lead row to ride on, so they go on their
  // own. capiOnly tells the script to forward to Meta and add nothing to
  // the sheet.
  // Server copies go to Meta only from the live site, never from
  // localhost or a preview, so testing can't add fake events.
  const relayCapi = (a, block) => {
    if (!SHEET_WEB_APP_URL || !window.GK_TRACKING_LIVE) return;
    try {
      fetch(SHEET_WEB_APP_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({ capiOnly: true, name: a.name, email: a.email, whatsapp: a.whatsapp, capi: block }),
      }).catch(() => {});
    } catch (e) {}
  };

  // Hands the pixel the contact details for matching. fbq hashes them in the
  // browser before sending; the raw values never leave the page.
  const fbMatch = (a) => {
    try {
      if (typeof window.fbq !== "function") return;
      const parts = a.name.split(/\s+/);
      const user = { em: a.email.toLowerCase(), fn: parts[0].toLowerCase() };
      if (parts.length > 1) user.ln = parts[parts.length - 1].toLowerCase();
      const cc = (a.whatsapp.match(/^\+(\d+)/) || [])[1] || "";
      if (a.phoneDigits) user.ph = cc + a.phoneDigits;
      window.fbq("init", PIXEL_ID, user);
    } catch (e) {}
  };

  /* ---------- step navigation ---------- */
  const setProgress = (i) => {
    bars.forEach((b, n) => {
      b.classList.toggle("done", n < i);
      b.classList.toggle("on", n === i);
    });
    const name = i < steps.length ? steps[i].dataset.name : "Choose a time";
    $("bookStepNum").textContent = `Step ${i + 1} of ${TOTAL}`;
    $("bookStepName").textContent = name;
  };

  const show = (i) => {
    current = Math.max(0, Math.min(i, steps.length));
    const onCal = current === steps.length;
    steps.forEach((s, n) => { s.hidden = n !== current; });
    form.hidden = onCal;
    cal.hidden = !onCal;
    done.hidden = true;
    // The calendar has its own heading, so the intro steps aside to give
    // the time slots the room.
    head.hidden = onCal;
    progress.hidden = false;
    dialog.classList.toggle("is-wide", onCal);
    setProgress(current);
    backBtn.hidden = current === 0;
    $("bookBackLabel").textContent = onCal ? "Edit my details" : "Back";
    errorEl.hidden = true;
    if (!onCal) {
      // Focus the question itself (so screen readers announce it) rather
      // than the first answer, which would look pre-selected. On the
      // contact step, go straight to the first empty field.
      const step = steps[current];
      const field = step.querySelector(".book-fields input");
      const legend = step.querySelector("legend");
      const target = field && !field.value ? field : legend;
      if (target === legend) legend.tabIndex = -1;
      if (target) setTimeout(() => target.focus({ preventScroll: true }), 40);
    }
    dialog.scrollTop = 0;
  };

  const reset = () => {
    form.reset();
    form.querySelectorAll(".book-other").forEach((o) => { o.hidden = true; });
    booked = false;
    calLoadedFor = "";
    calFrame.querySelectorAll("iframe, .calendly-inline-widget").forEach((n) => n.remove());
    show(0);
  };

  const open = (e) => {
    if (e) e.preventDefault();
    if (typeof dialog.showModal !== "function") { window.location.href = CALENDLY_URL; return; }
    if (booked) reset();
    dialog.showModal();
    show(current);
    track("booking_form_open");
  };

  document.querySelectorAll("[data-open-booking]").forEach((el) => el.addEventListener("click", open));
  $("bookClose").addEventListener("click", () => dialog.close());
  $("bookDoneClose").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener("close", () => { if (booked) reset(); });
  backBtn.addEventListener("click", () => show(current - 1));

  /* ---------- one tap answers; "Other" asks for a word first ---------- */
  form.addEventListener("change", (e) => {
    const input = e.target;
    if (input.type !== "radio") return;
    const step = input.closest(".book-step");
    const other = step.querySelector(".book-other");
    if (other) {
      other.hidden = !input.hasAttribute("data-other");
      if (!other.hidden) { other.querySelector("input").focus(); return; }
    }
    if (steps.indexOf(step) === current) setTimeout(() => show(current + 1), 240);
  });
  form.querySelectorAll(".book-next").forEach((b) => b.addEventListener("click", () => show(current + 1)));
  form.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.closest(".book-other")) { e.preventDefault(); show(current + 1); }
  });
  form.addEventListener("input", () => { errorEl.hidden = true; });

  /* ---------- answers ---------- */
  const clean = (v) => String(v || "").trim();
  const answer = (data, key) => {
    const v = clean(data.get(key));
    const other = clean(data.get(key + "Other"));
    return v === "Other" && other ? `Other: ${other}` : v;
  };
  const normalizeSite = (v) => {
    v = clean(v);
    if (v && !/^https?:\/\//i.test(v)) v = "https://" + v;
    return v;
  };

  const collect = () => {
    const data = new FormData(form);
    const phone = clean(data.get("phone")).replace(/[^\d]/g, "");
    return {
      role: answer(data, "role"),
      spend: clean(data.get("spend")),
      objective: answer(data, "objective"),
      support: clean(data.get("support")),
      name: clean(data.get("name")),
      brand: clean(data.get("brand")),
      email: clean(data.get("email")),
      phoneDigits: phone,
      whatsapp: phone ? `${clean(data.get("cc"))} ${phone}` : "",
      site: normalizeSite(data.get("site")),
    };
  };

  const validate = (a) => {
    const missing = [];
    if (!a.name) missing.push(["your full name", "bookName"]);
    if (!a.brand) missing.push(["your brand or company name", "bookBrand"]);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email)) missing.push(["a valid email address", "bookEmail"]);
    if (a.phoneDigits.length < 8) missing.push(["your WhatsApp number", "bookPhone"]);
    // Needs a real domain before the dot: "https://.com" is turned away.
    if (!/^https?:\/\/[^\s./]+(\.[^\s./]+)*\.[a-z]{2,}(\/\S*)?$/i.test(a.site)) missing.push(["your website or store URL", "bookSite"]);
    return missing;
  };

  // Everything they told us, as one tidy note for the Calendly booking.
  const brief = (a) => [
    `Brand: ${a.brand}`,
    `Website: ${a.site}`,
    `Role: ${a.role}`,
    `Monthly Meta spend: ${a.spend}`,
    `Primary objective: ${a.objective}`,
    `Support needed: ${a.support}`,
    `WhatsApp: ${a.whatsapp}`,
  ].join("\n");

  /* ---------- Calendly, embedded ---------- */
  let calendlyScript;
  let slowTimer;
  const loadCalendly = () => {
    if (window.Calendly) return Promise.resolve();
    if (!calendlyScript) {
      calendlyScript = new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = CALENDLY_SCRIPT;
        s.async = true;
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
      });
    }
    return calendlyScript;
  };

  const showCalendar = (a) => {
    const signature = [a.name, a.email, brief(a)].join("|");
    $("bookCalWho").textContent = `${a.name} · ${a.brand}`;
    // Prefill rides on the URL: Calendly reads name, email and a1 (the
    // first booking question) directly. encodeURIComponent, not
    // URLSearchParams, because the widget re-encodes the URL and a "+"
    // for a space would reach the form as a literal "+".
    const prefill = `name=${encodeURIComponent(a.name)}&email=${encodeURIComponent(a.email)}&a1=${encodeURIComponent(brief(a))}`;
    $("bookCalFallbackLink").href = `${CALENDLY_URL}?${prefill}`;
    show(steps.length);
    if (calLoadedFor === signature) return;

    calFrame.querySelectorAll("iframe, .calendly-inline-widget").forEach((n) => n.remove());
    $("bookCalLoading").hidden = false;
    $("bookCalFallback").hidden = true;
    clearTimeout(slowTimer);
    slowTimer = setTimeout(() => { $("bookCalFallback").hidden = false; }, 12000);

    loadCalendly().then(() => {
      // Brand colours apply on paid Calendly plans; free plans ignore them.
      const url = `${CALENDLY_URL}?hide_gdpr_banner=1&hide_event_type_details=1` +
        `&background_color=0c1210&text_color=f4f5f1&primary_color=34d07c&${prefill}`;
      const holder = document.createElement("div");
      holder.className = "calendly-inline-widget";
      calFrame.appendChild(holder);
      window.Calendly.initInlineWidget({
        url,
        parentElement: holder,
        utm: { utmSource: "website", utmMedium: "booking-popup", utmCampaign: "strategy-call" },
      });
      calLoadedFor = signature;
      // Backup for the loading cover: lift it once the frame itself loads.
      const frame = holder.querySelector("iframe");
      if (frame) frame.addEventListener("load", () => {
        clearTimeout(slowTimer);
        setTimeout(() => { $("bookCalLoading").hidden = true; $("bookCalFallback").hidden = true; }, 400);
      }, { once: true });
    }).catch(() => {
      clearTimeout(slowTimer);
      $("bookCalLoading").hidden = true;
      $("bookCalFallback").hidden = false;
    });
  };

  // Calendly talks to the page through postMessage. The confirmation
  // appears only when it reports a real, completed booking.
  window.addEventListener("message", (e) => {
    if (!/^https:\/\/([a-z0-9-]+\.)?calendly\.com$/.test(e.origin)) return;
    const evt = e.data && e.data.event;
    if (!evt || typeof evt !== "string") return;
    // Any message from Calendly means the calendar is up. (It doesn't
    // always send event_type_viewed, but page_height always arrives.)
    if (evt.indexOf("calendly.") === 0) {
      clearTimeout(slowTimer);
      $("bookCalLoading").hidden = true;
      $("bookCalFallback").hidden = true;
    }
    if (evt === "calendly.event_scheduled") {
      booked = true;
      const a = collect();
      track("book_strategy_call", { spend: a.spend, support: a.support });
      const scheduleId = newEventId("schedule");
      fbTrack("Schedule", { content_name: "Strategy call" }, scheduleId);
      relayCapi(a, capiBlock("Schedule", scheduleId));
      head.hidden = true;
      progress.hidden = true;
      cal.hidden = true;
      backBtn.hidden = true;
      dialog.classList.remove("is-wide");
      $("bookDoneNote").textContent = a.email ? `A calendar invite is on its way to ${a.email}.` : "";
      done.hidden = false;
      $("bookDoneClose").focus();
    }
  });

  /* ---------- contact step submit ---------- */
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const a = collect();
    const missing = validate(a);
    if (missing.length) {
      const words = missing.map((m) => m[0]);
      const list = words.length > 1 ? words.slice(0, -1).join(", ") + " and " + words[words.length - 1] : words[0];
      errorEl.textContent = "Please add " + list + ".";
      errorEl.hidden = false;
      $(missing[0][1]).focus();
      return;
    }

    const leadId = newEventId("lead");
    // Hidden field a person never sees; bots fill it. Their submission is
    // dropped quietly and they still see the calendar, so they learn nothing.
    const isBot = !!(form.elements.company_fax && form.elements.company_fax.value);

    if (SHEET_WEB_APP_URL && !isBot) {
      // Apps Script web apps send no CORS headers, so this is fire and
      // forget: the response can't be read, but the row still gets logged.
      fetch(SHEET_WEB_APP_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({
          role: a.role,
          spend: a.spend,
          objective: a.objective,
          bottleneck: a.objective, // the sheet's existing "bottleneck" column
          support: a.support,
          name: a.name,
          brand: a.brand,
          email: a.email,
          whatsapp: a.whatsapp,
          site: a.site,
          source: "booking-popup",
          capi: window.GK_TRACKING_LIVE ? capiBlock("Lead", leadId) : undefined,
        }),
      }).catch(() => {});
    }
    track("generate_lead", { spend: a.spend, support: a.support });
    fbMatch(a);
    fbTrack("Lead", { content_name: "Strategy call form" }, leadId);
    showCalendar(a);
  });
})();
