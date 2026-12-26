# Farad

Farad AI is a prompt-first assistant for transportation, ride and delivery planning at [farad.praetechnologies.online](https://farad.praetechnologies.online). Actual trips depend on approved driver coverage and release safety controls; planning does not confirm a booking. The existing `farad.web.app` address remains supported.

Public support: [support@praetechnologies.online](mailto:support@praetechnologies.online). Product correspondence: [farad@praetechnologies.online](mailto:farad@praetechnologies.online). Company: [Prae Autonomous Systems](https://praetechnologies.online).

See the existing release and volunteer-beta documentation for the current server-backed architecture and deployment gates; the original bootstrap notes below are historical and do not replace those instructions.

## Stack

- Vite web app
- Firebase Authentication, Firestore, and Storage
- Google AI Studio Gemini conversation and vehicle-audit wrappers
- Flutterwave checkout wrapper for premium access and driver settlement in USD

## Codespaces bootstrap

```bash
chmod +x scripts/codespaces-bootstrap.sh
./scripts/codespaces-bootstrap.sh
```

That script prompts once for your Gemini key, installs dependencies, and runs a production build without hardcoding the key into the repository.

To persist local build env values in the workspace, run:

```bash
PERSIST_ENV=1 ./scripts/codespaces-bootstrap.sh
```

## Required environment values

Copy `.env.example` into `.env.local` and set the real values for:

- `VITE_GEMINI_API_KEY`
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FLUTTERWAVE_PUBLIC_KEY`

## Deploy

```bash
npm run deploy
```

The app builds into `dist/` and deploys to the existing Firebase Hosting site configured for `farad.web.app`.

## Linux preview

The Linux native preview is an offline public-place journey planner, not a booking or payment application. The updated AppImage candidate is compiled on Ubuntu 22.04 for older GLib compatibility; this review branch does not publish or change existing downloads.
