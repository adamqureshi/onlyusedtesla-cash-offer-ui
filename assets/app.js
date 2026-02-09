/* Only Used Tesla – Cash Offer Intake (Prototype)
   - No backend
   - Saves form values to localStorage
   - Basic VIN decode (year/make/model) + a demo VIN shortcut
*/

(() => {
  const STORAGE_KEY = "ONLYUSEDTESLA_CASH_OFFER_V1";
  const TOTAL_STEPS = 6;
  const DEMO_VIN = "5YJSA1E58TF554179";

  const el = (sel, root = document) => root.querySelector(sel);
  const elAll = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const form = el("#offerForm");
  const progressBar = el("#progressBar");
  const stepLabel = el("#stepLabel");
  const stepHint = el("#stepHint");
  const backBtn = el("#backBtn");
  const topBackBtn = el(".topbar__back");
  const nextBtn = el("#nextBtn");
  const autosavePill = el("#autosavePill");

  let currentStep = 1;
  let state = loadState();

  const stepHints = {
    1: "Start with your VIN (17 characters).",
    2: "Confirm details and add odometer + financing.",
    3: "Quick condition picks. Notes are optional.",
    4: "Optional photos (recommended).",
    5: "Where should we send your offer?",
    6: "Review and generate a shareable summary."
  };

  function normalizeVin(v) {
    return (v || "").toUpperCase().replace(/\s+/g, "");
  }

  function isValidVin(v) {
    const vin = normalizeVin(v);
    // VIN excludes I, O, Q
    return /^[A-HJ-NPR-Z0-9]{17}$/.test(vin);
  }

  function yearFromCode(code) {
    const map = {
      A: 2010, B: 2011, C: 2012, D: 2013, E: 2014,
      F: 2015, G: 2016, H: 2017, J: 2018, K: 2019,
      L: 2020, M: 2021, N: 2022, P: 2023, R: 2024,
      S: 2025, T: 2026, V: 2027, W: 2028, X: 2029,
      Y: 2030
    };
    return map[code] || "";
  }

  function modelFromCode(code) {
    const map = {
      S: "Model S",
      3: "Model 3",
      X: "Model X",
      Y: "Model Y",
      C: "Cybertruck"
    };
    return map[code] || "Tesla (unknown model)";
  }

  function makeFromWmi(wmi) {
    const teslaWmis = ["5YJ", "7SA", "LRW", "XP7"]; // prototype-level coverage
    return teslaWmis.includes(wmi) ? "Tesla" : "Unknown";
  }

  function decodeVin(vinRaw) {
    const vin = normalizeVin(vinRaw);

    // Demo shortcut: fills everything to match your screenshots
    if (vin === DEMO_VIN) {
      return {
        vin,
        year: 2026,
        make: "Tesla",
        model: "Model S",
        trim: "Model S Long Range",
        color: "Stealth Grey"
      };
    }

    if (!isValidVin(vin)) return null;

    const wmi = vin.slice(0, 3);
    const yearCode = vin[9]; // 10th character
    const modelCode = vin[3]; // prototype heuristic

    const decoded = {
      vin,
      year: yearFromCode(yearCode),
      make: makeFromWmi(wmi),
      model: modelFromCode(modelCode),
      trim: "",
      color: ""
    };

    return decoded;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { __step: 1, photos: {} };
      const parsed = JSON.parse(raw);
      return { __step: 1, photos: {}, ...parsed };
    } catch {
      return { __step: 1, photos: {} };
    }
  }

  function saveState(partial = {}) {
    state = { ...state, ...partial, __step: currentStep };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      flashAutosave();
    } catch {
      // ignore (storage full / blocked)
    }
  }

  let autosaveTimer = null;
  function flashAutosave() {
    if (!autosavePill) return;
    autosavePill.textContent = "Saved";
    autosavePill.style.opacity = "1";
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => {
      autosavePill.textContent = "Autosaved";
      autosavePill.style.opacity = "0.85";
    }, 700);
  }

  function setError(id, msg) {
    const e = el("#" + id);
    if (!e) return;
    e.textContent = msg || "";
  }

  function clearStepErrors(step) {
    const stepEl = el(`.step[data-step="${step}"]`);
    if (!stepEl) return;
    elAll(".error", stepEl).forEach(n => (n.textContent = ""));
  }

  function showStep(step, opts = { scroll: true }) {
    currentStep = Math.max(1, Math.min(TOTAL_STEPS, step));

    elAll(".step").forEach(s => s.classList.remove("is-active"));
    const active = el(`.step[data-step="${currentStep}"]`);
    if (active) active.classList.add("is-active");

    // Update progress UI
    const pct = Math.round((currentStep / TOTAL_STEPS) * 1000) / 10;
    progressBar.style.width = pct + "%";
    const progressWrap = el(".progress");
    if (progressWrap) progressWrap.setAttribute("aria-valuenow", String(currentStep));

    stepLabel.textContent = `Step ${currentStep} of ${TOTAL_STEPS}`;
    stepHint.textContent = stepHints[currentStep] || "";

    // Update nav buttons
    backBtn.disabled = currentStep === 1;
    if (topBackBtn) topBackBtn.disabled = currentStep === 1;

    if (currentStep === TOTAL_STEPS) {
      nextBtn.textContent = "Submit";
    } else {
      nextBtn.textContent = "Next";
    }

    updateNextButtonDisabled();

    if (opts.scroll) {
      window.scrollTo({ top: 0, behavior: "auto" });
    }

    // Persist step
    saveState({});
    if (currentStep === 6) {
      buildReview();
    }
  }

  function hydrateInputsFromState() {
    // Simple fields
    const fields = [
      "vin", "trim", "color", "odometer",
      "accident_history", "vehicle_condition", "num_accidents", "num_keys",
      "notes", "first_name", "last_name", "email", "zip", "phone"
    ];

    fields.forEach(name => {
      const input = el(`[name="${name}"]`);
      if (!input) return;
      const v = state[name];
      if (v !== undefined && v !== null && v !== "") input.value = v;
    });

    // Radio groups
    const radios = ["financing", "has_damage", "aftermarket", "smoked"];
    radios.forEach(group => {
      const v = state[group];
      if (!v) return;
      const radio = el(`input[type="radio"][name="${group}"][value="${cssEscape(v)}"]`);
      if (radio) radio.checked = true;
    });

    // Interests checkboxes
    if (Array.isArray(state.interest)) {
      elAll(`input[type="checkbox"][name="interest"]`).forEach(cb => {
        cb.checked = state.interest.includes(cb.value);
      });
    }

    // Consent
    if (typeof state.consent === "boolean") {
      const consent = el("#consent");
      if (consent) consent.checked = state.consent;
    }

    // Decoded displays
    updateVehicleDisplays();
  }

  function updateVehicleDisplays() {
    el("#vinDisplay").textContent = state.decoded?.vin || normalizeVin(state.vin) || "—";
    el("#yearDisplay").textContent = state.decoded?.year || "—";
    el("#makeDisplay").textContent = state.decoded?.make || "—";
    el("#modelDisplay").textContent = state.decoded?.model || "—";
  }

  function readFormIntoState() {
    const data = new FormData(form);

    const next = {
      vin: normalizeVin(data.get("vin") || ""),
      trim: String(data.get("trim") || ""),
      color: String(data.get("color") || ""),
      odometer: String(data.get("odometer") || ""),
      financing: data.get("financing") ? String(data.get("financing")) : "",
      accident_history: String(data.get("accident_history") || ""),
      vehicle_condition: String(data.get("vehicle_condition") || ""),
      num_accidents: String(data.get("num_accidents") || ""),
      num_keys: String(data.get("num_keys") || ""),
      has_damage: data.get("has_damage") ? String(data.get("has_damage")) : "",
      aftermarket: data.get("aftermarket") ? String(data.get("aftermarket")) : "",
      smoked: data.get("smoked") ? String(data.get("smoked")) : "",
      notes: String(data.get("notes") || ""),
      first_name: String(data.get("first_name") || ""),
      last_name: String(data.get("last_name") || ""),
      email: String(data.get("email") || ""),
      zip: String(data.get("zip") || ""),
      phone: String(data.get("phone") || ""),
      consent: !!data.get("consent"),
      interest: data.getAll("interest").map(String)
    };

    saveState(next);
  }

  function validateStep(step) {
    clearStepErrors(step);
    readFormIntoState();

    if (step === 1) {
      const vin = normalizeVin(el("#vin").value);
      if (!isValidVin(vin)) {
        setError("vinError", "Enter a valid 17-character VIN.");
        return false;
      }
      // Decode and store
      const decoded = decodeVin(vin);
      if (!decoded) {
        setError("vinError", "That VIN doesn't look valid.");
        return false;
      }
      saveState({ vin, decoded });
      // Pre-fill optional fields from decode (if present)
      if (decoded.trim && !state.trim) el("#trim").value = decoded.trim;
      if (decoded.color && !state.color) el("#color").value = decoded.color;
      if (decoded.trim && !state.trim) saveState({ trim: decoded.trim });
      if (decoded.color && !state.color) saveState({ color: decoded.color });
      updateVehicleDisplays();
      return true;
    }

    if (step === 2) {
      let ok = true;

      const odo = String(el("#odometer").value || "").trim();
      if (!/^\d{1,8}$/.test(odo) || Number(odo) <= 0) {
        setError("odoError", "Enter your mileage as a number (e.g., 24500).");
        ok = false;
      }

      const financing = el(`input[name="financing"]:checked`);
      if (!financing) {
        setError("finError", "Select one.");
        ok = false;
      }

      return ok;
    }

    if (step === 3) {
      let ok = true;

      const reqSelects = [
        { id: "accident_history", err: "accError" },
        { id: "vehicle_condition", err: "condError" },
        { id: "num_accidents", err: "numAccError" },
        { id: "num_keys", err: "keysError" }
      ];
      reqSelects.forEach(s => {
        const v = String(el("#" + s.id).value || "");
        if (!v) { setError(s.err, "Select one."); ok = false; }
      });

      const reqRadios = [
        { name: "has_damage", err: "damageError" },
        { name: "aftermarket", err: "aftermarketError" },
        { name: "smoked", err: "smokedError" }
      ];
      reqRadios.forEach(r => {
        const picked = el(`input[name="${r.name}"]:checked`);
        if (!picked) { setError(r.err, "Select one."); ok = false; }
      });

      return ok;
    }

    if (step === 4) {
      // Photos optional
      return true;
    }

    if (step === 5) {
      let ok = true;

      const first = String(el("#first_name").value || "").trim();
      const last = String(el("#last_name").value || "").trim();
      const email = String(el("#email").value || "").trim();
      const zip = String(el("#zip").value || "").trim();
      const consent = el("#consent")?.checked;

      if (!first) { setError("firstError", "Required."); ok = false; }
      if (!last) { setError("lastError", "Required."); ok = false; }

      // Simple email validation
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setError("emailError", "Enter a valid email.");
        ok = false;
      }

      if (!/^\d{5}(-\d{4})?$/.test(zip)) {
        setError("zipError", "Enter a valid ZIP (e.g., 94107).");
        ok = false;
      }

      if (!consent) {
        setError("consentError", "Please agree to continue.");
        ok = false;
      }

      return ok;
    }

    if (step === 6) {
      // Final submit click
      return true;
    }

    return true;
  }

  function updateNextButtonDisabled() {
    // Keep the UI snappy: only enforce disable for steps with hard requirements
    let disable = false;

    if (currentStep === 1) {
      disable = !isValidVin(String(el("#vin").value || ""));
    }
    if (currentStep === 2) {
      const odoOk = /^\d{1,8}$/.test(String(el("#odometer").value || "").trim()) && Number(el("#odometer").value) > 0;
      const finOk = !!el('input[name="financing"]:checked');
      disable = !(odoOk && finOk);
    }
    if (currentStep === 3) {
      const selectsOk =
        !!el("#accident_history").value &&
        !!el("#vehicle_condition").value &&
        !!el("#num_accidents").value &&
        !!el("#num_keys").value;
      const radiosOk =
        !!el('input[name="has_damage"]:checked') &&
        !!el('input[name="aftermarket"]:checked') &&
        !!el('input[name="smoked"]:checked');
      disable = !(selectsOk && radiosOk);
    }
    if (currentStep === 5) {
      const first = String(el("#first_name").value || "").trim();
      const last = String(el("#last_name").value || "").trim();
      const email = String(el("#email").value || "").trim();
      const zip = String(el("#zip").value || "").trim();
      const consent = el("#consent")?.checked;
      const ok =
        first && last &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
        /^\d{5}(-\d{4})?$/.test(zip) &&
        !!consent;
      disable = !ok;
    }

    nextBtn.disabled = disable;
  }

  function buildReview() {
    readFormIntoState();
    updateVehicleDisplays();

    const c = el("#reviewContainer");
    if (!c) return;

    const decoded = state.decoded || {};
    const photos = state.photos || {};

    const photoCounts = Object.keys(photos).map(k => ({
      key: k,
      count: Array.isArray(photos[k]) ? photos[k].length : 0
    })).filter(x => x.count > 0);

    c.innerHTML = `
      <div class="reviewCard">
        <div class="reviewCard__title">Vehicle</div>
        <ul class="reviewList">
          <li class="reviewItem"><span class="reviewItem__k">VIN</span><span class="reviewItem__v">${escapeHtml(decoded.vin || state.vin || "—")}</span></li>
          <li class="reviewItem"><span class="reviewItem__k">Year</span><span class="reviewItem__v">${escapeHtml(decoded.year || "—")}</span></li>
          <li class="reviewItem"><span class="reviewItem__k">Make</span><span class="reviewItem__v">${escapeHtml(decoded.make || "—")}</span></li>
          <li class="reviewItem"><span class="reviewItem__k">Model</span><span class="reviewItem__v">${escapeHtml(decoded.model || "—")}</span></li>
          <li class="reviewItem"><span class="reviewItem__k">Trim</span><span class="reviewItem__v">${escapeHtml(state.trim || "—")}</span></li>
          <li class="reviewItem"><span class="reviewItem__k">Color</span><span class="reviewItem__v">${escapeHtml(state.color || "—")}</span></li>
          <li class="reviewItem"><span class="reviewItem__k">Odometer</span><span class="reviewItem__v">${escapeHtml(state.odometer ? state.odometer + " mi" : "—")}</span></li>
          <li class="reviewItem"><span class="reviewItem__k">Financing</span><span class="reviewItem__v">${escapeHtml(state.financing || "—")}</span></li>
        </ul>
        <div class="reviewActions">
          <button class="linkBtn" type="button" data-action="jump" data-step="2">Edit</button>
        </div>
      </div>

      <div class="reviewCard">
        <div class="reviewCard__title">Condition</div>
        <ul class="reviewList">
          <li class="reviewItem"><span class="reviewItem__k">Accident history</span><span class="reviewItem__v">${escapeHtml(state.accident_history || "—")}</span></li>
          <li class="reviewItem"><span class="reviewItem__k">Overall</span><span class="reviewItem__v">${escapeHtml(state.vehicle_condition || "—")}</span></li>
          <li class="reviewItem"><span class="reviewItem__k"># accidents</span><span class="reviewItem__v">${escapeHtml(state.num_accidents || "—")}</span></li>
          <li class="reviewItem"><span class="reviewItem__k"># keys</span><span class="reviewItem__v">${escapeHtml(state.num_keys || "—")}</span></li>
          <li class="reviewItem"><span class="reviewItem__k">Damage</span><span class="reviewItem__v">${escapeHtml(state.has_damage || "—")}</span></li>
          <li class="reviewItem"><span class="reviewItem__k">Aftermarket</span><span class="reviewItem__v">${escapeHtml(state.aftermarket || "—")}</span></li>
          <li class="reviewItem"><span class="reviewItem__k">Smoked</span><span class="reviewItem__v">${escapeHtml(state.smoked || "—")}</span></li>
          <li class="reviewItem"><span class="reviewItem__k">Notes</span><span class="reviewItem__v">${escapeHtml(state.notes || "—")}</span></li>
        </ul>
        <div class="reviewActions">
          <button class="linkBtn" type="button" data-action="jump" data-step="3">Edit</button>
        </div>
      </div>

      <div class="reviewCard">
        <div class="reviewCard__title">Photos</div>
        <ul class="reviewList">
          <li class="reviewItem"><span class="reviewItem__k">Selected</span><span class="reviewItem__v">${photoCounts.length ? photoCounts.reduce((n,x)=>n+x.count,0) : 0}</span></li>
          ${photoCounts.length ? photoCounts.map(p => `<li class="reviewItem"><span class="reviewItem__k">${escapeHtml(p.key)}</span><span class="reviewItem__v">${p.count}</span></li>`).join("") : `<li class="reviewItem"><span class="reviewItem__k">Details</span><span class="reviewItem__v">No photos selected</span></li>`}
        </ul>
        <div class="reviewActions">
          <button class="linkBtn" type="button" data-action="jump" data-step="4">Edit</button>
        </div>
      </div>

      <div class="reviewCard">
        <div class="reviewCard__title">Contact</div>
        <ul class="reviewList">
          <li class="reviewItem"><span class="reviewItem__k">Name</span><span class="reviewItem__v">${escapeHtml([state.first_name, state.last_name].filter(Boolean).join(" ") || "—")}</span></li>
          <li class="reviewItem"><span class="reviewItem__k">Email</span><span class="reviewItem__v">${escapeHtml(state.email || "—")}</span></li>
          <li class="reviewItem"><span class="reviewItem__k">ZIP</span><span class="reviewItem__v">${escapeHtml(state.zip || "—")}</span></li>
          <li class="reviewItem"><span class="reviewItem__k">Phone</span><span class="reviewItem__v">${escapeHtml(state.phone || "—")}</span></li>
          <li class="reviewItem"><span class="reviewItem__k">Interests</span><span class="reviewItem__v">${escapeHtml((state.interest || []).join(", ") || "—")}</span></li>
        </ul>
        <div class="reviewActions">
          <button class="linkBtn" type="button" data-action="jump" data-step="5">Edit</button>
        </div>
      </div>
    `;
  }

  function emailSummary() {
    readFormIntoState();

    const decoded = state.decoded || {};
    const subject = `Cash Offer Intake – ${decoded.vin || state.vin || "VIN"}`;
    const lines = [
      "ONLY USED TESLA – CASH OFFER INTAKE",
      "",
      "VEHICLE",
      `VIN: ${decoded.vin || state.vin || ""}`,
      `Year: ${decoded.year || ""}`,
      `Make: ${decoded.make || ""}`,
      `Model: ${decoded.model || ""}`,
      `Trim: ${state.trim || ""}`,
      `Color: ${state.color || ""}`,
      `Odometer: ${state.odometer || ""}`,
      `Financing: ${state.financing || ""}`,
      "",
      "CONDITION",
      `Accident history: ${state.accident_history || ""}`,
      `Overall condition: ${state.vehicle_condition || ""}`,
      `# accidents: ${state.num_accidents || ""}`,
      `# keys: ${state.num_keys || ""}`,
      `Damage: ${state.has_damage || ""}`,
      `Aftermarket: ${state.aftermarket || ""}`,
      `Smoked in: ${state.smoked || ""}`,
      `Notes: ${state.notes || ""}`,
      "",
      "CONTACT",
      `Name: ${(state.first_name || "")} ${(state.last_name || "")}`.trim(),
      `Email: ${state.email || ""}`,
      `ZIP: ${state.zip || ""}`,
      `Phone: ${state.phone || ""}`,
      `Interests: ${(state.interest || []).join(", ")}`,
      "",
      "PHOTOS",
      "Photos are not attached in this prototype. (In production, photos would upload and you'd get a review link.)"
    ];

    // Change this to your real intake inbox later
    const to = "offers@onlyusedtesla.com";
    const href =
      `mailto:${encodeURIComponent(to)}` +
      `?subject=${encodeURIComponent(subject)}` +
      `&body=${encodeURIComponent(lines.join("\n"))}`;

    window.location.href = href;
  }

  function downloadJson() {
    readFormIntoState();

    const payload = {
      submitted_at: new Date().toISOString(),
      ...state
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = `cash-offer-${(state.decoded?.vin || state.vin || "submission").toLowerCase()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();

    URL.revokeObjectURL(url);
  }

  function startOver() {
    const ok = window.confirm("Start over? This clears saved entries on this device.");
    if (!ok) return;
    try { localStorage.removeItem(STORAGE_KEY); } catch {}
    state = { __step: 1, photos: {} };
    // Clear form controls
    form.reset();
    // Clear previews
    elAll("[data-thumbs]").forEach(n => (n.innerHTML = ""));
    // Reset decoded displays
    updateVehicleDisplays();
    showStep(1);
  }

  function handlePickPhoto(category) {
    const input = el(`input[type="file"][data-photo="${cssEscape(category)}"]`);
    if (!input) return;
    input.click();
  }

  function handlePhotoChange(category, files) {
    const list = Array.from(files || []);
    if (!state.photos) state.photos = {};
    state.photos[category] = list.map(f => ({
      name: f.name,
      size: f.size,
      type: f.type,
      lastModified: f.lastModified
    }));

    // Render thumbnails
    const thumbs = el(`[data-thumbs="${cssEscape(category)}"]`);
    if (thumbs) {
      thumbs.innerHTML = "";
      list.slice(0, 6).forEach(file => {
        const wrap = document.createElement("div");
        wrap.className = "thumb";
        const img = document.createElement("img");
        img.alt = `${category} photo`;
        img.src = URL.createObjectURL(file);
        wrap.appendChild(img);
        thumbs.appendChild(wrap);
      });
      if (list.length > 6) {
        const more = document.createElement("div");
        more.className = "pill";
        more.textContent = `+${list.length - 6} more`;
        thumbs.appendChild(more);
      }
    }

    saveState({ photos: state.photos });
  }

  function fillDemoVin() {
    const vinInput = el("#vin");
    vinInput.value = DEMO_VIN;
    vinInput.focus();
    updateNextButtonDisabled();
  }

  async function pasteVin() {
    try {
      const txt = await navigator.clipboard.readText();
      const vinInput = el("#vin");
      vinInput.value = normalizeVin(txt).slice(0, 17);
      vinInput.focus();
      updateNextButtonDisabled();
    } catch {
      setError("vinError", "Paste not available. Long-press the input and paste manually.");
    }
  }

  function submitPrototype() {
    // In production, replace this with a real POST to your backend and a redirect to a success page.
    const box = el("#submitSuccess");
    if (box) box.hidden = false;
    nextBtn.disabled = true;
    nextBtn.textContent = "Submitted";
  }

  // Helpers
  function escapeHtml(s) {
    return String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function cssEscape(s) {
    // minimal escape for attribute selectors
    return String(s).replaceAll('"', '\\"');
  }

  // Wire up events
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.getAttribute("data-action");

    if (action === "next") {
      const ok = validateStep(currentStep);
      if (!ok) {
        updateNextButtonDisabled();
        return;
      }
      if (currentStep === TOTAL_STEPS) {
        submitPrototype();
        return;
      }
      showStep(currentStep + 1);
      return;
    }

    if (action === "back") {
      if (currentStep > 1) showStep(currentStep - 1);
      return;
    }

    if (action === "startOver") {
      startOver();
      return;
    }

    if (action === "fillDemo") {
      fillDemoVin();
      return;
    }

    if (action === "pasteVin") {
      pasteVin();
      return;
    }

    if (action === "pickPhoto") {
      const category = btn.getAttribute("data-photo");
      handlePickPhoto(category);
      return;
    }

    if (action === "downloadJson") {
      downloadJson();
      return;
    }

    if (action === "emailSummary") {
      emailSummary();
      return;
    }

    if (action === "jump") {
      const step = Number(btn.getAttribute("data-step") || "1");
      showStep(step);
      return;
    }
  });

  // Keep state saved
  form.addEventListener("input", () => {
    readFormIntoState();
    updateNextButtonDisabled();
  });
  form.addEventListener("change", () => {
    readFormIntoState();
    updateNextButtonDisabled();
  });

  // File inputs
  elAll('input[type="file"][data-photo]').forEach(input => {
    input.addEventListener("change", () => {
      const category = input.getAttribute("data-photo");
      handlePhotoChange(category, input.files);
    });
  });

  // Initial hydrate + step restore
  hydrateInputsFromState();
  const startingStep = Number(state.__step || 1);
  showStep(startingStep, { scroll: true });

  // Improve VIN input UX: uppercase as user types
  const vinInput = el("#vin");
  if (vinInput) {
    vinInput.addEventListener("input", () => {
      const v = normalizeVin(vinInput.value);
      vinInput.value = v.slice(0, 17);
      updateNextButtonDisabled();
    });
  }

})();
