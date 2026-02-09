# onlyusedtesla-cash-offer-ui (public-site shell + VIN-first intake)

This is a **static prototype** that shows how the cash-offer intake could look on the public-facing site.

## What’s included
- Public-site style header/nav (desktop + mobile menu)
- VIN-first hero panel (Paste + Scan + Get started)
- 6-step intake wizard (VIN → Basics → Title/Loan → Condition → Photos/Offer → Contact → Review → Success)
- Success card includes a green “ring” polish
- Review step renders a dealer-ready JSON payload (download/copy)

## Notes
- VIN scanning uses `BarcodeDetector` when supported (Chrome/Edge mobile). If unsupported, Paste/Type still works.
- This is UI-only (no backend). File uploads are not posted anywhere; we only show counts in the JSON.
