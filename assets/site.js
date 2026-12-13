(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("nomo");
  const D = window.QUILLON || { events: [], plans: [] };

  /* header + menu */
  const hdr = $("#hdr");
  const onScroll = () => hdr && hdr.classList.toggle("is-stuck", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  const sheet = $("#sheet"), opener = $("[data-open]");
  const setMenu = (open) => {
    if (!sheet) return;
    sheet.classList.toggle("is-open", open);
    opener.setAttribute("aria-expanded", open);
    document.body.style.overflow = open ? "hidden" : "";
    if (open) $("[data-close]", sheet).focus(); else if (document.activeElement && sheet.contains(document.activeElement)) opener.focus();
  };
  opener && opener.addEventListener("click", () => setMenu(true));
  $$("[data-close]", sheet || document).forEach((b) => b.addEventListener("click", () => setMenu(false)));
  $$("a", sheet || document).forEach((a) => a.addEventListener("click", () => setMenu(false)));
  addEventListener("keydown", (e) => {
    if (!sheet || !sheet.classList.contains("is-open")) return;
    if (e.key === "Escape") return setMenu(false);
    if (e.key !== "Tab") return;
    const f = $$("a,button", sheet).filter((x) => x.offsetParent !== null); if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  addEventListener("resize", () => { if (innerWidth > 980 && sheet && sheet.classList.contains("is-open")) setMenu(false); });

  /* reveal */
  const rv = $$(".rv");
  if (RM || !("IntersectionObserver" in window)) rv.forEach((n) => n.classList.add("in"));
  else {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
    rv.forEach((n) => io.observe(n));
  }

  /* hero pipeline: p1 800 -> splash 800 -> p2 800 -> idle 1000 */
  const pipe = $("#pipe");
  if (pipe) {
    const nS = $("#n-sig"), nQ = $("#n-q"), nO = $("#n-ok"), splash = $("#splash");
    const b1 = $("#beam1"), b2 = $("#beam2"), grad = $("#bg");
    const mid = (el, p) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2 - p.left, r.top + r.height / 2 - p.top]; };
    const layout = () => {
      const p = pipe.getBoundingClientRect(); const a = mid(nS, p), m = mid(nQ, p), z = mid(nO, p);
      const d = `M ${a[0]},${a[1]} L ${m[0]},${m[1]} L ${z[0]},${z[1]}`;
      b1.setAttribute("d", d); b2.setAttribute("d", d);
    };
    layout(); addEventListener("resize", layout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
    const setBeams = (o) => { b1.style.opacity = o ? ".6" : "0"; b2.style.opacity = o ? "1" : "0"; };
    const setGrad = (pc) => { const c = pc * 100; grad.setAttribute("x1", c - 5 + "%"); grad.setAttribute("x2", c + 5 + "%"); grad.setAttribute("y1", "0%"); grad.setAttribute("y2", "0%"); };
    if (RM) { setBeams(false); nS.classList.add("is-on"); nO.classList.add("is-on"); }
    else {
      let st = "p1", t0 = performance.now(), raf;
      const loop = (now) => {
        const el = now - t0;
        if (st === "p1") { const p = Math.min(el / 800, 1) * 0.5; setGrad(p); nS.classList.toggle("is-on", p < 0.4); if (el >= 800) { st = "splash"; t0 = now; setBeams(false); splash.classList.add("animate"); } }
        else if (st === "splash") { if (el >= 800) { st = "p2"; t0 = now; splash.classList.remove("animate"); setBeams(true); } }
        else if (st === "p2") { const p = 0.5 + Math.min(el / 800, 1) * 0.5; setGrad(p); nO.classList.toggle("is-on", p > 0.6); if (el >= 800) { nO.classList.remove("is-on"); st = "idle"; t0 = now; } }
        else if (el >= 1000) { st = "p1"; t0 = now; }
        raf = requestAnimationFrame(loop);
      };
      const start = () => { if (!raf) { t0 = performance.now(); raf = requestAnimationFrame(loop); } };
      const stop = () => { cancelAnimationFrame(raf); raf = 0; };
      document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
      start();
    }
  }

  /* live event feed */
  const feed = $("#feed");
  if (feed) {
    const detail = $("#detail");
    const cap = (s) => s[0].toUpperCase() + s.slice(1);
    const map = {}; D.events.forEach((e) => (map[e.id] = e));
    const row = (e, p) => `<button class="ev ev--${e.sev}" type="button" data-id="${e.id}" aria-pressed="${p}"><span class="ev__t">${e.t}</span><span class="ev__s" title="${e.sev}"></span><span class="ev__m"><b>${e.title}</b><span>${e.host}</span></span><span class="st st--${e.st}">${cap(e.st)}</span></button>`;
    const showDetail = (e) => {
      detail.innerHTML = `<div class="tag">${cap(e.sev)} severity</div><h3>${e.title}</h3><p class="ex">${e.host}</p><dl><div><dt>What happened</dt><dd>${e.what}</dd></div><div><dt>How it was handled</dt><dd>${e.how}</dd></div><div><dt>Time to contain</dt><dd>${e.mins === "in progress" ? "In progress" : e.mins + " min"}</dd></div></dl><div class="detail__path"><b>Event</b><i></i><b>Quillon</b><i></i><b>${e.st === "investigating" ? "Under review" : e.st === "dismissed" ? "Dismissed" : "Contained"}</b></div>`;
    };
    let filter = "all", paused = RM, hold = false, n = 0, clock = 14 * 60 + 8;
    const pauseBtn = $("#live-pause"), dot = $("#live-dot");
    const syncPause = () => { pauseBtn.setAttribute("aria-pressed", paused); pauseBtn.textContent = paused ? "Resume" : "Pause"; dot.classList.toggle("dot--live", !paused && !RM); };
    syncPause();
    const applyFilter = () => $$(".ev", feed).forEach((b) => (b.hidden = !(filter === "all" || map[b.dataset.id].st === filter)));
    const select = (id) => { $$(".ev", feed).forEach((b) => b.setAttribute("aria-pressed", b.dataset.id === id)); showDetail(map[id]); };
    feed.addEventListener("click", (ev) => { const b = ev.target.closest(".ev"); if (b) select(b.dataset.id); });
    $$("[data-f]").forEach((c) => c.addEventListener("click", () => { filter = c.dataset.f; $$("[data-f]").forEach((x) => x.setAttribute("aria-pressed", x === c)); applyFilter(); }));
    pauseBtn.addEventListener("click", () => { paused = !paused; syncPause(); });
    ["mouseenter", "focusin"].forEach((t) => feed.addEventListener(t, () => (hold = matchMedia("(hover:hover)").matches)));
    ["mouseleave", "focusout"].forEach((t) => feed.addEventListener(t, () => (hold = false)));
    const pool = D.events.filter((e) => e.st !== "investigating");
    setInterval(() => {
      if (paused || hold || document.hidden) return;
      const src = pool[n % pool.length]; n++;
      clock += 1 + (n % 3); const t = String(Math.floor(clock / 60) % 24).padStart(2, "0") + ":" + String(clock % 60).padStart(2, "0");
      const e = { ...src, id: src.id + "-n" + n, t };
      map[e.id] = e;
      feed.insertAdjacentHTML("afterbegin", row(e, false));
      feed.firstElementChild.classList.add("is-new");
      while (feed.children.length > 30) feed.lastElementChild.remove();
      applyFilter();
    }, 4800);
  }

  /* tabs (platform) */
  const tablist = $('[role="tablist"]');
  if (tablist) {
    const tabs = $$('[role="tab"]', tablist);
    const act = (t, focus) => { tabs.forEach((x) => { const on = x === t; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1; $("#" + x.getAttribute("aria-controls")).hidden = !on; }); if (focus) t.focus(); };
    tabs.forEach((t, i) => { t.tabIndex = i ? -1 : 0; t.addEventListener("click", () => act(t)); t.addEventListener("keydown", (e) => { if (e.key === "Home" || e.key === "End") { e.preventDefault(); act(tabs[e.key === "Home" ? 0 : tabs.length - 1], true); return; } const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k) { e.preventDefault(); act(tabs[(i + k + tabs.length) % tabs.length], true); } }); });
    const h = location.hash.replace("#", ""); const hit = tabs.find((t) => t.id === "tab-" + h); if (hit) act(hit);
  }

  /* pricing calculator */
  const dev = $("#dev");
  if (dev) {
    let bill = "year";
    const fmt = (v, d = 0) => "$" + v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
    const calc = () => {
      const n = +dev.value, plan = D.plans.find((p) => p.id === $("#plan").value);
      const vol = n > 500 ? 0.9 : 1, yr = bill === "year" ? 0.85 : 1;
      const pd = plan.price * vol * yr, tot = pd * n;
      $("#dev-v").textContent = n.toLocaleString("en-US");
      $("#tot").textContent = fmt(Math.round(tot));
      $("#pd").textContent = fmt(pd, 2);
      $("#dn").textContent = n.toLocaleString("en-US");
      $("#vd").textContent = n > 500 ? "10% applied" : "none";
      $("#yr").textContent = fmt(Math.round(tot) * 12);
    };
    dev.addEventListener("input", calc); $("#plan").addEventListener("change", calc);
    $$(".seg button").forEach((b) => b.addEventListener("click", () => { bill = b.dataset.b; $$(".seg button").forEach((x) => x.setAttribute("aria-pressed", x === b)); calc(); }));
    calc();
  }

  /* resources filter */
  const arts = $("#arts");
  if (arts) {
    let cat = "all"; const q = $("#q");
    const run = () => {
      const s = q.value.trim().toLowerCase(); let n = 0;
      $$("a.art", arts).forEach((a) => { const ok = (cat === "all" || a.dataset.cat === cat) && (!s || a.dataset.s.includes(s)); a.hidden = !ok; if (ok) n++; });
      $("#count").textContent = n + (n === 1 ? " article" : " articles"); $("#none").hidden = n > 0;
    };
    $$("[data-c]").forEach((c) => c.addEventListener("click", () => { cat = c.dataset.c; $$("[data-c]").forEach((x) => x.setAttribute("aria-pressed", x === c)); run(); }));
    q.addEventListener("input", run);
  }

  /* forms */
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const bad = (f, on) => f.classList.toggle("is-bad", on);
  const checkField = (el) => {
    const f = el.closest(".fld"); let ok = true;
    if (el.type === "radio") { const g = $$(`input[name="${el.name}"]`, el.form); ok = g.some((x) => x.checked); }
    else if (el.type === "email") ok = EMAIL.test(el.value.trim());
    else if (el.type === "number") ok = el.value !== "" && +el.value >= +el.min && +el.value <= +el.max;
    else if (el.minLength > 0) ok = el.value.trim().length >= el.minLength;
    else if (el.required) ok = el.value.trim() !== "";
    bad(f, !ok); el.setAttribute("aria-invalid", !ok);
    return ok;
  };
  const validate = (scope) => {
    const els = $$("input:not([type=radio]),select,textarea", scope).filter((e) => e.required);
    const radios = [...new Set($$("input[type=radio]", scope).map((r) => r.name))].map((n) => $(`input[name="${n}"]`, scope));
    let first = null;
    [...els, ...radios].forEach((e) => { if (!checkField(e) && !first) first = e; });
    if (first) first.focus();
    return !first;
  };
  document.addEventListener("input", (e) => { const f = e.target.closest(".fld.is-bad"); if (f) checkField(e.target); });
  document.addEventListener("change", (e) => { const f = e.target.closest(".fld.is-bad"); if (f) checkField(e.target); });
  const summary = (form, pairs) => pairs.map(([l, n]) => { const el = form.elements[n]; const v = el.length !== undefined && el.type === undefined ? ($(`input[name="${n}"]:checked`, form) || {}).value : el.value; return v ? `<div><dt>${l}</dt><dd></dd></div>` : ""; });
  const fillSum = (dl, form, pairs) => {
    dl.innerHTML = "";
    pairs.forEach(([l, n]) => {
      const el = form.elements[n]; const v = el instanceof RadioNodeList ? el.value : el.value;
      if (!v) return;
      const row = document.createElement("div"); const dt = document.createElement("dt"); const dd = document.createElement("dd");
      dt.textContent = l; dd.textContent = v; row.append(dt, dd); dl.append(row);
    });
  };

  const df = $("#df");
  if (df) {
    let step = 1;
    const steps = $$("[data-step]", df), st = $$("#stepper li"), next = $("#d-next"), back = $("#d-back");
    const show = (n) => {
      step = n;
      steps.forEach((s) => (s.hidden = +s.dataset.step !== n));
      st.forEach((li, i) => { li.classList.toggle("is-on", i + 1 === n); li.classList.toggle("is-done", i + 1 < n); });
      back.hidden = n === 1; next.textContent = n === 3 ? "Request demo" : "Next";
      const h = steps[n - 1]; const f = $("input,select", h); if (f && document.activeElement !== f) { try { f.focus({ preventScroll: true }); } catch (_) {} }
      $("#demo-form").scrollIntoView({ block: "start", behavior: RM ? "auto" : "smooth" });
    };
    back.addEventListener("click", () => show(step - 1));
    df.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!validate(steps[step - 1])) return;
      if (step < 3) return show(step + 1);
      $("#o-name").textContent = df.elements.name.value.trim().split(" ")[0];
      fillSum($("#sum"), df, [["Name", "name"], ["Email", "email"], ["Role", "role"], ["Company", "company"], ["Devices", "devices"], ["Sector", "sector"], ["Main concern", "concern"], ["Time", "slot"], ["Note", "note"]]);
      $("#demo-form").hidden = true; const dn = $("#demo-done"); dn.hidden = false; dn.focus(); dn.scrollIntoView({ block: "start" });
    });
    $("#d-edit").addEventListener("click", () => { $("#demo-done").hidden = true; $("#demo-form").hidden = false; show(1); });
  }
  const cf = $("#cf");
  if (cf) {
    cf.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!validate(cf)) return;
      $("#c-o").textContent = cf.elements.name.value.trim().split(" ")[0];
      fillSum($("#c-sum"), cf, [["Name", "name"], ["Email", "email"], ["Topic", "topic"], ["Message", "message"]]);
      $("#cf-box").hidden = true; const dn = $("#cf-done"); dn.hidden = false; dn.focus(); dn.scrollIntoView({ block: "start" });
    });
    $("#c-edit").addEventListener("click", () => { $("#cf-done").hidden = true; $("#cf-box").hidden = false; });
  }
})();
