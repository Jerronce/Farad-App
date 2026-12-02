window.env = window.env || {
  AI_PROXY_ENDPOINT: "https://vercel-ai-proxy-omega.vercel.app/api/ai/process",
  FLUTTERWAVE_PUBLIC_KEY: "",
  VITE_FIREBASE_API_KEY: "AIzaSyD_sta6wEcwnynCwU-PoWCCywBQJdnV1VY",
  VITE_FIREBASE_AUTH_DOMAIN: "farad-5bc61.firebaseapp.com",
  VITE_FIREBASE_PROJECT_ID: "farad-5bc61",
  VITE_FIREBASE_STORAGE_BUCKET: "farad-5bc61.firebasestorage.app",
  VITE_FIREBASE_MESSAGING_SENDER_ID: "541862121948",
  VITE_FIREBASE_APP_ID: "1:541862121948:web:5f67b6a8899696e714ff19",
  VITE_FIREBASE_MEASUREMENT_ID: "G-E2NCYPPT1M",
  SENTRY_DSN: "https://26d9de2257c2f8197b3843d67d98c27c@o4511594457137152.ingest.us.sentry.io/4511594612523008",
  SENTRY_ENVIRONMENT: "production",
  SENTRY_RELEASE: "farad-fleet-ai@2.1.0",
  SENTRY_TRACES_SAMPLE_RATE: "0.05",
  SENTRY_REPLAYS_SESSION_SAMPLE_RATE: "0.1",
  SENTRY_REPLAYS_ON_ERROR_SAMPLE_RATE: "1.0"
};

// Farad production API; private keys remain in encrypted server settings.
Object.assign(window.env, { VITE_FARAD_API_BASE_URL: 'https://ghilioncpsqcaixzppid.supabase.co/functions/v1/farad-production/api/farad', FARAD_STAGE_MODE: false, FARAD_PAYMENT_STAGE_MODE: false });
