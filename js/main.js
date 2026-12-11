/* Partwise landing — interactions (no framework). */
(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- smooth scroll for in-page links (prototype connections) ---------- */
  function scrollToEl(el, focusEl) {
    if (!el) return;
    el.scrollIntoView({ behavior: reduce.matches ? "auto" : "smooth", block: "start" });
    if (focusEl) {
      // focus after the scroll settles, without a second jump
      setTimeout(function () { focusEl.focus({ preventScroll: true }); }, reduce.matches ? 0 : 550);
    }
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest("a[data-scroll]");
    if (!a) return;
    var id = a.getAttribute("href");
    if (!id || id.charAt(0) !== "#") return;
    var target = id === "#top" ? document.body : document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    if (target.tagName === "DETAILS") target.open = true;
    var f = a.getAttribute("data-focus");
    scrollToEl(id === "#top" ? $("#top") : target, f ? document.getElementById(f) : null);
    history.replaceState(null, "", id === "#top" ? location.pathname : id);
  });

  /* ---------- current section in nav ---------- */
  var navLinks = $$(".nav__links a");
  if ("IntersectionObserver" in window) {
    var map = {};
    navLinks.forEach(function (a) { map[a.getAttribute("href").slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var a = map[en.target.id];
        if (a && en.isIntersecting) {
          navLinks.forEach(function (x) { x.removeAttribute("aria-current"); });
          a.setAttribute("aria-current", "true");
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(map).forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* ---------- hero scales down on narrower screens (design is a 1440 composition) ---------- */
  var hero = $(".hero"), stage = $(".hero__stage");
  function fitHero() {
    // ≤760 px: mobile hero composition (390 × 1010, Figma 309:2837); otherwise the 1440 × 980 desktop one
    var w = document.documentElement.clientWidth, mobile = w <= 760;
    var s = Math.min(1, w / (mobile ? 390 : 1440));
    stage.style.setProperty("--hero-scale", s);
    hero.style.height = ((mobile ? 1010 : 980) * s) + "px";
    var how = $(".how__stage");
    if (how) how.style.setProperty("--how-scale", Math.min(1, how.clientWidth / 788));
  }
  window.addEventListener("resize", fitHero);
  fitHero();

  /* ---------- pause looping illustrations off-screen ---------- */
  if ("IntersectionObserver" in window) {
    var vis = new IntersectionObserver(function (es) {
      es.forEach(function (e) { e.target.classList.toggle("is-offscreen", !e.isIntersecting); });
    }, { rootMargin: "200px 0px" });
    $$(".hero__illus, .card__stage, .how__stage").forEach(function (el) { vis.observe(el); });
  }

  /* ---------- enquiry form ---------- */
  var form = $("#enquiry-form");
  var part = $("#part"), qty = $("#qty"), email = $("#email");
  var partList = $("#part-list"), partsBox = $("#parts");
  var partErr = $("#part-error"), qtyErr = $("#qty-error"), emailErr = $("#email-error");
  var partHelper = $("#part-helper");
  var submit = $("#submit"), submitLabel = $(".form__submit-label");
  var success = $("#success"), status = $("#form-status");
  var listMode = false;

  // Any manufacturer part number format is accepted (LM317T, STM32F103C8T6, SPBW06F-12, 2N2222A).
  // Only values that cannot be a part number are blocked: under 3 characters, no letters/digits, or absurdly long.
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var TUBE = 14;
  function partOk(v) { return v.length >= 3 && v.length <= 40 && /[A-Z0-9]/i.test(v); }
  function partMsg(vals) {
    if (!vals.length) return "Enter a part number, e.g. LM317T or SPBW06F-12.";
    var bad = vals.filter(function (v) { return !partOk(v); });
    if (!bad.length) return "";
    return (vals.length > 1 ? "Check " + bad.join(", ") + ": " : "") + "Too short for a part number. Use at least 3 characters, e.g. LM317T or SPBW06F-12.";
  }
  function qtyNum(v) { return v.replace(/[\s,'’_]/g, ""); }
  function qtyMsg(v) {
    v = qtyNum(v);
    if (!v) return "Enter a quantity, e.g. 140.";
    if (!/^\d+$/.test(v) || +v < 1) return "Enter a whole number of units, e.g. 140.";
    return "";
  }
  function emailMsg(v) {
    v = v.trim();
    if (!v) return "Enter your email.";
    if (!EMAIL.test(v)) return "Check the email, e.g. you@company.com.";
    return "";
  }
  function tubeHint(v) {
    v = qtyNum(v);
    if (!/^\d+$/.test(v) || +v < 1) return "Supplied in factory tubes of " + TUBE + " pcs.";
    var n = +v, t = Math.floor(n / TUBE);
    if (n % TUBE === 0) return n + " pcs = " + t + " factory tube" + (t === 1 ? "" : "s") + " of " + TUBE + ".";
    var up = (t + 1) * TUBE;
    return "Supplied in tubes of " + TUBE + ". Nearest full tubes: " + (t ? t * TUBE + " or " : "") + up + " pcs. The quote confirms packing.";
  }
  function newRef() {
    var d = new Date();
    return "PW-" + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0") + "-" + String(Math.floor(1000 + Math.random() * 9000));
  }

  function setError(input, el, msg) {
    if (msg) { el.textContent = msg; el.hidden = false; input.setAttribute("aria-invalid", "true"); }
    else { el.textContent = ""; el.hidden = true; input.removeAttribute("aria-invalid"); }
  }
  function partValues() {
    if (listMode) return partList.value.split(/[\n,;]+/).map(function (s) { return s.trim(); }).filter(Boolean);
    return $$("input", partsBox).map(function (i) { return i.value.trim(); }).filter(Boolean);
  }
  function validatePart() { var m = partMsg(partValues()); setError(listMode ? partList : part, partErr, m); return !m; }
  function validateQty() { var m = qtyMsg(qty.value); setError(qty, qtyErr, m); return !m; }
  function validateEmail() { var m = emailMsg(email.value); setError(email, emailErr, m); return !m; }
  var qtyHelper = $("#qty-helper");
  qty.addEventListener("input", function () { qtyHelper.textContent = tubeHint(qty.value); });
  // Inline errors appear after submit or on leaving a field (as on board 276:5497)
  var touched = {};
  [[part, validatePart], [partList, validatePart], [qty, validateQty], [email, validateEmail]].forEach(function (p) {
    p[0].addEventListener("blur", function () { if (p[0].value.trim()) { touched[p[0].id] = true; p[1](); } });
    p[0].addEventListener("input", function () { if (touched[p[0].id] || p[0].getAttribute("aria-invalid")) p[1](); });
  });
  part.addEventListener("input", function () { if (partHelper.dataset.mpn && part.value.trim().toUpperCase() !== partHelper.dataset.mpn) { partHelper.hidden = true; } });

  $("#add-part").addEventListener("click", function () {
    if (listMode) $("#paste-list").click();
    var n = $$("input", partsBox).length + 1;
    var i = document.createElement("input");
    i.className = "input"; i.type = "text"; i.name = "part-" + n; i.autocomplete = "off"; i.spellcheck = false;
    i.placeholder = "e.g. SPBW06G-05"; i.setAttribute("aria-label", "Part number " + n);
    i.addEventListener("input", function () { if (part.getAttribute("aria-invalid")) validatePart(); });
    partsBox.appendChild(i); i.focus();
  });
  $("#paste-list").addEventListener("click", function () {
    // compute values from inputs before switching
    if (!listMode) { var vals = $$("input", partsBox).map(function (i) { return i.value.trim(); }).filter(Boolean); partList.value = vals.join("\n"); }
    listMode = !listMode;
    partsBox.hidden = listMode; partList.hidden = !listMode;
    this.textContent = listMode ? "Enter one by one" : "Paste a list";
    if (!listMode) { var v = partList.value.split(/[\n,;]+/).map(function (s) { return s.trim(); }).filter(Boolean); part.value = v[0] || ""; }
    (listMode ? partList : part).focus();
    setError(part, partErr, ""); partList.removeAttribute("aria-invalid");
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    touched.part = touched.qty = touched.email = true;
    var ok = [validatePart(), validateQty(), validateEmail()];
    if (ok.indexOf(false) !== -1) {
      var first = [listMode ? partList : part, qty, email][ok.indexOf(false)];
      first.focus();
      status.textContent = "Please correct the highlighted fields.";
      return;
    }
    // Sending (simulated — no backend)
    submit.disabled = true; submit.setAttribute("aria-busy", "true");
    submitLabel.textContent = "Sending…";
    status.textContent = "Sending your enquiry…";
    var parts = partValues().map(function (s) { return s.toUpperCase(); });
    var q = qtyNum(qty.value), mail = email.value.trim();
    setTimeout(function () {
      form.hidden = true;
      $("#success-summary").innerHTML = "";
      $("#success-summary").append(parts.join(", ") + " · " + q + " pcs", document.createElement("br"), mail);
      $("#success-ref").textContent = "Reference " + newRef();
      $("#success-text").textContent = "A manager replies to " + mail + " within one business day (Mon–Fri, 9:00\u2060–\u206018:00 Kyiv time) with price, lead time and supply terms.";
      success.hidden = false;
      success.focus();
      status.textContent = "Enquiry sent.";
      submit.disabled = false; submit.removeAttribute("aria-busy"); submitLabel.textContent = "Request a quote";
    }, 1200);
  });

  $("#send-another").addEventListener("click", function () {
    var keepEmail = email.value;
    form.reset(); email.value = keepEmail;
    $$("input", partsBox).slice(1).forEach(function (i) { i.remove(); });
    if (listMode) $("#paste-list").click();
    partHelper.hidden = true; touched = {}; qtyHelper.textContent = tubeHint("");
    [[part, partErr], [qty, qtyErr], [email, emailErr]].forEach(function (p) { setError(p[0], p[1], ""); });
    success.hidden = true; form.hidden = false;
    part.focus();
  });

  /* ---------- "Request price" on a card → pre-fill the part number, focus Quantity ---------- */
  $$("[data-request]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var card = btn.closest(".card");
      if (!success.hidden) $("#send-another").click();
      if (listMode) $("#paste-list").click();
      var mpn = card.dataset.mpn;
      part.value = mpn; setError(part, partErr, "");
      partHelper.textContent = "Selected in catalogue · " + card.dataset.in + " in, " + card.dataset.out + " out";
      partHelper.dataset.mpn = mpn; partHelper.hidden = false;
      scrollToEl($("#enquiry"), qty);
    });
  });

  /* ---------- Quick request under the hero → sends directly, confirms in place ---------- */
  var qForm = $("#quick-form"), qSent = $("#quick-sent");
  var qFields = [
    [$("#q-part"), $("#q-part-error"), function (v) { return partMsg(v.trim() ? [v.trim()] : []); }],
    [$("#q-qty"), $("#q-qty-error"), qtyMsg],
    [$("#q-email"), $("#q-email-error"), emailMsg]
  ];
  var qTouched = false;
  function qValidate() {
    var firstBad = null;
    qFields.forEach(function (f) { var m = f[2](f[0].value); setError(f[0], f[1], m); if (m && !firstBad) firstBad = f[0]; });
    return firstBad;
  }
  qFields.forEach(function (f) {
    f[0].addEventListener("input", function () { if (qTouched || f[0].getAttribute("aria-invalid")) setError(f[0], f[1], f[2](f[0].value)); });
  });
  qForm.addEventListener("submit", function (e) {
    e.preventDefault();
    qTouched = true;
    var bad = qValidate();
    if (bad) { bad.focus(); status.textContent = "Please correct the highlighted fields."; return; }
    var btn = $("#q-submit"), lbl = $(".q-submit-label");
    btn.disabled = true; btn.setAttribute("aria-busy", "true"); lbl.textContent = "Sending…";
    status.textContent = "Sending your enquiry…";
    var mpn = qFields[0][0].value.trim().toUpperCase(), q = qtyNum(qFields[1][0].value), mail = qFields[2][0].value.trim();
    setTimeout(function () {
      var qTitle = $("#quick-sent-title"), qWhat = document.createElement("span");
      qWhat.className = "nowrap"; qWhat.textContent = mpn + " · " + q + " pcs";
      qTitle.textContent = "Enquiry sent · "; qTitle.appendChild(qWhat);
      $("#quick-sent-text").textContent = "A manager replies to " + mail + " within one business day. Reference " + newRef() + ".";
      qForm.hidden = true; qSent.hidden = false; qSent.focus();
      if (!email.value) email.value = mail;
      status.textContent = "Enquiry sent.";
      btn.disabled = false; btn.removeAttribute("aria-busy"); lbl.textContent = "Request a quote";
    }, 1000);
  });
  $("#quick-another").addEventListener("click", function () {
    var keep = qFields[2][0].value;
    qForm.reset(); qFields[2][0].value = keep; qTouched = false;
    qFields.forEach(function (f) { setError(f[0], f[1], ""); });
    qSent.hidden = true; qForm.hidden = false; qFields[0][0].focus();
  });
})();
