(function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // Footer year
  const yearLine = $('#yearLine');
  if (yearLine) yearLine.textContent = '© ' + new Date().getFullYear() + ' Only Used Tesla';

  // Mobile nav
  const navToggle = $('#navToggle');
  const siteNav = $('#siteNav');
  if (navToggle && siteNav) {
    navToggle.addEventListener('click', () => {
      const isOpen = siteNav.classList.toggle('isOpen');
      navToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
  }

  // Dialog helpers
  const vinHelp = $('#vinHelp');
  const closeVinHelp = $('#closeVinHelp');
  const vinHelpLink = $('#vinHelpLink');
  if (vinHelp && closeVinHelp && vinHelpLink) {
    vinHelpLink.addEventListener('click', (e) => {
      e.preventDefault();
      vinHelp.showModal();
    });
    closeVinHelp.addEventListener('click', () => vinHelp.close());
  }

  // Wizard elements
  const wizardShell = $('#wizardShell');
  const steps = $$('.step');
  const stepLabel = $('#stepLabel');
  const progressBar = $('#progressBar');

  const backBtn = $('#backBtn');
  const nextBtn = $('#nextBtn');

  const restartBtn = $('#restartBtn');

  // Hero VIN
  const heroVinForm = $('#heroVinForm');
  const heroVin = $('#heroVin');
  const heroVinError = $('#heroVinError');
  const heroVinDecode = $('#heroVinDecode');
  const heroPasteBtn = $('#heroPasteBtn');
  const heroScanBtn = $('#heroScanBtn');

  // Step VIN
  const vinInput = $('#vinInput');
  const vinError = $('#vinError');
  const vinDecode = $('#vinDecode');
  const pasteVinBtn = $('#pasteVinBtn');
  const scanVinBtn = $('#scanVinBtn');
  const demoVinBtn = $('#demoVinBtn');

  // Step Basics
  const milesInput = $('#milesInput');
  const zipInput = $('#zipInput');
  const basicsError = $('#basicsError');

  // Seller type segmented
  const sellerBtns = $$('.segmented__btn[data-seller]');
  const drivableBtns = $$('.segmented__btn[data-drivable]');

  // Ownership
  const ownershipError = $('#ownershipError');
  const lienWrap = $('#lienWrap');
  const lienholderInput = $('#lienholderInput');
  const payoffInput = $('#payoffInput');
  const payoffLetterBtns = $$('.segmented__btn[data-payoffletter]');

  // Condition
  const tireSelect = $('#tireSelect');
  const attestInput = $('#attestInput');
  const conditionError = $('#conditionError');

  // Media
  const photosInput = $('#photosInput');
  const photoThumbs = $('#photoThumbs');
  const videoInput = $('#videoInput');
  const mediaError = $('#mediaError');
  const hasOfferBtns = $$('.segmented__btn[data-hasoffer]');
  const offerWrap = $('#offerWrap');
  const offerSource = $('#offerSource');
  const offerAmount = $('#offerAmount');
  const offerProof = $('#offerProof');

  // Contact
  const nameInput = $('#nameInput');
  const phoneInput = $('#phoneInput');
  const emailInput = $('#emailInput');
  const smsConsent = $('#smsConsent');
  const contactError = $('#contactError');

  // Review
  const rVin = $('#rVin');
  const rDecoded = $('#rDecoded');
  const rMiles = $('#rMiles');
  const rZip = $('#rZip');
  const rTitle = $('#rTitle');
  const rIssues = $('#rIssues');
  const rPhotos = $('#rPhotos');
  const rOffer = $('#rOffer');
  const rContact = $('#rContact');

  const jsonOut = $('#jsonOut');
  const copyJsonBtn = $('#copyJsonBtn');
  const downloadJsonBtn = $('#downloadJsonBtn');
  const reviewError = $('#reviewError');

  // Scanner dialog
  const scanDialog = $('#scanDialog');
  const scanVideo = $('#scanVideo');
  const scanCloseBtn = $('#scanCloseBtn');
  const scanError = $('#scanError');

  // State
  const state = {
    sellerType: 'private',
    drivable: true,
    vin: '',
    decoded: null,
    mileage: '',
    zip: '',
    ownership: {
      titleStatus: '',
      lienholder: '',
      payoffAmount: '',
      payoffLetter: false
    },
    condition: {
      tireCondition: '',
      issues: [],
      attested: false
    },
    media: {
      photosCount: 0,
      hasVideo: false
    },
    competingOffer: {
      has: false,
      source: '',
      amount: '',
      hasProof: false
    },
    contact: {
      name: '',
      phone: '',
      email: '',
      smsConsent: true
    },
    meta: {
      createdAt: new Date().toISOString(),
      source: 'static_prototype'
    }
  };

  let currentStep = 0; // index in steps array
  const visibleStepCount = () => steps.filter(s => s.dataset.step !== 'success').length;

  function setError(el, msg) {
    if (!el) return;
    el.textContent = msg || '';
  }

  function cleanVin(v) {
    return (v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 17);
  }

  function extractVin(text) {
    const t = (text || '').toUpperCase();
    const m = t.match(/[A-HJ-NPR-Z0-9]{17}/);
    return m ? m[0] : '';
  }

  function decodeTeslaVinBasic(vin) {
    const v = cleanVin(vin);
    if (v.length !== 17) return null;

    // Tesla-ish model mapping based on 4th character (common on 5YJ VINs)
    const modelChar = v[3];
    const modelMap = {
      'S': 'Model S',
      '3': 'Model 3',
      'X': 'Model X',
      'Y': 'Model Y',
      'E': 'Model 3' // seen on some variants
    };
    const model = modelMap[modelChar] || 'Tesla';

    // Year mapping from 10th character
    const yearChar = v[9];
    const yearMap = {
      A: 2010, B: 2011, C: 2012, D: 2013, E: 2014, F: 2015, G: 2016, H: 2017,
      J: 2018, K: 2019, L: 2020, M: 2021, N: 2022, P: 2023, R: 2024, S: 2025,
      T: 2026, V: 2027, W: 2028, X: 2029, Y: 2030
    };
    const year = yearMap[yearChar] || null;

    // Make detection (WMI)
    const wmi = v.slice(0, 3);
    const make = (wmi === '5YJ' || wmi === '7SA') ? 'Tesla' : 'Tesla';

    return { make, model, year, vin: v };
  }

  function setDecodeUI(targetEl, decoded) {
    if (!targetEl) return;
    if (!decoded) {
      targetEl.textContent = '';
      return;
    }
    const parts = [];
    if (decoded.year) parts.push(decoded.year);
    if (decoded.make) parts.push(decoded.make);
    if (decoded.model) parts.push(decoded.model);
    targetEl.textContent = parts.length ? 'Detected: ' + parts.join(' ') : '';
  }

  function showStep(index) {
    currentStep = Math.max(0, Math.min(index, steps.length - 1));
    steps.forEach((s, i) => s.hidden = i !== currentStep);

    // action bar visibility
    const stepKey = steps[currentStep].dataset.step;
    const isSuccess = stepKey === 'success';
    $('#actionBar').style.display = isSuccess ? 'none' : 'flex';

    // Update back/next labels
    if (backBtn) backBtn.disabled = currentStep === 0;
    if (nextBtn) nextBtn.textContent = (stepKey === 'review') ? 'Submit' : 'Next';

    // Update progress (exclude success)
    const total = visibleStepCount();
    const stepNumber = Math.min(currentStep + 1, total);
    if (stepLabel) stepLabel.textContent = `Step ${stepNumber} of ${total}`;
    if (progressBar) progressBar.style.width = `${Math.round((stepNumber / total) * 100)}%`;

    // When entering review, refresh review + JSON
    if (stepKey === 'review') {
      renderReview();
    }

    // Focus first input for nicer UX
    const first = steps[currentStep].querySelector('input,select,textarea,button');
    if (first && typeof first.focus === 'function') {
      setTimeout(() => first.focus(), 60);
    }
  }

  function scrollToWizard() {
    if (!wizardShell) return;
    wizardShell.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // Validate per step; update state
  function validateCurrentStep() {
    const stepKey = steps[currentStep].dataset.step;

    if (stepKey === 'vin') {
      setError(vinError, '');
      const v = cleanVin(vinInput.value);
      vinInput.value = v;
      if (v.length !== 17) {
        setError(vinError, 'VIN must be 17 characters.');
        return false;
      }
      state.vin = v;
      state.decoded = decodeTeslaVinBasic(v) || null;
      setDecodeUI(vinDecode, state.decoded);
      return true;
    }

    if (stepKey === 'basics') {
      setError(basicsError, '');
      const miles = (milesInput.value || '').replace(/[^\d]/g, '');
      const zip = (zipInput.value || '').trim();
      if (!miles || Number(miles) <= 0) {
        setError(basicsError, 'Please enter mileage.');
        return false;
      }
      if (!zip || zip.length < 5) {
        setError(basicsError, 'Please enter a valid ZIP code.');
        return false;
      }
      state.mileage = Number(miles);
      state.zip = zip;
      return true;
    }

    if (stepKey === 'ownership') {
      setError(ownershipError, '');
      const checked = $('input[name="titleStatus"]:checked');
      if (!checked) {
        setError(ownershipError, 'Select a title status.');
        return false;
      }
      const status = checked.value;
      state.ownership.titleStatus = status;

      if (status === 'financed' || status === 'leased') {
        const lh = (lienholderInput.value || '').trim();
        if (!lh) {
          setError(ownershipError, 'Enter lienholder/bank.');
          return false;
        }
        state.ownership.lienholder = lh;
        state.ownership.payoffAmount = (payoffInput.value || '').trim();
      } else {
        state.ownership.lienholder = '';
        state.ownership.payoffAmount = '';
      }
      return true;
    }

    if (stepKey === 'condition') {
      setError(conditionError, '');
      const tire = tireSelect.value;
      if (!tire) {
        setError(conditionError, 'Select tire condition.');
        return false;
      }
      if (!attestInput.checked) {
        setError(conditionError, 'Please confirm the condition attestation.');
        return false;
      }
      state.condition.tireCondition = tire;
      state.condition.attested = true;
      const issues = $$('.checks input[type="checkbox"]:checked').map(i => i.value);
      state.condition.issues = issues;
      return true;
    }

    if (stepKey === 'media') {
      setError(mediaError, '');

      const photos = photosInput.files ? Array.from(photosInput.files) : [];
      const photoCount = photos.length;

      if (photoCount < 4) {
        setError(mediaError, 'Please upload at least 4 photos.');
        return false;
      }
      state.media.photosCount = photoCount;

      const hasVid = !!(videoInput.files && videoInput.files[0]);
      state.media.hasVideo = hasVid;

      if (state.competingOffer.has) {
        const amt = (offerAmount.value || '').trim();
        const proof = !!(offerProof.files && offerProof.files[0]);
        if (!amt) {
          setError(mediaError, 'Enter the competing offer amount.');
          return false;
        }
        if (!proof) {
          setError(mediaError, 'Upload proof of the competing offer.');
          return false;
        }
        state.competingOffer.amount = amt;
        state.competingOffer.source = offerSource.value || '';
        state.competingOffer.hasProof = true;
      } else {
        state.competingOffer.amount = '';
        state.competingOffer.source = '';
        state.competingOffer.hasProof = false;
      }

      return true;
    }

    if (stepKey === 'contact') {
      setError(contactError, '');
      const name = (nameInput.value || '').trim();
      const phone = (phoneInput.value || '').trim();
      if (!name) {
        setError(contactError, 'Enter your name.');
        return false;
      }
      if (!phone || phone.replace(/[^\d]/g, '').length < 10) {
        setError(contactError, 'Enter a valid phone number.');
        return false;
      }
      state.contact.name = name;
      state.contact.phone = phone;
      state.contact.email = (emailInput.value || '').trim();
      state.contact.smsConsent = !!smsConsent.checked;
      return true;
    }

    if (stepKey === 'review') {
      setError(reviewError, '');
      // Nothing extra to validate here; submit action will show success
      return true;
    }

    return true;
  }

  function renderReview() {
    rVin.textContent = state.vin || '—';
    const d = state.decoded;
    rDecoded.textContent = d ? [d.year, d.make, d.model].filter(Boolean).join(' ') : '—';
    rMiles.textContent = state.mileage ? String(state.mileage) : '—';
    rZip.textContent = state.zip || '—';
    rTitle.textContent = state.ownership.titleStatus || '—';
    rIssues.textContent = state.condition.issues.length ? state.condition.issues.join(', ') : 'None reported';
    rPhotos.textContent = state.media.photosCount ? String(state.media.photosCount) : '0';
    rOffer.textContent = state.competingOffer.has ? `Yes (${state.competingOffer.amount || '—'})` : 'No';
    rContact.textContent = state.contact.name ? `${state.contact.name} • ${state.contact.phone}` : '—';

    const payload = buildPayload();
    jsonOut.textContent = JSON.stringify(payload, null, 2);
  }

  function buildPayload() {
    // Note: file uploads are not serialized; we just describe counts in this prototype.
    return {
      leadType: 'cash_offer',
      sellerType: state.sellerType,
      vehicle: {
        vin: state.vin,
        year: state.decoded?.year ?? null,
        make: state.decoded?.make ?? 'Tesla',
        model: state.decoded?.model ?? null,
        mileage: state.mileage || null
      },
      location: {
        zip: state.zip || null
      },
      ownership: {
        titleStatus: state.ownership.titleStatus || null,
        lienholder: state.ownership.lienholder || null,
        payoffAmount: state.ownership.payoffAmount || null,
        hasPayoffLetter: state.ownership.payoffLetter || false
      },
      condition: {
        drivable: state.drivable,
        tireCondition: state.condition.tireCondition || null,
        issues: state.condition.issues || [],
        attestedAccurate: state.condition.attested
      },
      competingOffer: {
        hasOfferToBeat: state.competingOffer.has,
        source: state.competingOffer.source || null,
        amount: state.competingOffer.amount || null,
        hasProof: state.competingOffer.hasProof
      },
      media: {
        photosCount: state.media.photosCount,
        hasVideo: state.media.hasVideo
      },
      contact: state.contact,
      meta: state.meta
    };
  }

  // Photo thumbs
  function renderPhotoThumbs() {
    if (!photoThumbs) return;
    photoThumbs.innerHTML = '';
    const files = photosInput.files ? Array.from(photosInput.files) : [];
    files.slice(0, 10).forEach((file) => {
      const url = URL.createObjectURL(file);
      const div = document.createElement('div');
      div.className = 'thumb';
      const img = document.createElement('img');
      img.src = url;
      img.alt = 'Photo preview';
      div.appendChild(img);
      photoThumbs.appendChild(div);
    });
  }

  // Segmented controls
  function activateSegment(btns, activeBtn) {
    btns.forEach(b => b.classList.toggle('isActive', b === activeBtn));
  }

  sellerBtns.forEach((b) => {
    b.addEventListener('click', () => {
      activateSegment(sellerBtns, b);
      state.sellerType = b.dataset.seller === 'dealer' ? 'dealer' : 'private';
    });
  });

  drivableBtns.forEach((b) => {
    b.addEventListener('click', () => {
      activateSegment(drivableBtns, b);
      state.drivable = b.dataset.drivable !== 'no';
    });
  });

  payoffLetterBtns.forEach((b) => {
    b.addEventListener('click', () => {
      activateSegment(payoffLetterBtns, b);
      state.ownership.payoffLetter = b.dataset.payoffletter === 'yes';
    });
  });

  hasOfferBtns.forEach((b) => {
    b.addEventListener('click', () => {
      activateSegment(hasOfferBtns, b);
      const has = b.dataset.hasoffer === 'yes';
      state.competingOffer.has = has;
      if (offerWrap) offerWrap.hidden = !has;
    });
  });

  // Ownership radio -> conditional lien wrap
  $$('input[name="titleStatus"]').forEach((r) => {
    r.addEventListener('change', () => {
      const v = r.value;
      const show = (v === 'financed' || v === 'leased');
      if (lienWrap) lienWrap.hidden = !show;
    });
  });

  // VIN input formatting + decode
  function onVinInputChanged(inputEl, decodeEl, errEl) {
    const v = cleanVin(inputEl.value);
    inputEl.value = v;
    if (errEl) setError(errEl, '');
    if (v.length === 17) {
      const decoded = decodeTeslaVinBasic(v);
      setDecodeUI(decodeEl, decoded);
    } else {
      setDecodeUI(decodeEl, null);
    }
  }

  if (heroVin) {
    heroVin.addEventListener('input', () => onVinInputChanged(heroVin, heroVinDecode, heroVinError));
    heroVin.addEventListener('blur', () => onVinInputChanged(heroVin, heroVinDecode, heroVinError));
  }
  if (vinInput) {
    vinInput.addEventListener('input', () => onVinInputChanged(vinInput, vinDecode, vinError));
    vinInput.addEventListener('blur', () => onVinInputChanged(vinInput, vinDecode, vinError));
  }

  // Clipboard paste helpers
  async function pasteInto(inputEl, decodeEl, errEl) {
    try {
      if (!navigator.clipboard || !navigator.clipboard.readText) throw new Error('Clipboard API not available');
      const t = await navigator.clipboard.readText();
      const extracted = extractVin(t);
      if (!extracted) {
        setError(errEl, 'No VIN found in clipboard.');
        return;
      }
      inputEl.value = extracted;
      onVinInputChanged(inputEl, decodeEl, errEl);
      inputEl.focus();
    } catch (e) {
      setError(errEl, 'Paste not available. Long‑press the input and tap Paste.');
    }
  }

  if (heroPasteBtn) heroPasteBtn.addEventListener('click', () => pasteInto(heroVin, heroVinDecode, heroVinError));
  if (pasteVinBtn) pasteVinBtn.addEventListener('click', () => pasteInto(vinInput, vinDecode, vinError));

  // Demo VIN
  if (demoVinBtn) {
    demoVinBtn.addEventListener('click', () => {
      const demo = '5YJSA1E58FF554179';
      vinInput.value = demo;
      onVinInputChanged(vinInput, vinDecode, vinError);
    });
  }

  // Scanner
  let scanStream = null;
  let scanInterval = null;
  let scanTarget = null;

  async function openScanner(targetInputEl, decodeEl, errEl) {
    scanTarget = { inputEl: targetInputEl, decodeEl, errEl };
    setError(scanError, '');

    if (!scanDialog) return;

    // Feature detect
    if (!('BarcodeDetector' in window)) {
      setError(errEl, 'Scan not supported on this browser. Paste or type VIN.');
      return;
    }

    try {
      scanDialog.showModal();
      scanStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false
      });
      scanVideo.srcObject = scanStream;

      const detector = new BarcodeDetector({
        formats: ['code_39', 'code_128', 'qr_code', 'ean_13', 'upc_a']
      });

      scanInterval = setInterval(async () => {
        try {
          const barcodes = await detector.detect(scanVideo);
          if (!barcodes || !barcodes.length) return;
          const raw = barcodes[0].rawValue || '';
          const extracted = extractVin(raw);
          if (extracted) {
            scanTarget.inputEl.value = extracted;
            onVinInputChanged(scanTarget.inputEl, scanTarget.decodeEl, scanTarget.errEl);
            closeScanner();
          }
        } catch (err) {
          // Ignore detection errors but show once if needed
        }
      }, 300);
    } catch (e) {
      setError(scanError, 'Camera access failed. Paste or type VIN.');
    }
  }

  function closeScanner() {
    try { if (scanDialog && scanDialog.open) scanDialog.close(); } catch(e){}
    if (scanInterval) {
      clearInterval(scanInterval);
      scanInterval = null;
    }
    if (scanStream) {
      scanStream.getTracks().forEach(t => t.stop());
      scanStream = null;
    }
  }

  if (scanCloseBtn) scanCloseBtn.addEventListener('click', closeScanner);
  if (scanDialog) scanDialog.addEventListener('close', closeScanner);

  if (heroScanBtn) heroScanBtn.addEventListener('click', () => openScanner(heroVin, heroVinDecode, heroVinError));
  if (scanVinBtn) scanVinBtn.addEventListener('click', () => openScanner(vinInput, vinDecode, vinError));

  // Hero submit -> set VIN and jump into wizard
  if (heroVinForm) {
    heroVinForm.addEventListener('submit', (e) => {
      e.preventDefault();
      setError(heroVinError, '');
      const v = cleanVin(heroVin.value);
      heroVin.value = v;

      if (v.length !== 17) {
        setError(heroVinError, 'VIN must be 17 characters.');
        return;
      }

      // Push into wizard VIN input + state, then jump to Basics
      vinInput.value = v;
      onVinInputChanged(vinInput, vinDecode, vinError);
      state.vin = v;
      state.decoded = decodeTeslaVinBasic(v);

      showStep(1); // Basics
      scrollToWizard();
    });
  }

  // Photos thumbs
  if (photosInput) photosInput.addEventListener('change', renderPhotoThumbs);

  // Back/Next logic
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      showStep(currentStep - 1);
      scrollToWizard();
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      const stepKey = steps[currentStep].dataset.step;

      if (!validateCurrentStep()) return;

      if (stepKey === 'review') {
        // "Submit"
        showStep(steps.findIndex(s => s.dataset.step === 'success'));
        scrollToWizard();
        return;
      }

      showStep(currentStep + 1);
      scrollToWizard();
    });
  }

  // Copy / download JSON
  if (copyJsonBtn) {
    copyJsonBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(jsonOut.textContent || '');
        copyJsonBtn.textContent = 'Copied';
        setTimeout(() => (copyJsonBtn.textContent = 'Copy'), 900);
      } catch (e) {
        // ignore
      }
    });
  }

  if (downloadJsonBtn) {
    downloadJsonBtn.addEventListener('click', () => {
      try {
        const blob = new Blob([jsonOut.textContent || ''], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'cash-offer-lead.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } catch (e) {}
    });
  }

  // Restart
  if (restartBtn) {
    restartBtn.addEventListener('click', () => {
      window.location.hash = '#start';
      window.location.reload();
    });
  }

  // Initial step
  showStep(0);
})();
