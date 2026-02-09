/* Only Used Tesla — Cash Offer Flow (Demo)
   Plain JS multi-step wizard, mobile-first.
*/

(() => {
  const form = document.getElementById('cashOfferForm');

  // Steps
  const steps = Array.from(document.querySelectorAll('.step'));
  const backBtn = document.getElementById('backBtn');
  const nextBtn = document.getElementById('nextBtn');

  const progressText = document.getElementById('progressText');
  const progressHint = document.getElementById('progressHint');
  const progressBar = document.getElementById('progressBar');
  const progressTrack = document.querySelector('.progress-track');

  // VIN
  const vinInput = document.getElementById('vin');
  const vinStatus = document.getElementById('vinStatus');
  const yearInput = document.getElementById('year');
  const makeInput = document.getElementById('make');
  const modelSelect = document.getElementById('model');

  const pasteVinBtn = document.getElementById('pasteVinBtn');
  const scanVinBtn = document.getElementById('scanVinBtn');

  // Location
  const useLocationBtn = document.getElementById('useLocationBtn');
  const locationStatus = document.getElementById('locationStatus');

  // Title/Lien
  const lienFields = document.getElementById('lienFields');
  const titleNoteBlock = document.getElementById('titleNoteBlock');
  const lienholderInput = document.getElementById('lienholder');

  // Condition
  const tireCondition = document.getElementById('tireCondition');

  // Media
  const photosInput = document.getElementById('photos');
  const photoPreview = document.getElementById('photoPreview');
  const photoCount = document.getElementById('photoCount');

  const hasOfferToBeat = document.getElementById('hasOfferToBeat');
  const offerToBeatFields = document.getElementById('offerToBeatFields');
  const offerAmount = document.getElementById('offerAmount');
  const offerProof = document.getElementById('offerProof');

  // Dealer fields
  const dealerFields = document.getElementById('dealerFields');
  const dealerLocationBlock = document.getElementById('dealerLocationBlock');
  const dealershipName = document.getElementById('dealershipName');
  const dealershipZip = document.getElementById('dealershipZip');

  // Success
  const resultJson = document.getElementById('resultJson');
  const copyJsonBtn = document.getElementById('copyJsonBtn');
  const downloadJsonBtn = document.getElementById('downloadJsonBtn');
  const startOverBtn = document.getElementById('startOverBtn');

  // Scan dialog
  const scanDialog = document.getElementById('scanDialog');
  const scanVideo = document.getElementById('scanVideo');
  const scanStatus = document.getElementById('scanStatus');
  const stopScanBtn = document.getElementById('stopScanBtn');

  // Toast
  const toast = document.getElementById('toast');

  let currentStep = 0; // 0..6 (6 = success)
  const LAST_FORM_STEP = 5; // submit happens here
  const TOTAL_STEPS = 6; // 0..5 are "Step 1..6"

  // Media state (so we can remove and still submit cleanly)
  let photoFiles = []; // File[]
  let videoFile = null;

  // Scan state
  let scanStream = null;
  let scanTimer = null;

  // Geo state
  let geo = { lat: null, lng: null, accuracyMeters: null };

  // -------- Helpers --------

  function showToast(msg, ms = 2400) {
    toast.textContent = msg;
    toast.hidden = false;
    window.clearTimeout(showToast._t);
    showToast._t = window.setTimeout(() => { toast.hidden = true; }, ms);
  }

  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }

  function setProgress() {
    if (currentStep <= LAST_FORM_STEP) {
      const stepNumber = currentStep + 1; // step 0 => "1"
      progressText.textContent = `Step ${stepNumber} of ${TOTAL_STEPS}`;
      progressHint.textContent = stepNumber <= 2 ? "~2 minutes" : (stepNumber <= 5 ? "~1 minute" : "~30 seconds");
      const pct = Math.round((currentStep / LAST_FORM_STEP) * 100);
      progressBar.style.width = `${clamp(pct, 0, 100)}%`;
      progressTrack.setAttribute('aria-valuenow', String(clamp(pct, 0, 100)));
    } else {
      progressText.textContent = "Complete";
      progressHint.textContent = "✅";
      progressBar.style.width = "100%";
      progressTrack.setAttribute('aria-valuenow', "100");
    }
  }

  function showStep(stepIndex) {
    currentStep = stepIndex;

    steps.forEach((s, idx) => {
      s.hidden = idx !== stepIndex;
    });

    // Bottom nav behavior
    const bottomNav = document.querySelector('.bottom-nav');
    if (stepIndex === 6) {
      bottomNav.style.display = 'none';
    } else {
      bottomNav.style.display = 'flex';
    }

    // Back button state
    backBtn.disabled = stepIndex === 0;
    backBtn.style.opacity = backBtn.disabled ? "0.45" : "1";

    // Next button label/behavior
    if (stepIndex < LAST_FORM_STEP) {
      nextBtn.textContent = "Next";
      nextBtn.type = "button";
    } else if (stepIndex === LAST_FORM_STEP) {
      nextBtn.textContent = "Submit";
      nextBtn.type = "button";
    }

    setProgress();

    // Focus first input
    const focusable = steps[stepIndex].querySelector('input, select, textarea, button');
    if (focusable) {
      // Slight delay to allow DOM paint on mobile
      setTimeout(() => focusable.focus(), 50);
    }
  }

  function normalizeVIN(raw) {
    return (raw || "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .trim();
  }

  function looksLikeVIN(v) {
    // Exclude I, O, Q
    return /^[A-HJ-NPR-Z0-9]{17}$/.test(v);
  }

  function extractVINFromText(text) {
    const upper = (text || "").toUpperCase();
    const match = upper.match(/[A-HJ-NPR-Z0-9]{17}/);
    return match ? match[0] : "";
  }

  function decodeModelYearFromVIN(vin) {
    // VIN year code is 10th char. This mapping is standard for 1980-2039.
    if (!vin || vin.length < 10) return null;
    const code = vin[9];

    const map = {
      A: 2010, B: 2011, C: 2012, D: 2013, E: 2014, F: 2015, G: 2016, H: 2017,
      J: 2018, K: 2019, L: 2020, M: 2021, N: 2022, P: 2023, R: 2024, S: 2025,
      T: 2026, V: 2027, W: 2028, X: 2029, Y: 2030,
      1: 2001, 2: 2002, 3: 2003, 4: 2004, 5: 2005, 6: 2006, 7: 2007, 8: 2008, 9: 2009
    };

    // This is a best-effort decode; VIN year codes repeat every 30 years.
    return map[code] ?? null;
  }

  function isLikelyTeslaVIN(vin) {
    // Tesla WMIs commonly: 5YJ (USA), 7SA (USA), LRW (China), XP7 (Netherlands)
    return /^(5YJ|7SA|LRW|XP7)/.test(vin);
  }

  function updateVinUI() {
    const v = normalizeVIN(vinInput.value);
    if (vinInput.value !== v) vinInput.value = v;

    if (!v) {
      vinStatus.textContent = "";
      yearInput.value = "";
      makeInput.value = "Tesla";
      return;
    }

    if (v.length < 17) {
      vinStatus.textContent = `Enter ${17 - v.length} more character${17 - v.length === 1 ? "" : "s"}…`;
      vinStatus.style.color = "rgba(255,255,255,0.68)";
      yearInput.value = "";
      makeInput.value = "Tesla";
      return;
    }

    if (!looksLikeVIN(v)) {
      vinStatus.textContent = "VIN doesn’t look valid. Check for I/O/Q or missing characters.";
      vinStatus.style.color = "rgba(255,77,77,0.95)";
      yearInput.value = "";
      makeInput.value = "Tesla";
      return;
    }

    // Basic decode
    const year = decodeModelYearFromVIN(v);
    yearInput.value = year ? String(year) : "—";

    makeInput.value = isLikelyTeslaVIN(v) ? "Tesla" : "Tesla (check VIN)";
    vinStatus.textContent = "✅ VIN looks good.";
    vinStatus.style.color = "rgba(68,211,125,0.95)";
  }

  function setSellerTypeUI() {
    const sellerType = getSellerType();
    const isDealer = sellerType === "dealer";
    dealerFields.hidden = !isDealer;
    dealerLocationBlock.hidden = !isDealer;

    // If dealer, dealership fields become required
    dealershipName.required = isDealer;
    dealershipZip.required = isDealer;
  }

  function getSellerType() {
    const v = form.querySelector('input[name="sellerType"]:checked')?.value || "";
    return v;
  }

  function getTitleStatus() {
    return form.querySelector('input[name="titleStatus"]:checked')?.value || "";
  }

  function setTitleUI() {
    const ts = getTitleStatus();
    const needsLien = ts === "financed" || ts === "leased";
    lienFields.hidden = !needsLien;
    titleNoteBlock.hidden = !(ts === "other");

    // Lienholder required only when financed/leased
    lienholderInput.required = needsLien;
  }

  function setOfferToBeatUI() {
    const yes = hasOfferToBeat.value === "yes";
    offerToBeatFields.hidden = !yes;

    offerAmount.required = yes;
    offerProof.required = yes;
  }

  function updatePhotoUI() {
    const count = photoFiles.length;
    photoCount.textContent = count === 0 ? "No photos added yet." : `${count} photo${count === 1 ? "" : "s"} selected.`;
    photoCount.style.color = count >= 4 ? "rgba(68,211,125,0.95)" : "rgba(255,255,255,0.68)";

    // Render thumbnails
    photoPreview.innerHTML = "";
    photoFiles.forEach((file, idx) => {
      const url = URL.createObjectURL(file);
      const div = document.createElement('div');
      div.className = "thumb";
      const img = document.createElement('img');
      img.src = url;
      img.alt = `Photo ${idx + 1}`;
      const btn = document.createElement('button');
      btn.type = "button";
      btn.title = "Remove";
      btn.setAttribute('aria-label', `Remove photo ${idx + 1}`);
      btn.textContent = "×";
      btn.addEventListener('click', () => {
        URL.revokeObjectURL(url);
        photoFiles.splice(idx, 1);
        syncPhotosInput();
        updatePhotoUI();
      });
      div.appendChild(img);
      div.appendChild(btn);
      photoPreview.appendChild(div);
    });
  }

  function syncPhotosInput() {
    // Rebuild FileList for the input so a real FormData submission only includes kept files.
    try {
      const dt = new DataTransfer();
      photoFiles.forEach(f => dt.items.add(f));
      photosInput.files = dt.files;
    } catch (e) {
      // Some browsers may not allow setting input.files; ok for demo.
    }
  }

  function setVideoFile(file) {
    videoFile = file || null;
  }

  function validateZip(zip) {
    const z = (zip || "").trim();
    // Accept 5-digit, or 5+4 (12345-6789)
    return /^\d{5}(-\d{4})?$/.test(z);
  }

  function validatePhone(phone) {
    const digits = (phone || "").replace(/\D/g, "");
    return digits.length >= 10;
  }

  function markFieldInvalid(el, msg) {
    el.setAttribute('aria-invalid', 'true');
    el.style.borderColor = "rgba(255,77,77,0.65)";
    if (msg) showToast(msg);
  }

  function clearFieldInvalid(el) {
    el.removeAttribute('aria-invalid');
    el.style.borderColor = "";
  }

  function validateStep(stepIndex) {
    // Basic per-step validation + custom checks.
    const stepEl = steps[stepIndex];
    const required = Array.from(stepEl.querySelectorAll('[required]'));

    // First run native validity checks (except file count, VIN photo, etc)
    for (const el of required) {
      // Hidden required fields should not block
      const isHidden = el.closest('[hidden]') != null;
      if (isHidden) continue;

      if (el.type === "checkbox" && !el.checked) {
        markFieldInvalid(el, "Please confirm the attestation.");
        return false;
      }

      if ((el.tagName === "INPUT" || el.tagName === "SELECT" || el.tagName === "TEXTAREA") && !el.checkValidity()) {
        markFieldInvalid(el, "Please complete the required fields.");
        return false;
      }
      clearFieldInvalid(el);
    }

    // Custom rules
    if (stepIndex === 0) {
      const st = getSellerType();
      if (!st) {
        showToast("Please choose Private seller or Dealer.");
        return false;
      }
      return true;
    }

    if (stepIndex === 1) {
      const vin = normalizeVIN(vinInput.value);
      if (!looksLikeVIN(vin)) {
        markFieldInvalid(vinInput, "Please enter a valid 17‑digit VIN.");
        return false;
      }
      if (!modelSelect.value) {
        markFieldInvalid(modelSelect, "Please select a model.");
        return false;
      }
      return true;
    }

    if (stepIndex === 2) {
      const zip = document.getElementById('zip').value;
      if (!validateZip(zip)) {
        markFieldInvalid(document.getElementById('zip'), "Please enter a valid ZIP code.");
        return false;
      }
      const mileage = Number(document.getElementById('mileage').value);
      if (!Number.isFinite(mileage) || mileage < 0) {
        markFieldInvalid(document.getElementById('mileage'), "Please enter mileage.");
        return false;
      }
      // Dealer override zip is optional; if present validate
      const vz = document.getElementById('vehicleZipOverride').value.trim();
      if (vz && !validateZip(vz)) {
        markFieldInvalid(document.getElementById('vehicleZipOverride'), "Vehicle ZIP override looks invalid.");
        return false;
      }
      return true;
    }

    if (stepIndex === 3) {
      const ts = getTitleStatus();
      if (!ts) {
        showToast("Please select a title status.");
        return false;
      }
      if ((ts === "financed" || ts === "leased") && !lienholderInput.value.trim()) {
        markFieldInvalid(lienholderInput, "Please enter the lienholder / bank.");
        return false;
      }
      return true;
    }

    if (stepIndex === 4) {
      if (!tireCondition.value) {
        markFieldInvalid(tireCondition, "Please select tire condition.");
        return false;
      }
      const attest = document.getElementById('attest');
      if (!attest.checked) {
        markFieldInvalid(attest, "Please confirm the attestation.");
        return false;
      }
      return true;
    }

    if (stepIndex === 5) {
      // Photos: require at least 4
      if (photoFiles.length < 4) {
        showToast("Please add at least 4 photos (front, rear, odometer, tires).");
        return false;
      }

      // Offer-to-beat rules
      if (hasOfferToBeat.value === "yes") {
        const amt = Number(offerAmount.value);
        if (!Number.isFinite(amt) || amt <= 0) {
          markFieldInvalid(offerAmount, "Enter the offer amount to beat.");
          return false;
        }
        if (!offerProof.files || offerProof.files.length === 0) {
          markFieldInvalid(offerProof, "Please upload proof of the offer.");
          return false;
        }
      }

      // Dealer required fields (if dealer)
      if (getSellerType() === "dealer") {
        if (!dealershipName.value.trim()) {
          markFieldInvalid(dealershipName, "Please enter dealership name.");
          return false;
        }
        if (!validateZip(dealershipZip.value)) {
          markFieldInvalid(dealershipZip, "Please enter a valid dealership ZIP.");
          return false;
        }
      }

      // Contact
      const fullName = document.getElementById('fullName');
      if (!fullName.value.trim()) {
        markFieldInvalid(fullName, "Please enter your name.");
        return false;
      }
      const phone = document.getElementById('phone');
      if (!validatePhone(phone.value)) {
        markFieldInvalid(phone, "Please enter a valid mobile phone.");
        return false;
      }

      return true;
    }

    return true;
  }

  function collectLeadJSON() {
    const fd = new FormData(form);

    const sellerType = getSellerType();

    const vin = normalizeVIN(String(fd.get('vin') || ""));
    const year = String(fd.get('year') || "").trim() || null;

    // issues: multiple values
    const issues = fd.getAll('issues');

    // Prefer vehicleZipOverride if dealer and filled; else zip
    const zip = String(fd.get('zip') || "").trim();
    const vehicleZipOverride = String(fd.get('vehicleZipOverride') || "").trim();
    const effectiveZip = (sellerType === "dealer" && vehicleZipOverride) ? vehicleZipOverride : zip;

    const lead = {
      leadType: "cash_offer",
      sellerType,
      vehicle: {
        vin,
        make: String(fd.get('make') || "Tesla"),
        model: String(fd.get('model') || ""),
        year: year && year !== "—" ? Number(year) : null,
        mileage: fd.get('mileage') ? Number(fd.get('mileage')) : null,
      },
      location: {
        zip: effectiveZip,
        zipEntered: zip,
        vehicleZipOverride: vehicleZipOverride || null,
        geo: geo.lat && geo.lng ? { lat: geo.lat, lng: geo.lng, accuracyMeters: geo.accuracyMeters } : null
      },
      ownership: {
        titleStatus: getTitleStatus(),
        lienholder: String(fd.get('lienholder') || "").trim() || null,
        payoffAmount: fd.get('payoffAmount') ? Number(fd.get('payoffAmount')) : null,
        hasPayoffLetter: String(fd.get('payoffLetter') || "no") === "yes",
        notes: String(fd.get('titleNotes') || "").trim() || null
      },
      condition: {
        drivable: Boolean(fd.get('drivable')),
        issues,
        tireCondition: String(fd.get('tireCondition') || ""),
        notes: String(fd.get('conditionNotes') || "").trim() || null,
        attestedAccurate: Boolean(fd.get('attest'))
      },
      media: {
        vinPhoto: fileMeta(fd.get('vinPhoto')),
        photos: photoFiles.map(fileMeta),
        video: videoFile ? fileMeta(videoFile) : null
      },
      competingOffer: {
        hasOfferToBeat: String(fd.get('hasOfferToBeat') || "no") === "yes",
        source: String(fd.get('offerSource') || "").trim() || null,
        amount: fd.get('offerAmount') ? Number(fd.get('offerAmount')) : null,
        proof: fileMeta(fd.get('offerProof'))
      },
      contact: {
        name: String(fd.get('fullName') || "").trim(),
        phone: String(fd.get('phone') || "").trim(),
        email: String(fd.get('email') || "").trim() || null,
        preferredContact: String(fd.get('preferredContact') || "sms"),
        smsConsent: Boolean(fd.get('smsConsent'))
      },
      dealer: sellerType === "dealer" ? {
        dealershipName: String(fd.get('dealershipName') || "").trim(),
        dealershipZip: String(fd.get('dealershipZip') || "").trim()
      } : null,
      meta: {
        createdAt: new Date().toISOString(),
        userAgent: navigator.userAgent
      }
    };

    return lead;

    function fileMeta(file) {
      if (!file || !(file instanceof File) || !file.name) return null;
      return {
        name: file.name,
        type: file.type || null,
        size: file.size,
        lastModified: file.lastModified
      };
    }
  }

  function downloadJSON(obj) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cash-offer-lead-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  // -------- Events --------

  // Navigation
  backBtn.addEventListener('click', () => {
    if (currentStep > 0) showStep(currentStep - 1);
  });

  nextBtn.addEventListener('click', async () => {
    if (!validateStep(currentStep)) return;

    if (currentStep < LAST_FORM_STEP) {
      showStep(currentStep + 1);
      return;
    }

    // Step 5: submit
    form.requestSubmit();
  });

  // Seller type toggles
  form.addEventListener('change', (e) => {
    if (e.target.name === "sellerType") {
      setSellerTypeUI();
    }
    if (e.target.name === "titleStatus") {
      setTitleUI();
    }
  });

  // VIN typing
  vinInput.addEventListener('input', updateVinUI);
  vinInput.addEventListener('blur', updateVinUI);

  // Paste VIN
  pasteVinBtn.addEventListener('click', async () => {
    try {
      const text = await navigator.clipboard.readText();
      const extracted = extractVINFromText(text);
      if (!extracted) {
        showToast("No VIN found in clipboard.");
        return;
      }
      vinInput.value = extracted;
      updateVinUI();
      showToast("VIN pasted.");
    } catch (e) {
      showToast("Clipboard access blocked. Try long-press → Paste in the VIN field.");
    }
  });

  // Scan VIN
  scanVinBtn.addEventListener('click', async () => {
    scanStatus.textContent = "";
    if (!('mediaDevices' in navigator) || !navigator.mediaDevices.getUserMedia) {
      scanStatus.textContent = "Camera not available on this device.";
      return;
    }
    if (!('BarcodeDetector' in window)) {
      scanStatus.textContent = "Barcode scanning not supported here. Use Paste or VIN photo.";
      scanDialog.showModal();
      return;
    }

    scanDialog.showModal();

    try {
      const formats = await getSupportedBarcodeFormats();
      const detector = new BarcodeDetector({ formats });

      scanStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false
      });
      scanVideo.srcObject = scanStream;

      scanStatus.textContent = "Scanning…";

      scanTimer = window.setInterval(async () => {
        if (!scanVideo || scanVideo.readyState < 2) return;
        try {
          const barcodes = await detector.detect(scanVideo);
          if (!barcodes || barcodes.length === 0) return;

          const raw = (barcodes[0].rawValue || "").toUpperCase();
          const candidate = extractVINFromText(raw).replace(/[^A-Z0-9]/g, "");
          if (candidate && candidate.length === 17) {
            vinInput.value = candidate;
            updateVinUI();
            showToast("VIN scanned.");
            stopScan();
            scanDialog.close();
          } else {
            scanStatus.textContent = "Barcode found, but not a 17‑digit VIN. Try a different angle.";
          }
        } catch (err) {
          // keep trying
        }
      }, 450);
    } catch (e) {
      scanStatus.textContent = "Couldn’t start camera. Use Paste or VIN photo.";
      stopScan();
    }
  });

  stopScanBtn.addEventListener('click', () => {
    stopScan();
    try { scanDialog.close(); } catch {}
  });

  scanDialog.addEventListener('close', () => {
    stopScan();
  });

  function stopScan() {
    if (scanTimer) {
      clearInterval(scanTimer);
      scanTimer = null;
    }
    if (scanStream) {
      scanStream.getTracks().forEach(t => t.stop());
      scanStream = null;
    }
    try { scanVideo.srcObject = null; } catch {}
  }

  async function getSupportedBarcodeFormats() {
    // Prefer Code 39 + Code 128, but fall back safely.
    try {
      if (BarcodeDetector.getSupportedFormats) {
        const supported = await BarcodeDetector.getSupportedFormats();
        const preferred = ["code_39", "code_128", "qr_code"];
        return preferred.filter(f => supported.includes(f)).concat(supported.filter(f => !preferred.includes(f)));
      }
    } catch {}
    return ["code_39", "code_128", "qr_code"];
  }

  // Location
  useLocationBtn.addEventListener('click', () => {
    if (!navigator.geolocation) {
      showToast("Geolocation not supported.");
      return;
    }
    locationStatus.textContent = "Requesting location…";
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        geo.lat = pos.coords.latitude;
        geo.lng = pos.coords.longitude;
        geo.accuracyMeters = pos.coords.accuracy;
        locationStatus.textContent = `Location captured (±${Math.round(geo.accuracyMeters)}m). Please still enter ZIP.`;
        showToast("Location captured.");
      },
      (err) => {
        locationStatus.textContent = "Location blocked. Enter ZIP manually.";
        showToast("Location permission denied.");
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  });

  // Title status changes
  form.querySelectorAll('input[name="titleStatus"]').forEach(r => {
    r.addEventListener('change', setTitleUI);
  });

  // Offer-to-beat toggle
  hasOfferToBeat.addEventListener('change', setOfferToBeatUI);

  // Photos input: append
  photosInput.addEventListener('change', () => {
    const incoming = Array.from(photosInput.files || []);
    if (!incoming.length) return;

    // Merge unique (name+size+lastModified)
    const existingKeys = new Set(photoFiles.map(f => `${f.name}|${f.size}|${f.lastModified}`));
    for (const f of incoming) {
      const key = `${f.name}|${f.size}|${f.lastModified}`;
      if (!existingKeys.has(key)) {
        photoFiles.push(f);
        existingKeys.add(key);
      }
    }

    // Keep max 30 photos to avoid crazy uploads
    if (photoFiles.length > 30) photoFiles = photoFiles.slice(0, 30);

    syncPhotosInput();
    updatePhotoUI();
  });

  // Video input
  const videoInput = document.getElementById('video');
  videoInput.addEventListener('change', () => {
    const f = videoInput.files?.[0] || null;
    setVideoFile(f);
    showToast(f ? "Video added." : "Video removed.");
  });

  // Clear invalid style when typing
  form.addEventListener('input', (e) => {
    if (e.target && e.target instanceof HTMLElement) {
      clearFieldInvalid(e.target);
    }
  });

  // Submit handler
  form.addEventListener('submit', (e) => {
    e.preventDefault();

    if (!validateStep(5)) return;

    const lead = collectLeadJSON();
    localStorage.setItem("cashOfferLeadDemo", JSON.stringify(lead));

    resultJson.textContent = JSON.stringify(lead, null, 2);
    showStep(6);
  });

  // Success actions
  copyJsonBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(resultJson.textContent || "");
      showToast("Copied JSON.");
    } catch {
      showToast("Clipboard blocked. Select and copy manually.");
    }
  });

  downloadJsonBtn.addEventListener('click', () => {
    const data = resultJson.textContent ? JSON.parse(resultJson.textContent) : {};
    downloadJSON(data);
  });

  startOverBtn.addEventListener('click', () => {
    // Reset state
    try { form.reset(); } catch {}
    photoFiles.forEach(f => { /* no-op */ });
    photoFiles = [];
    videoFile = null;
    geo = { lat: null, lng: null, accuracyMeters: null };

    // UI reset
    photoPreview.innerHTML = "";
    photoCount.textContent = "";
    vinStatus.textContent = "";
    yearInput.value = "";
    makeInput.value = "Tesla";
    locationStatus.textContent = "";
    scanStatus.textContent = "";

    setOfferToBeatUI();
    setTitleUI();
    setSellerTypeUI();
    updateVinUI();
    updatePhotoUI();

    showStep(0);
  });

  // -------- Init --------
  setOfferToBeatUI();
  setTitleUI();
  setSellerTypeUI();
  updateVinUI();
  updatePhotoUI();
  showStep(0);

})();
