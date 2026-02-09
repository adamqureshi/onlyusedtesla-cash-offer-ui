# Cash Offer Flow (Demo)

Mobile-first multi-step intake flow for **Only Used Tesla** cash-offer leads.

This is a **static HTML/CSS/JS** prototype you can drop into a GitHub repo to test the flow quickly.

## What it includes

- Seller type: **Private** vs **Dealer**
- VIN required (with:
  - **Paste** button (clipboard)
  - **Scan** button (BarcodeDetector API when supported)
  - VIN photo fallback)
- Basics: mileage + ZIP + (optional) device location capture
- Title / payoff: title-in-hand vs financed vs leased + lienholder
- Condition: damage + windshield + **tire condition** + attestation
- Media: photo uploads (requires **4+** photos) + optional walkaround video
- “Beat my offer” optional section with required proof upload
- Contact info
- On submit: renders a **dealer-ready JSON payload** and allows copy/download

## Run locally

Because some browser features (camera/clipboard) require a “secure context”, you should run it from a local server:

```bash
cd cash-offer-flow
python3 -m http.server 8080
```

Then open:

- http://localhost:8080

### Notes

- VIN scanning uses the `BarcodeDetector` API. It works best in Chrome/Edge on mobile and may not work on iOS Safari.
- Clipboard paste can be blocked by browser permissions. If blocked, users can still long-press in the VIN field and paste.

## Wiring to your backend

Right now this demo **does not** POST anywhere. It just builds the JSON.

In production, you’d typically:

- `POST /api/leads` (lead JSON + media uploads)
- Open secure chat
- Route lead to nearby dealers first (radius logic)

## Files

- `index.html` – UI + wizard structure
- `styles.css` – mobile-first styling
- `app.js` – flow logic + validation + JSON output

---

Only Used Tesla — independent Tesla community business since 2017.
