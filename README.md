# onlyusedtesla-cash-offer-ui (static prototype)

A **mobile-first, grayscale, “fat-finger”** UI prototype for your cash offer intake flow.

This is intentionally **static (no backend)** so you can drop it into a repo and enable **GitHub Pages** for quick review with your dev team.

## What’s included

- 6-step flow (VIN → Vehicle → Condition → Photos → Contact → Review)
- Progress bar + step label
- Back/Next with sticky bottom action bar
- Basic VIN decode (year/make/model) + “Use demo VIN” button:
  - Demo VIN: `5YJSA1E58TF554179`
- Photo picker UI + thumbnail previews (on-device only)
- Review screen that summarizes everything
- “Download summary (.json)” + “Email summary (mailto:)” buttons

> Note: Photos are **not uploaded** anywhere in this prototype.
> In production, your devs will replace the submit step with a real endpoint that stores the form + photos and emails you a review link.

## Run locally

Just open `index.html` in a browser.

Optional (recommended) local server:

```bash
# from the repo root
python3 -m http.server 8080
```

Then visit `http://localhost:8080`

## Deploy to GitHub Pages

1. Create a GitHub repo (suggested name below)
2. Upload these files
3. Settings → Pages → Deploy from branch → `/ (root)`
4. Done

## Suggested repo name

`onlyusedtesla-cash-offer-ui`

## Files

- `index.html`
- `assets/styles.css`
- `assets/app.js`
