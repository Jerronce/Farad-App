const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");
if (!admin.apps.length) admin.initializeApp();
const db = admin.firestore();
const geminiKey = defineSecret("GEMINI_API_KEY");
const flutterwaveSecret = defineSecret("FLUTTERWAVE_SECRET_KEY");
const flutterwaveEncryption = defineSecret("FLUTTERWAVE_ENCRYPTION_KEY");
const {
  createService
} = require('./logistics/core.cjs');
const {
  firestoreStore,
  flutterwave,
  nominatim,
  modelInterpreter
} = require('./logistics/providers.cjs');
const {
  createHandler
} = require('./logistics/http.cjs');
const faradWebhookSecret = defineSecret('FLUTTERWAVE_WEBHOOK_SECRET');
const faradStore = firestoreStore(db);
const faradService = createService({
  store: faradStore,
  geocoder: nominatim({
    store: faradStore,
    enabled: process.env.FARAD_NOMINATIM_ENABLED === 'true',
    baseUrl: process.env.FARAD_GEOCODER_BASE_URL || 'https://nominatim.openstreetmap.org'
  }),
  payments: flutterwave({
    secret: () => flutterwaveSecret.value()
  })
});
const faradHandler = createHandler({
  service: faradService,
  verifyIdToken: (...args) => admin.auth().verifyIdToken(...args),
  webhookSecret: () => faradWebhookSecret.value(),
  interpreter: modelInterpreter({
    enabled: process.env.FARAD_ENABLE_MODEL_NLU === 'true'
  }),
  origins: ['https://farad.web.app', 'http://localhost:4173', ...String(process.env.FARAD_ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)],
  logger: entry => logger.info(entry)
});
async function authorizeLegacy(req, res) {
  try {
    const token = String(req.headers.authorization || '').match(/^Bearer (\S+)$/)?.[1];
    if (!token) throw new Error('no-session');
    const decoded = await admin.auth().verifyIdToken(token, true);
    await faradService.rate({
      uid: decoded.uid
    });
    return decoded;
  } catch {
    sendJson(res, 401, {
      error: 'An authenticated Farad session is required.'
    });
    return null;
  }
}
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};
function sendJson(res, status, payload) {
  Object.entries(corsHeaders).forEach(([key, value]) => res.setHeader(key, value));
  res.status(status).json(payload);
}
function handleOptions(req, res) {
  if (req.method === "OPTIONS") {
    Object.entries(corsHeaders).forEach(([key, value]) => res.setHeader(key, value));
    res.status(204).send("");
    return true;
  }
  return false;
}
async function callGemini(secretValue, model, payload) {
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${secretValue}`, {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    throw new Error("The AI provider is temporarily unavailable.");
  }
  return response.json();
}
function getAiInstruction() {
  return ["You are Farad Fleet AI, an AI-assisted trip planning system.", "Speak warmly and intelligently.", "Always ask for missing operational details before dispatch if required.", "Use simple conversational English. Do not use emoji, hashtags, markdown headings, numbered lists or robotic report labels. Ask one useful question at a time. When the details are ready, invite the person to review real estimates.", "Driver prices are estimates. Never claim booking, dispatch or payment succeeded; only trusted services and assigned drivers can confirm those actions."].join(" ");
}
exports.fleetAiCommand = onRequest({
  secrets: [geminiKey],
  cors: true
}, async (req, res) => {
  if (handleOptions(req, res)) return;
  if (!(await authorizeLegacy(req, res))) return;
  if (req.method !== "POST") {
    sendJson(res, 405, {
      error: "Method not allowed"
    });
    return;
  }
  try {
    const {
      prompt,
      history = [],
      tripDraft = {},
      drivers = []
    } = req.body || {};
    if (!prompt || typeof prompt !== "string") {
      sendJson(res, 400, {
        error: "Prompt is required."
      });
      return;
    }
    const payload = {
      systemInstruction: {
        parts: [{
          text: getAiInstruction()
        }]
      },
      contents: [...history.map(item => ({
        role: item.role === "ai" ? "model" : "user",
        parts: [{
          text: item.content
        }]
      })), {
        role: "user",
        parts: [{
          text: [`Operator command: ${prompt}`, `Trip draft: ${JSON.stringify(tripDraft, null, 2)}`, `Available drivers snapshot: ${JSON.stringify(drivers.slice(0, 6), null, 2)}`].join("\n\n")
        }]
      }],
      generationConfig: {
        temperature: 0.45,
        topP: 0.9,
        maxOutputTokens: 1000
      }
    };
    const data = await callGemini(geminiKey.value(), process.env.FARAD_LEGACY_AI_MODEL || "gemini-2.5-flash", payload);
    const text = data?.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("\n\n") || "";
    sendJson(res, 200, {
      source: "gemini",
      text
    });
  } catch (error) {
    logger.error({
      event: "farad_legacy_provider_failed"
    });
    sendJson(res, 500, {
      error: "The provider could not complete this request."
    });
  }
});
exports.vehicleAudit = onRequest({
  secrets: [geminiKey],
  cors: true
}, async (req, res) => {
  if (handleOptions(req, res)) return;
  if (!(await authorizeLegacy(req, res))) return;
  if (req.method !== "POST") {
    sendJson(res, 405, {
      error: "Method not allowed"
    });
    return;
  }
  try {
    const {
      fileBase64,
      mimeType,
      claimedVehicleType
    } = req.body || {};
    if (!fileBase64 || !mimeType) {
      sendJson(res, 400, {
        error: "Vehicle image payload is required."
      });
      return;
    }
    const payload = {
      systemInstruction: {
        parts: [{
          text: ["You are a strict Farad Fleet AI vehicle verification core.", "Verify that the image is a real vehicle photo.", "Estimate the model year.", "Vehicle must be 2020 or newer.", "Return JSON only with approved, estimatedYear, summary, reason."].join(" ")
        }]
      },
      contents: [{
        role: "user",
        parts: [{
          text: `Declared vehicle type: ${claimedVehicleType || "unknown"}. Verify authenticity and model year.`
        }, {
          inlineData: {
            mimeType,
            data: fileBase64
          }
        }]
      }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
        maxOutputTokens: 300
      }
    };
    const data = await callGemini(geminiKey.value(), process.env.FARAD_LEGACY_AI_MODEL || "gemini-2.5-flash", payload);
    const raw = data?.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("\n") || "{}";
    const parsed = JSON.parse(raw);
    const estimatedYear = Number(parsed.estimatedYear || 0);
    const approved = Boolean(parsed.approved) && estimatedYear >= 2020;
    sendJson(res, 200, {
      approved,
      year: estimatedYear || null,
      summary: parsed.summary || "Vehicle analysis completed.",
      reason: parsed.reason || (approved ? "approved" : "rejected")
    });
  } catch (error) {
    logger.error({
      event: "farad_legacy_provider_failed"
    });
    sendJson(res, 500, {
      error: "The provider could not complete this request."
    });
  }
});

// Payment creation now uses server-owned intents; the legacy export delegates to the same API.
exports.createFlutterwavePayment = onRequest({
  secrets: [flutterwaveSecret, faradWebhookSecret]
}, async (req, res) => {
  return faradHandler({
    ...req,
    path: '/payments/intents',
    headers: req.headers,
    body: req.body,
    method: req.method
  }, res);
});
// A redirect is only navigation. It never verifies payment or changes access/trips.
exports.flutterwaveCallback = onRequest(async (req, res) => {
  const reference = String(req.query?.tx_ref || '');
  const suffix = /^[\w-]{1,160}$/.test(reference) ? '?payment_reference=' + encodeURIComponent(reference) : '';
  res.setHeader('Cache-Control', 'no-store');
  res.redirect('https://farad.web.app/' + suffix);
});
exports.faradApi = onRequest({
  region: 'us-central1',
  secrets: [flutterwaveSecret, faradWebhookSecret]
}, faradHandler);
