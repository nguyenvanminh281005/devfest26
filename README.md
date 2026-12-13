# Snack Quest — Saigon Street Edition

A lightweight Express + vanilla HTML/CSS/JS web app that helps you pick a Saigon street snack with category filters (`All`, `Savory`, `Sweet`, `Drinks`), live counts, locally stored food photography, and a **Surprise me** random picker.

- **Live Demo (Cloud Run)**: https://snack-quest-32852292359.asia-southeast1.run.app
- **Stack**: Node.js 22+, Express 5, plain HTML/CSS/JS, immutable in-memory catalog (no database, no login, no runtime AI API).

## Quick Start

```bash
npm install
npm test
npm start
```

Open http://localhost:3000.

## API

- `GET /get` — Returns all 9 immutable snack items and category counts.
- `GET /get?category=Savory|Sweet|Drinks` — Filters items by category while returning full counts. Returns `400` on invalid categories.

## Cloud Run Deployment

Manual deploy from source:

```bash
gcloud run deploy snack-quest \
  --source . \
  --region asia-southeast1 \
  --project gdp-event-gcfnik \
  --allow-unauthenticated
```

Continuous deployment via GitHub + Cloud Build is defined in `cloudbuild.yaml` (`Test -> Docker Build -> Artifact Registry Push -> Cloud Run Deploy`).
