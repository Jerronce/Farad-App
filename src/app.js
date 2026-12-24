import {driverHighlights} from './prompt/driver-highlights.js';
import {confirmAction} from './prompt/confirm-dialog.js';
import {openAccountSettings} from './auth/account-settings.js';
import {configuredProviders,providerDetails,socialAuthMessage} from './auth/social-providers.js';
import providerConfig from './auth/provider-config.json';
import {trackingMap} from './prompt/tracking-map.js';
import {tripStatusReply} from './prompt/replies.js';
import {createLocationTools,trackingDescription} from './prompt/location.js';
import {watchParticipantTrips} from './prompt/trip-feed.js';
import {quietSound} from './prompt/preferences.js';
import {openPasswordReset} from './prompt/auth-dialog.js';
import * as promptViews from './prompt/views.js';
import {renderDownloads} from './prompt/downloads.js';
import {createAssistantController} from './prompt/controller.js';
import {readPreferences,voiceAvailable} from './prompt/preferences.js';
import { faradRequest, requestKey } from './services/farad-api.js';
import "./styles.css";
import { captureAppError, initProductionMonitoring, setMonitoringUser } from "./services/monitoring.js";
import { firebaseReady, ROOT_ADMIN_EMAILS, db, firebaseHelpers, signUpAccount, signInAccount, signInWithGoogleFlow, signInWithSocialFlow, ensureGoogleAccountRecord, readPreferredRole, rememberPreferredRole, resolveGoogleRedirectFlow, loadAccountRecord, loadAccessApprovalByEmail, requestPasswordReset, subscribeToAuth, logout, updateAccountRecord, ensureAuthPersistence, waitForCurrentAuthUser, requestEmailVerification } from "./config/firebase.js";
import {mountImmersiveControls} from './prompt/immersive-assistant.js';
import { geocodePlace, runFleetConversation } from "./services/gemini.js";
import { fetchAvailableDrivers, saveDriverOnboarding, createMarketplaceTrip, getTripRecord, updateTripLifecycle, listTripRecords } from "./services/driver.js";
import { planConfiguration, FARAD_USAGE_LIMITS, ECOSYSTEM_PLAN_USD, ECOSYSTEM_TIER, MONTHLY_PLAN_USD, PLAN_NAME, PRODUCT_TIER, buildSubscriptionRecord, hasActivePremium, openCreditCheckout, openSubscriptionCheckout, openTripSettlementCheckout, verifyPaymentReturn } from "./services/billing.js";
initProductionMonitoring({
  app: "farad",
  release: "farad-fleet-ai@2.1.0"
});
const {
  collection,
  query,
  where,
  getDocs,
  limit,
  onSnapshot
} = firebaseHelpers;
const {
  addDoc,
  doc,
  setDoc,
  updateDoc,
  serverTimestamp
} = firebaseHelpers;
const assistantUI={portal:window.location.hash==='#driver-portal'?'driver':null,homePrompt:'',pendingPrompt:'',showAuth:false,showPlans:false,mapExpanded:false,driverPrompt:'',driverMessages:[{role:'ai',content:'Hi. Tell me about your vehicle, ask for your assigned jobs, or tell me what you want to do on an active trip.',time:new Date()}],pendingAction:null,onboarding:false,onboardingMissing:[]};
let promptController;
const app = document.querySelector("#app");
const landingPage = () => window.location.hash.replace("#", "") || "home";
const tripQuestions = [{
  key: "country",
  label: "Country",
  prompt: "Which country should Farad Fleet AI operate in for this trip?",
  placeholder: "Enter country"
}, {
  key: "pickup",
  label: "Pickup Location",
  prompt: "Where should the journey begin?",
  placeholder: "Pickup address or landmark"
}, {
  key: "destination",
  label: "Destination",
  prompt: "Where should Farad deliver or drop you safely?",
  placeholder: "Destination address or landmark"
}, {
  key: "extraStop",
  label: "Extra Stop",
  prompt: "Do you have an optional intermediate stop or collection point?",
  placeholder: "Optional stop"
}, {
  key: "departureDate",
  label: "Departure date",
  prompt: "What is the departure date? Use YYYY-MM-DD.",
  placeholder: "YYYY-MM-DD"
}, {
  key: "departureWindow",
  label: "Pickup window",
  prompt: "What pickup time or window do you need?",
  placeholder: "Morning or 09:00 am"
}, {
  key: "cargoKg",
  label: "Cargo weight",
  prompt: "For a truck, what is the approximate cargo weight in kilograms?",
  placeholder: "Example: 500"
}, {
  key: "arrivalTime",
  label: "Arrival Deadline",
  prompt: "What exact time do you need to arrive at the key stop or final destination?",
  placeholder: "Example: 4:30 PM"
}, {
  key: "vehiclePreference",
  label: "Vehicle Preference",
  prompt: "Would you prefer a car, SUV, or truck for this trip?",
  placeholder: "Car, SUV, or Truck"
}, {
  key: "cargoNotes",
  label: "Cargo Notes",
  prompt: "Any fragile cargo, family passengers, or special movement notes Farad should know?",
  placeholder: "Fragile cargo, child seat, market bags, and so on"
}, {
  key: "paymentPreference",
  label: "Payment Preference",
  prompt: "How would you like to settle in USD after arrival: card or bank transfer?",
  placeholder: "Card or bank transfer"
}];
const driverQuestions = [{
  key: "fullName",
  label: "Full Name",
  prompt: "Driver portal check-in: what is your verified full name?",
  placeholder: "Full legal name"
}, {
  key: "phone",
  label: "Phone Number",
  prompt: "What active phone number should riders use to reach you?",
  placeholder: "Phone number"
}, {
  key: "countryCode",
  label: "Country Code",
  prompt: "What is your phone country code for direct rider calling?",
  placeholder: "+1, +234, +44"
}, {
  key: "country",
  label: "Country",
  prompt: "Which country are you operating and receiving trip requests in?",
  placeholder: "Country"
}, {
  key: "serviceCities",
  label: "Cities you serve",
  prompt: "Which cities can you serve? These will need a local service review.",
  placeholder: "City names"
}, {
  key: "vehicleType",
  label: "Vehicle Type",
  prompt: "Which vehicle class are you registering: Car, SUV, or Truck?",
  placeholder: "Car, SUV, or Truck"
}, {
  key: "brandModel",
  label: "Brand and Model",
  prompt: "State the exact manufacturer and model for AI verification.",
  placeholder: "Example: Toyota Highlander"
}, {
  key: "modelYear",
  label: "Model Year",
  prompt: "What model year is the vehicle? It must be 2020 or newer.",
  placeholder: "2020 or newer"
}, {
  key: "baseFeeUsd",
  label: "Starting Fee (USD)",
  prompt: "Set your global starting fee in USD.",
  placeholder: "Example: 18"
}, {
  key: "perKmUsd",
  label: "Per KM Fee (USD)",
  prompt: "Set your per-kilometer rate in USD.",
  placeholder: "Example: 2.5"
}, {
  key: "payoutMethod",
  label: "Payout Method",
  prompt: "How would you like to receive driver settlement: bank transfer or card wallet?",
  placeholder: "Bank transfer or wallet"
}];
const state = {
  authUser: null,
  account: null,
  roleView: window.location.hash==='#driver-portal'?'driver-login':'user-login',
  alert: null,
  loading: true,
  authForms: {
    "user-login": {
      email: "",
      password: ""
    },
    "user-signup": {
      fullName: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: ""
    },
    "driver-login": {
      email: "",
      password: ""
    },
    "driver-signup": {
      fullName: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: ""
    }
  },
  authVisibility: {
    "user-login": {
      password: false
    },
    "user-signup": {
      password: false,
      confirmPassword: false
    },
    "driver-login": {
      password: false
    },
    "driver-signup": {
      password: false,
      confirmPassword: false
    }
  },
  activationRequest: {
    fullName: "",
    email: "",
    portal: "user",
    txRef: "",
    note: ""
  },
  userWorkspaceTab: "integrations",
  integrations: {
    chatgpt: {
      enabled: false,
      status: "not_connected",
      connectedAccount: ""
    },
    calendar: {
      enabled: false,
      status: "not_connected",
      connectedAccount: ""
    },
    slack: {
      enabled: false,
      status: "not_connected",
      connectedAccount: ""
    }
  },
  developerSettings: {
    apiToken: "",
    tokenCreatedAt: ""
  },
  tripDraft: {
    country: "",
    pickup: "",
    destination: "",
    extraStop: "",
    departureTime: "",
    arrivalTime: "",
    vehiclePreference: "",
    cargoNotes: "",
    paymentPreference: "",
    departureDate: "",
    departureWindow: "",
    cargoKg: ""
  },
  tripStep: 0,
  driverForm: {
    fullName: "",
    phone: "",
    countryCode: "",
    country: "",
    vehicleType: "",
    brandModel: "",
    modelYear: "",
    baseFeeUsd: "",
    perKmUsd: "",
    payoutMethod: "",
    vehicleImageFile: null,
    vehicleImageBase64: "",
    vehicleImageName: ""
  },
  driverStep: 0,
  commandInput: "",
  conversation: [{
    role: "ai",
    content: "Hi. Where would you like to go, or what do you need to move? I can help with the details, and you can review everything before sending a request to a driver.",
    source: "system",
    time: new Date()
  }],
  availableDrivers: [],
  selectedDriverId: "",
  currentTripId: "",
  currentTrip: null,
  trips: [],
  pendingInterviewRoutes: [],
  activationRequests: [],
  routeMap: {
    pickupCoords: null,
    destinationCoords: null,
    userCoords: null,
    driverCoords: null,
    status: "idle",
    message: "Add pickup and destination details, then refresh the route preview.",
    permission: "prompt"
  },
  menuOpen: false,
  busy: {
    auth: false,
    tripAi: false,
    drivers: false,
    driverSave: false,
    payment: false,
    activationReview: false
  },
  unsubTrips: null,
  authClaims: {},
  subscription: {
    status: "inactive"
  },
  intent: {},
  intentMissing: [],
  approvedQuoteId: "",
  bookingRequestId: "",
  mapEmbedUrl: ""
};
promptController=createAssistantController({state,ui:assistantUI,render,setAlert,faradRequest,loadTripsForCurrentUser,refreshCurrentTrip,updateTripLifecycle,shareTripLocation,handleTransportPrompt,persistDriverProfile,rememberPreferredRole,hydrateSession});
const LOCAL_ACCESS_KEY = "farad_local_access";
const USAGE_LIMIT_KEY = "farad_usage_limits";
const PENDING_PAYMENT_KEY = "farad_pending_payment";
const PENDING_INTEGRATION_KEY = "farad_pending_integration";
const PENDING_PRAEHIRE_TRANSIT_KEY = "farad_pending_praehire_transit";
let authSessionRun = 0;
let activeLeafletMap = null;
const locationTools=createLocationTools({onChange:()=>{if(state.authUser)render();},send:(tripId,point)=>faradRequest('/bookings/'+encodeURIComponent(tripId)+'/tracking',point)});
const knownTripStatuses=new Map();
function locationPanel(){
 const l=locationTools.state,point=l.point;
 return '<section class="support-note location-choice" aria-labelledby="location-choice-title"><h2 id="location-choice-title">Your pickup</h2><p role="status">'+escapeHtml(l.message)+'</p>'+(l.status==='review'&&point?'<p>Your device found a point within about '+Math.round(point.accuracy)+' metres. Check your pickup before asking for a driver.</p><button type="button" class="button primary" data-location-use>Use this pickup point</button>':'')+'<button type="button" class="text-button" data-location-find>'+(point?'Check my location again':'Use my location')+'</button><button type="button" class="text-button" data-location-manual>Type a different pickup</button><p class="map-disclaimer">Optional. Your browser asks permission first. A selected pickup point is sent to Farad only when you ask for an estimate. Driver tracking is shared only with the trip participants.</p></section>';
}
function notifyTrip(trip){
 const driver=trip.driverUid===(state.account?.uid||state.authUser?.uid);
 const text=driver&&trip.status==='awaiting_driver_response'?'You have a new trip request. Review it before accepting.':driver?'Your assigned trip has an update.':'Your trip has an update. Open the details to check it.';
 (driver?assistantUI.driverMessages:state.conversation).push({role:'ai',content:text,time:new Date()});quietSound();
 if(window.Notification?.permission==='granted')try{new Notification('Farad trip update',{body:text,tag:'farad-trip-update'});}catch{}
}


function usageMonthKey() {
  return new Date().toISOString().slice(0, 7);
}
function usageIdentity() {
  return String(state.authUser?.email || state.account?.email || "guest").trim().toLowerCase();
}
function readUsageStore() {
  try {
    return JSON.parse(window.localStorage.getItem(USAGE_LIMIT_KEY) || "{}");
  } catch {
    return {};
  }
}
function writeUsageStore(store) {
  window.localStorage.setItem(USAGE_LIMIT_KEY, JSON.stringify(store));
}
function usagePlanKey() {
  return isPremiumUnlocked() ? "pro" : "free";
}
function getUsageBucket(){return {store:{},key:usageMonthKey(),bucket:state.subscription.usage||{aiCommands:0,driverSearches:0,dispatches:0}};}

function usageLabel(type) {
  return {
    aiCommands: "Messages to Farad",
    driverSearches: "driver marketplace searches",
    dispatches: "trip requests"
  }[type] || "actions";
}
function checkAndIncrementUsage(type) {
  if (isAdminAccount()) {
    return {
      ok: true,
      remaining: "admin"
    };
  }
  const plan = usagePlanKey();
  const limitValue = FARAD_USAGE_LIMITS[plan][type];
  const {
    store,
    key,
    bucket
  } = getUsageBucket();
  const current = Number(bucket[type] || 0);
  if (current >= limitValue) {
    return {
      ok: false,
      message: `${plan === "pro" ? "You have used this month’s allowance" : "You have used your one-time free allowance"} for ${usageLabel(type)}. Your account stays open. ${plan === "pro" ? "Your allowance renews next month." : "You can review a monthly plan if you would like to continue."}`
    };
  }
  bucket[type] = current + 1;
  store[key] = bucket;
  writeUsageStore(store);
  return {
    ok: true,
    remaining: limitValue - bucket[type]
  };
}
function renderUsageSummary() {
  if (!state.authUser) return "";
  const plan = usagePlanKey();
  const limits = FARAD_USAGE_LIMITS[plan];
  const {
    bucket
  } = getUsageBucket();
  return `
    <section class="panel-block success-soft">
      <div class="section-heading">
        <h3>${isAdminAccount() ? "Admin Access" : plan === "pro" ? PLAN_NAME : "Free Farad Access"}</h3>
        <p>${isAdminAccount() ? "Administrator permissions are verified by the server." : plan === "pro" ? `${PLAN_NAME} or Prae Ecosystem Pass access is recognized with high monthly limits. No unlimited usage, so the platform stays protected.` : "Farad stays open on a one-time free allowance. No subscription is required to sign in or use the core trip tools."}</p>
      </div>
      ${isAdminAccount() ? "" : `<ul>
              <li>Messages to Farad: ${Number(bucket.aiCommands || 0)}/${limits.aiCommands}</li>
              <li>Driver searches: ${Number(bucket.driverSearches || 0)}/${limits.driverSearches}</li>
              <li>Trip requests: ${Number(bucket.dispatches || 0)}/${limits.dispatches}</li>
            </ul>`}
      <p>Extra-use balance: ${Number(state.subscription.credits?.balance?.aiCommands||0)} messages, ${Number(state.subscription.credits?.balance?.driverSearches||0)} driver searches, ${Number(state.subscription.credits?.balance?.dispatches||0)} trip requests.</p>
      ${promptViews.creditOptions(state.subscription)}
    </section>
  `;
}
function readLocalAccessStore() {
  try {
    return JSON.parse(window.localStorage.getItem(LOCAL_ACCESS_KEY) || "{}");
  } catch {
    return {};
  }
}
function getLocalAccess() {
  return null;
}
function saveLocalAccess() {
  throw new Error("Only the verified server can activate access.");
}
function savePendingPayment(payload) {
  try {
    window.localStorage.setItem(PENDING_PAYMENT_KEY, JSON.stringify({
      ...payload,
      savedAt: new Date().toISOString()
    }));
  } catch (error) {
    console.warn("Farad could not save pending payment context.", error);
  }
}
function readPendingPayment() {
  try {
    return JSON.parse(window.localStorage.getItem(PENDING_PAYMENT_KEY) || "null");
  } catch {
    return null;
  }
}
function clearPendingPayment() {
  try {
    window.localStorage.removeItem(PENDING_PAYMENT_KEY);
  } catch (error) {
    console.warn("Farad could not clear pending payment context.", error);
  }
}
function savePendingIntegration(provider) {
  try {
    window.localStorage.setItem(PENDING_INTEGRATION_KEY, JSON.stringify({
      provider,
      savedAt: new Date().toISOString()
    }));
  } catch (error) {
    console.warn("Farad could not save pending integration context.", error);
  }
}
function readPendingIntegration() {
  try {
    return JSON.parse(window.localStorage.getItem(PENDING_INTEGRATION_KEY) || "null");
  } catch {
    return null;
  }
}
function clearPendingIntegration() {
  try {
    window.localStorage.removeItem(PENDING_INTEGRATION_KEY);
  } catch (error) {
    console.warn("Farad could not clear pending integration context.", error);
  }
}
function savePendingPraeHireTransit(payload) {
  try {
    window.localStorage.setItem(PENDING_PRAEHIRE_TRANSIT_KEY, JSON.stringify({
      ...payload,
      savedAt: new Date().toISOString()
    }));
  } catch (error) {
    console.warn("Farad could not save PraeHire transit context.", error);
  }
}
function readPendingPraeHireTransit() {
  try {
    return JSON.parse(window.localStorage.getItem(PENDING_PRAEHIRE_TRANSIT_KEY) || "null");
  } catch {
    return null;
  }
}
function clearPendingPraeHireTransit() {
  try {
    window.localStorage.removeItem(PENDING_PRAEHIRE_TRANSIT_KEY);
  } catch (error) {
    console.warn("Farad could not clear PraeHire transit context.", error);
  }
}
function withUiTimeout(promise, message = "Farad is taking too long to load this step. Please try again.") {
  return Promise.race([promise, new Promise((_, reject) => {
    window.setTimeout(() => reject(new Error(message)), 12000);
  })]);
}
function escapeHtml(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}
function setAlert(type, message) {
  state.alert = {
    type,
    message
  };
  render();
}
function clearAlert() {
  state.alert = null;
}
function withRoutingTimeout(promise, fallbackValue, label) {
  return Promise.race([promise, new Promise(resolve => {
    window.setTimeout(() => {
      console.warn(`${label} timed out after 5 seconds; continuing with fallback state.`);
      resolve(fallbackValue);
    }, 5000);
  })]);
}
function normalizeAccountRole(account) {
  const role = account?.role === "driver" ? "driver" : "user";
  return {
    ...account,
    role
  };
}
function toggleAuthVisibility(mode, key) {
  state.authVisibility[mode][key] = !state.authVisibility[mode][key];
  render();
}
function updateIntegrationStatus(provider, payload) {
  if (!state.integrations[provider]) {
    return;
  }
  state.integrations[provider] = {
    ...state.integrations[provider],
    ...payload
  };
}
function integrationConnectUrl(provider) {
  const env = window.env || {};
  const redirectUri = encodeURIComponent(`${window.location.origin}${window.location.pathname}?integration=${provider}`);
  const urls = {
    chatgpt: env.FARAD_CHATGPT_CONNECT_URL || env.VITE_FARAD_CHATGPT_CONNECT_URL || `https://chatgpt.com/auth/login?redirect_uri=${redirectUri}`,
    calendar: env.FARAD_GOOGLE_CALENDAR_CONNECT_URL || env.VITE_FARAD_GOOGLE_CALENDAR_CONNECT_URL || `https://accounts.google.com/o/oauth2/v2/auth?scope=${encodeURIComponent("https://www.googleapis.com/auth/calendar.events")}&response_type=code&redirect_uri=${redirectUri}`,
    slack: env.FARAD_SLACK_CONNECT_URL || env.VITE_FARAD_SLACK_CONNECT_URL || `https://slack.com/signin?redir=${redirectUri}`
  };
  return urls[provider] || "";
}
function connectIntegration(provider) {
  const integration = state.integrations[provider];
  if (!integration) {
    return;
  }
  savePendingIntegration(provider);
  window.location.href = integrationConnectUrl(provider);
  updateIntegrationStatus(provider, {
    enabled: false,
    status: "pending"
  });
}
function disconnectIntegration(provider) {
  updateIntegrationStatus(provider, {
    enabled: false,
    status: "not_connected",
    connectedAccount: ""
  });
  render();
}
function resolveIntegrationCallback() {
  const params = new URLSearchParams(window.location.search);
  const provider = params.get("integration") || params.get("provider") || readPendingIntegration()?.provider || "";
  if (!provider || !state.integrations[provider]) {
    return;
  }
  const success = params.get("connected") === "true" || params.get("status") === "success" || params.has("code");
  const denied = params.has("error") || params.get("connected") === "false" || params.get("status") === "denied";
  if (success) {
    updateIntegrationStatus(provider, {
      enabled: true,
      status: "connected"
    });
    clearPendingIntegration();
  } else if (denied) {
    updateIntegrationStatus(provider, {
      enabled: false,
      status: "not_connected"
    });
    clearPendingIntegration();
  } else {
    updateIntegrationStatus(provider, {
      enabled: false,
      status: "pending"
    });
  }
  if (params.has("integration") || params.has("provider") || params.has("code") || params.has("error")) {
    window.history.replaceState({}, document.title, `${window.location.pathname}${window.location.hash || ""}`);
  }
}
function generateApiToken() {
  const bytes = new Uint8Array(24);
  window.crypto?.getRandomValues?.(bytes);
  const token = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  state.developerSettings.apiToken = `farad_live_${token || Date.now().toString(36)}`;
  state.developerSettings.tokenCreatedAt = new Date().toISOString();
  render();
}
function revokeApiToken() {
  state.developerSettings.apiToken = "";
  state.developerSettings.tokenCreatedAt = "";
  render();
}
function renderPasswordField({
  mode,
  key,
  label,
  placeholder
}) {
  const visible = state.authVisibility[mode]?.[key] === true;
  const value = state.authForms[mode]?.[key] || "";
  return `
    <label>
      <span>${label}</span>
      <div class="password-field">
        <input id="auth-${mode}-${key}" autocomplete="${mode.endsWith("signup") ? "new-password" : "current-password"}" type="${visible ? "text" : "password"}" ${mode.endsWith("signup") ? "data-activation-auth-key" : "data-auth-key"}="${key}" value="${escapeHtml(value)}" placeholder="${escapeHtml(placeholder)}" required>
        <button class="password-toggle" id="toggle-${mode}-${key}" type="button" aria-pressed="${visible}" aria-label="${visible ? "Hide" : "Show"} ${label.toLowerCase()}" data-toggle-secret="${key}">${visible ? "Hide" : "Show"}</button>
      </div>
    </label>
  `;
}
function friendlyAuthError(error) {
  const message = String(error?.message || "");
  if (message.includes("Account setup is taking too long")) {
    return "Your account is taking longer than expected to finish setting up. Please try again shortly.";
  }
  if (message.includes("Sign-up is taking too long")) {
    return "Sign-up is taking longer than expected. Please try again.";
  }
  if (message.includes("Login is taking too long")) {
    return "Login is taking longer than expected. Please try again.";
  }
  if (message.includes("auth/email-already-in-use")) {
    return "That email already has an account. Please log in instead, or use Forgot Password if you need help getting back in.";
  }
  if (message.includes("auth/unauthorized-domain")) {
    return "Google sign-in is being finalized for this web address. Please use email sign-in for now while the instant access route finishes syncing.";
  }
  if (message.includes("auth/popup-closed-by-user")) {
    return "Google sign-in was closed before it finished. Please try again.";
  }
  if (message.includes("auth/popup-blocked")) {
    return "Your browser blocked the Google sign-in window. Please allow popups for Farad and try again.";
  }
  if (message.includes("auth/invalid-credential") || message.includes("auth/invalid-login-credentials")) {
    return "That login was not accepted. Please check your details or sign up first.";
  }
  if (message.includes("auth/")) {
    return "That sign-in step could not be completed right now. Please check your details and try again.";
  }
  if (message.toLowerCase().includes("client is offline") || message.toLowerCase().includes("failed to get document") || message.toLowerCase().includes("network request failed") || message.toLowerCase().includes("offline")) {
    return "Farad could not confirm your secure access right now. Please check your connection and, if your payment is already complete, chat with Mexty for help.";
  }
  return message || "That step could not be completed right now.";
}
function isAdminAccount() {
  return state.authClaims.admin === true;
}
function isDriver(){return state.account?.role==='driver'&&assistantUI.portal!=='user';}
function isPremiumUnlocked() {
  return isAdminAccount() || hasActivePremium(state.subscription);
}
function isAdminEmail() {
  return false;
}
async function findAccountByEmailInCollection(collectionName, emailLower) {
  if (!db || !emailLower) {
    return null;
  }
  const snapshot = await getDocs(query(collection(db, collectionName), where("emailLower", "==", emailLower), limit(1)));
  if (snapshot.empty) {
    return null;
  }
  return {
    id: snapshot.docs[0].id,
    ...snapshot.docs[0].data()
  };
}
async function hasApprovedAccess(email) {
  const emailLower = String(email || "").trim().toLowerCase();
  if (!emailLower) {
    return false;
  }
  if (isAdminEmail(email)) {
    return true;
  }
  const localAccess = getLocalAccess(email);
  if (localAccess?.status === "active" || localAccess?.premium_access?.farad === true || localAccess?.premium_access?.praehire === true) {
    return true;
  }
  const approval = await loadAccessApprovalByEmail(email);
  if (approval?.status === "active" || approval?.premium_access?.farad === true || approval?.premium_access?.praehire === true) {
    return true;
  }
  const [userRecord, driverRecord] = await Promise.all([findAccountByEmailInCollection("users", emailLower), findAccountByEmailInCollection("drivers", emailLower)]);
  return Boolean(userRecord || driverRecord);
}
async function hasActivatedAccess(email) {
  const emailLower = String(email || "").trim().toLowerCase();
  if (!emailLower) {
    return false;
  }
  if (isAdminEmail(emailLower)) {
    return true;
  }
  const localAccess = getLocalAccess(emailLower);
  if (localAccess?.status === "active" || localAccess?.subscription_status === "active" || localAccess?.premium_access?.farad === true || localAccess?.premium_access?.praehire === true) {
    return true;
  }
  const approval = await loadAccessApprovalByEmail(emailLower);
  if (approval?.status === "active" || approval?.subscription_status === "active" || approval?.premium_access?.farad === true || approval?.premium_access?.praehire === true) {
    return true;
  }
  const [userRecord, driverRecord] = await Promise.all([findAccountByEmailInCollection("users", emailLower), findAccountByEmailInCollection("drivers", emailLower)]);
  return Boolean(userRecord?.subscription_status === "active" || userRecord?.premium_access?.farad === true || userRecord?.premium_access?.praehire === true || driverRecord?.subscription_status === "active" || driverRecord?.premium_access?.farad === true || driverRecord?.premium_access?.praehire === true);
}
async function safelyHasActivatedAccess(email) {
  if (isAdminEmail(email)) {
    return true;
  }
  const localAccess = getLocalAccess(email);
  if (localAccess?.status === "active" || localAccess?.subscription_status === "active" || localAccess?.premium_access?.farad === true || localAccess?.premium_access?.praehire === true) {
    return true;
  }
  try {
    return await withRoutingTimeout(hasActivatedAccess(email), false, "Subscription/payment verification");
  } catch (error) {
    console.warn("Farad activation check did not complete.", error);
    return false;
  }
}
function currentTripQuestion() {
  return tripQuestions[state.tripStep];
}
function currentDriverQuestion() {
  return driverQuestions[state.driverStep];
}
function formatCurrency(amount) {
  return `USD ${Number(amount || 0).toFixed(2)}`;
}
function formatDateTime(value) {
  if (!value) {
    return "Now";
  }
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(date);
}
function createFallbackAccount(user, preferredRole = "user") {
  const email = (user?.email || "").trim();
  const emailLower = email.toLowerCase();
  const role = preferredRole === "driver" ? "driver" : "user";
  const admin = ROOT_ADMIN_EMAILS.has(emailLower);
  if (role === "driver") {
    return {
      uid: user.uid,
      role: "driver",
      fullName: user.displayName || email.split("@")[0] || "Farad Driver",
      email,
      emailLower,
      phone: user.phoneNumber || "",
      isAdmin: admin,
      status: admin ? "verified" : "pending_profile",
      verification: {
        approved: admin,
        state: admin ? "approved_fallback" : "pending_fallback",
        message: admin ? "Root driver access opened through direct secure entry." : "Profile opened while cloud verification finishes syncing."
      },
      pricing: {
        currency: "USD",
        baseFeeUsd: 0,
        perKmUsd: 0
      },
      contact: {
        phone: user.phoneNumber || "",
        countryCode: "",
        country: ""
      },
      fallbackSession: true
    };
  }
  return {
    uid: user.uid,
    role: "user",
    fullName: user.displayName || email.split("@")[0] || "Farad User",
    email,
    emailLower,
    phone: user.phoneNumber || "",
    isAdmin: admin,
    root_admin: admin,
    subscription_status: admin ? "active" : "inactive",
    premium_access: {
      farad: admin,
      praehire: admin
    },
    fallbackSession: true
  };
}
function computeMapUrl(origin, destination) {
  if (!origin || !destination) {
    return "";
  }
  const minLat = Math.min(origin.lat, destination.lat) - 0.2;
  const maxLat = Math.max(origin.lat, destination.lat) + 0.2;
  const minLng = Math.min(origin.lng, destination.lng) - 0.2;
  const maxLng = Math.max(origin.lng, destination.lng) + 0.2;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${minLng}%2C${minLat}%2C${maxLng}%2C${maxLat}&layer=mapnik&marker=${origin.lat}%2C${origin.lng}`;
}
function estimateDistanceKm(origin, destination) {
  if (!origin || !destination) {
    return 18;
  }
  const toRad = value => value * Math.PI / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(destination.lat - origin.lat);
  const dLng = toRad(destination.lng - origin.lng);
  const lat1 = toRad(origin.lat);
  const lat2 = toRad(destination.lat);
  const a = Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((earthRadiusKm * c).toFixed(1));
}
function normalizeCoords(coords) {
  if (!coords) {
    return null;
  }
  const lat = Number(coords.lat ?? coords.latitude);
  const lng = Number(coords.lng ?? coords.lon ?? coords.longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) ? {
    lat,
    lng
  } : null;
}
function getSelectedDriver() {
  return state.availableDrivers.find(driver => driver.id === state.selectedDriverId) || null;
}
function estimateDriverCoords() {
  return null;
}
function setRouteMapState(status, message, patch = {}) {
  state.routeMap = {
    ...state.routeMap,
    ...patch,
    status,
    message
  };
}
async function syncRoutePreview({
  renderAfter = true
} = {}) {
  const pickup = state.tripDraft.pickup?.trim();
  const destination = state.tripDraft.destination?.trim();
  if (!pickup || !destination) {
    setRouteMapState("idle", "Add pickup and destination details, then refresh the route preview.", {
      pickupCoords: null,
      destinationCoords: null,
      driverCoords: null
    });
    state.mapEmbedUrl = "";
    if (renderAfter) {
      render();
    }
    return {
      origin: null,
      destination: null,
      estimatedKm: estimateDistanceKm(null, null)
    };
  }
  setRouteMapState("loading", "Checking pickup, destination, driver, and route visibility...");
  if (renderAfter) {
    render();
  }
  try {
    const [origin, dropoff] = await Promise.all([geocodePlace(pickup), geocodePlace(destination)]);
    const driverCoords = estimateDriverCoords(origin, dropoff);
    const estimatedKm = estimateDistanceKm(origin, dropoff);
    state.mapEmbedUrl = origin && dropoff ? computeMapUrl(origin, dropoff) : "";
    setRouteMapState(origin && dropoff ? "ready" : "partial", origin && dropoff ? "Route preview ready. Driver position is shown when a driver is selected or has shared a location." : "Farad could not locate one of those addresses. You can still continue with manual route details.", {
      pickupCoords: origin,
      destinationCoords: dropoff,
      driverCoords
    });
    if (renderAfter) {
      render();
    }
    return {
      origin,
      destination: dropoff,
      estimatedKm
    };
  } catch (error) {
    captureAppError(error, {
      area: "maps",
      action: "route-preview"
    });
    setRouteMapState("error", "Map lookup failed. Manual pickup and destination fields are still available.", {
      pickupCoords: null,
      destinationCoords: null,
      driverCoords: null
    });
    state.mapEmbedUrl = "";
    if (renderAfter) {
      render();
    }
    return {
      origin: null,
      destination: null,
      estimatedKm: estimateDistanceKm(null, null)
    };
  }
}
function requestCurrentLocation() {
  if (!("geolocation" in navigator)) {
    setRouteMapState("unavailable", "This browser does not support location sharing. Use the manual pickup field instead.", {
      permission: "unavailable"
    });
    render();
    return;
  }
  setRouteMapState("loading", "Waiting for your browser location permission...", {
    permission: "prompt"
  });
  render();
  navigator.geolocation.getCurrentPosition(position => {
    const userCoords = {
      lat: Number(position.coords.latitude.toFixed(6)),
      lng: Number(position.coords.longitude.toFixed(6))
    };
    setRouteMapState("ready", "Location added to the route map. You can still type a pickup address manually.", {
      userCoords,
      permission: "granted"
    });
    render();
  }, error => {
    const denied = error.code === error.PERMISSION_DENIED;
    setRouteMapState(denied ? "denied" : "unavailable", denied ? "Location permission was denied. Type the pickup and destination manually to continue." : "Your device could not provide a reliable location. Manual address entry is still available.", {
      permission: denied ? "denied" : "unavailable"
    });
    render();
  }, {
    enableHighAccuracy: true,
    timeout: 10000,
    maximumAge: 60000
  });
}
function mountRouteMap() {
  const mapNode = document.querySelector("#route-map");
  if (!mapNode) {
    return;
  }
  if (activeLeafletMap) {
    activeLeafletMap.remove();
    activeLeafletMap = null;
  }
  const L = window.L;
  if (!L) {
    mapNode.innerHTML = `<div class="map-placeholder compact-empty">Interactive map assets are still loading. Pickup and destination fields remain available.</div>`;
    return;
  }
  const points = [{
    label: "Pickup",
    coords: normalizeCoords(state.routeMap.pickupCoords)
  }, {
    label: "Destination",
    coords: normalizeCoords(state.routeMap.destinationCoords)
  }, {
    label: "Your location",
    coords: normalizeCoords(state.routeMap.userCoords)
  }, {
    label: "Driver or truck",
    coords: normalizeCoords(state.routeMap.driverCoords)
  }].filter(point => point.coords);
  activeLeafletMap = L.map(mapNode, {
    scrollWheelZoom: false,
    worldCopyJump: true
  });
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(activeLeafletMap);
  if (points.length === 0) {
    activeLeafletMap.setView([9.082, 8.6753], 5);
    return;
  }
  const bounds = [];
  points.forEach(point => {
    const latLng = [point.coords.lat, point.coords.lng];
    bounds.push(latLng);
    L.marker(latLng).addTo(activeLeafletMap).bindPopup(point.label);
  });
  if (state.routeMap.pickupCoords && state.routeMap.destinationCoords) {
    L.polyline([[state.routeMap.pickupCoords.lat, state.routeMap.pickupCoords.lng], [state.routeMap.destinationCoords.lat, state.routeMap.destinationCoords.lng]], {
      color: "#35c7ff",
      weight: 5,
      opacity: 0.85
    }).addTo(activeLeafletMap);
  }
  activeLeafletMap.fitBounds(bounds, {
    padding: [28, 28],
    maxZoom: 15
  });
}
async function loadTripsForCurrentUser() {
  if (!state.authUser || !state.account) {
    state.trips = [];
    state.currentTrip = null;
    return;
  }
  try {
    const result = await listTripRecords();
    state.trips = result.bookings;
    state.currentTrip = (state.currentTripId ? state.trips.find(t => t.id === state.currentTripId) : state.trips[0]) || null;
  } catch (error) {
    state.alert = {
      type: 'error',
      message: error.message
    };
  }
  render();
}
function stopTripSubscription() {
  if (typeof state.unsubTrips === "function") {
    state.unsubTrips();
    state.unsubTrips = null;
  }
}
function subscribeToTrips() {
 stopTripSubscription();if(window.env?.FARAD_STAGE_MODE===true){let active=true;const timer=setInterval(()=>{if(active&&!document.hidden&&state.authUser)void loadTripsForCurrentUser();},15000);state.unsubTrips=()=>{active=false;clearInterval(timer);};return;}if(!db||!state.authUser)return;
 const uid=state.authUser.uid;let first=true;
 state.unsubTrips=watchParticipantTrips({db,helpers:firebaseHelpers,uid,onRows:rows=>{
  if(state.authUser?.uid!==uid)return;
  for(const trip of rows){const old=knownTripStatuses.get(trip.id);if(!first&&old!==trip.status)notifyTrip(trip);knownTripStatuses.set(trip.id,trip.status);}
  first=false;state.trips=rows;state.currentTrip=(state.currentTripId?rows.find(t=>t.id===state.currentTripId):rows[0])||null;
  if(locationTools.state.tripId&&!rows.some(t=>t.id===locationTools.state.tripId&&t.driverUid===uid&&['confirmed','en_route','arrived','in_transit'].includes(t.status)))locationTools.stop('Location sharing ended for this trip.');
  render();
 },onError:message=>{if(state.authUser?.uid===uid){state.alert={type:'info',message};render();}}});
}
function slugRouteId(value) {
  return String(value || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}
function capturePraeHireTransitFromUrl() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("praehireTransit") !== "1") {
    return;
  }
  const payload = {
    source: "praehire",
    uid: params.get("uid") || "",
    email: params.get("email") || "",
    fullName: params.get("fullName") || "",
    opportunityId: params.get("opportunityId") || "",
    company: params.get("company") || "",
    role: params.get("role") || "",
    destination: params.get("destination") || "",
    scheduledAt: params.get("scheduledAt") || ""
  };
  savePendingPraeHireTransit(payload);
  window.history.replaceState({}, document.title, `${window.location.pathname}${window.location.hash || ""}`);
}
async function createPendingInterviewRouteForUser(user, account) {
  if (!db || !user?.uid) {
    return null;
  }
  const pending = readPendingPraeHireTransit();
  if (!pending?.destination || !pending?.scheduledAt) {
    return null;
  }
  const interviewAt = new Date(pending.scheduledAt);
  if (Number.isNaN(interviewAt.getTime())) {
    clearPendingPraeHireTransit();
    setAlert("error", "PraeHire sent an interview route without a valid schedule.");
    return null;
  }
  const routeId = slugRouteId(`praehire-${pending.opportunityId}-${pending.destination}-${pending.scheduledAt}`) || `praehire-${Date.now()}`;
  const routeRef = doc(db, "users", user.uid, "pendingInterviewRoutes", routeId);
  const routeDoc = {
    id: routeId,
    source: "praehire",
    status: "pending_confirmation",
    routeType: "interview_day_transit",
    user: {
      uid: user.uid,
      email: user.email || account?.email || "",
      fullName: account?.fullName || user.displayName || pending.fullName || ""
    },
    praeHireAccount: {
      uid: pending.uid || "",
      email: pending.email || "",
      fullName: pending.fullName || ""
    },
    interview: {
      destination: pending.destination,
      scheduledTimestamp: pending.scheduledAt,
      scheduledAt: interviewAt.toISOString(),
      opportunityId: pending.opportunityId || "",
      company: pending.company || "",
      role: pending.role || ""
    },
    dispatch: {
      title: "Pending Interview Route",
      paymentStatus: "not_started",
      currency: "USD",
      driverConfirmationRequired: true
    },
    updatedAt: serverTimestamp(),
    createdAt: serverTimestamp()
  };
  await setDoc(routeRef, routeDoc, {
    merge: true
  });
  await setDoc(doc(db, "interview_routes", routeId), {
    ...routeDoc,
    userRoutePath: `users/${user.uid}/pendingInterviewRoutes/${routeId}`
  }, {
    merge: true
  });
  clearPendingPraeHireTransit();
  state.pendingInterviewRoutes = [routeDoc, ...state.pendingInterviewRoutes.filter(route => route.id !== routeId)];
  setAlert("success", "PraeHire interview route is ready. Confirm it from your Farad dashboard.");
  return routeDoc;
}
async function loadPendingInterviewRoutes() {
  if (!db || !state.authUser?.uid || state.account?.role !== "user") {
    state.pendingInterviewRoutes = [];
    return;
  }
  const snapshot = await getDocs(collection(db, "users", state.authUser.uid, "pendingInterviewRoutes"));
  state.pendingInterviewRoutes = snapshot.docs.map(item => ({
    id: item.id,
    ...item.data()
  }));
}
function applyDriverAccountToForm(account, user) {
  if (account.role !== "driver") {
    return;
  }
  state.driverForm = {
    ...state.driverForm,
    fullName: account.fullName || user.displayName || "",
    phone: account.phone || account.contact?.phone || "",
    countryCode: account.contact?.countryCode || "",
    country: account.contact?.country || "",
    vehicleType: account.vehicle?.type || "",
    brandModel: account.vehicle?.brandModel || "",
    modelYear: account.vehicle?.modelYearClaimed ? String(account.vehicle.modelYearClaimed) : "",
    baseFeeUsd: account.pricing?.baseFeeUsd ? String(account.pricing.baseFeeUsd) : "",
    perKmUsd: account.pricing?.perKmUsd ? String(account.pricing.perKmUsd) : "",
    payoutMethod: account.payout?.payoutMethod || "",
    vehicleImageFile: null,
    vehicleImageBase64: "",
    vehicleImageName: account.vehicle?.imageUrl ? "Uploaded image" : ""
  };
}
function mergeLocalAccessIntoAccount(account) {
  return account;
}
function openAuthenticatedDashboard(user, account, runId, message = "") {
  try {
    if (runId !== authSessionRun) {
      return;
    }
    state.authUser = user;
    state.account = normalizeAccountRole(mergeLocalAccessIntoAccount(account, user));
    state.loading = false;
    state.busy.auth = false;
    if (message) {
      state.alert = {
        type: "success",
        message
      };
    }
    applyDriverAccountToForm(state.account, user);
    subscribeToTrips();
    if (state.account.role === "user") {
      createPendingInterviewRouteForUser(user, state.account).then(loadPendingInterviewRoutes).then(render).catch(error => {
        console.warn("Farad could not hydrate the PraeHire interview route.", error);
      });
    }
    render();
  } catch (error) {
    captureAppError(error, {
      area: "auth",
      action: "hydrate-or-create-fallback-account"
    });
    state.loading = false;
    state.account = null; // A failed lookup never creates customer or driver access.
    setAlert("error", friendlyAuthError(error));
  }
}
async function hydrateSession(user) {
  window.dispatchEvent(new Event('farad-session-change'));
  if(locationTools.state.tripId)locationTools.stop();
  const changed = state.authUser?.uid !== user?.uid;
  state.authUser = user;
  if (changed) {
    stopTripSubscription();knownTripStatuses.clear();locationTools.stop();
    locationTools.state.status='idle';locationTools.state.point=null;locationTools.state.message='May I use your location for the pickup? You can type another address instead.';
    assistantUI.pendingAction=null;assistantUI.driverPrompt="";assistantUI.onboarding=false;assistantUI.onboardingMissing=[];assistantUI.driverMessages=[{role:"ai",content:"Tell me about your vehicle, your assigned jobs, or an active trip.",time:new Date()}];
    state.trips = [];
    state.currentTrip = null;
    state.currentTripId = '';
    state.intent = {};
    state.intentMissing = [];
    state.availableDrivers = [];
    state.selectedDriverId = '';
    state.approvedQuoteId = '';
    state.bookingRequestId = '';
    state.subscription = {
      status: 'inactive'
    };
    state.authClaims = {};
    state.mapEmbedUrl = '';
    state.conversation = [{
      role: 'ai',
      content: "Hi. Where would you like to go, or what do you need to move? We can work through the details together. You'll review any request before sending it to a driver.",
      source: 'system',
      time: new Date()
    }];
    state.commandInput = user ? assistantUI.pendingPrompt || '' : '';
    assistantUI.pendingPrompt='';
    for (const key of Object.keys(state.tripDraft)) state.tripDraft[key] = '';
  }
  if (!user) {
    state.account = null;
    state.loading = false;
    render();
    return;
  }
  try {
    state.authClaims = (await user.getIdTokenResult()).claims;
    state.account = null;
    const account = await loadAccountRecord(user.uid);
    if (!account) throw new Error('Your account record is not available yet. Complete registration or sign in again.');
    state.account = account;
    if (account.role === 'driver') state.driverForm = {
      ...state.driverForm,
      fullName: account.fullName || user.displayName || '',
      phone: account.phone || account.contact?.phone || '',
      country: account.contact?.country || '',
      countryCode: account.contact?.countryCode || '',
      vehicleType: account.vehicle?.type || '',
      brandModel: account.vehicle?.brandModel || '',
      modelYear: account.vehicle?.modelYearClaimed || '',
      baseFeeUsd: account.pricing?.baseFeeUsd || '',
      perKmUsd: account.pricing?.perKmUsd || ''
    };
    try {
      const payment = await verifyPaymentReturn();
      if (payment) state.alert = {
        type: payment.status === 'paid' ? 'success' : payment.status === 'pending' ? 'info' : 'error',
        message: payment.status === 'paid' ? 'Payment verified by the server.' : payment.message
      };
      state.subscription = await faradRequest('/subscription');
    } catch (error) {
      state.alert = {
        type: 'error',
        message: error.message
      };
    }
    await loadTripsForCurrentUser();
    subscribeToTrips();
  } catch (error) {
    state.alert = {
      type: 'error',
      message: error.message
    };
  }
  state.loading = false;
  render();
}
async function handleAuthSubmit(event) {
  event.preventDefault();
  clearAlert();
  state.busy.auth = true;
  render();
  try {
    const mode = state.roleView;
    const data = state.authForms[mode];
    rememberPreferredRole(mode.startsWith("driver") ? "driver" : "user");
    if (mode.endsWith("signup") && data.password !== data.confirmPassword) throw new Error("Passwords must match.");
    if (mode === "user-signup") {
      await signUpAccount({
        role: "user",
        ...data
      });
      setAlert("success", "User account created successfully.");
    } else if (mode === "driver-signup") {
      await signUpAccount({
        role: "driver",
        ...data
      });
      setAlert("success", "Driver account created. Complete vehicle verification next.");
    } else if (mode === "user-login") {
      await signInAccount({
        role: "user",
        email: data.email,
        password: data.password
      });
      setAlert("success", "Welcome back to Farad Fleet AI.");
    } else {
      await signInAccount({
        role: "driver",
        email: data.email,
        password: data.password
      });
      setAlert("success", "Driver portal opened.");
    }
  } catch (error) {
    setAlert("error", error.message || "Authentication failed.");
  } finally {
    state.busy.auth = false;
    render();
  }
}
async function handleActivationSubmit(event) {
  event.preventDefault();
  clearAlert();
  state.busy.auth = true;
  render();
  try {
    const role = state.roleView.startsWith("driver") ? "driver" : "user";
    const mode = role === "driver" ? "driver-signup" : "user-signup";
    const data = state.authForms[mode];
    rememberPreferredRole(role);
    if (data.password !== data.confirmPassword) {
      throw new Error("Your passwords do not match. Please make sure both password fields are the same.");
    }
    if (!data.fullName.trim() || !data.email.trim() || !data.password.trim()) {
      throw new Error("Complete your name, email and password. You can add a phone number in Settings later.");
    }
    const createdUser = await signUpAccount({role,...data});
    await hydrateSession(createdUser);
    state.authForms[state.roleView].email = data.email;
    state.authForms[state.roleView].password = data.password;
    if (isAdminEmail(data.email)) {
      setAlert("success", "Your account is ready. Continue with login or Google access.");
      return;
    }
    if (role === "driver") {
      setAlert("success", "Your driver account is ready. Tell Farad about your vehicle to start the review.");
      return;
    }
    setAlert("success", "Your account is ready. Where would you like to go? Your free allowance is available once per account.");
  } catch (error) {
    captureAppError(error, {
      area: "auth",
      action: "signup"
    });
    setAlert("error", friendlyAuthError(error));
  } finally {
    state.busy.auth = false;
    render();
  }
}
async function handleForgotPassword() {
  openPasswordReset({email:state.authForms[state.roleView]?.email?.trim()||"",send:requestPasswordReset});
}
async function handleGoogleAuth(event) {
  clearAlert();
  state.busy.auth = true;
  render();
  try {
    const mode = state.roleView;
    const role = mode.startsWith("driver") ? "driver" : "user";
    const intent = event?.currentTarget?.id === "google-signup-button" ? "signup" : "login";
    const activationMode = role === "driver" ? "driver-signup" : "user-signup";
    const email = state.authForms[mode]?.email?.trim() || state.authForms[activationMode]?.email?.trim() || "";
    rememberPreferredRole(role);
    await ensureAuthPersistence();
    const googleResult = await signInWithGoogleFlow({
      role,
      intent,
      email
    });
    if (googleResult?.user) {
      await hydrateSession(googleResult.user);
      setAlert("success", "Google secure access completed.");
      return;
    }
    setAlert("success", "Redirecting to Google secure access...");
  } catch (error) {
    captureAppError(error, {
      area: "auth",
      action: "google-signin"
    });
    setAlert("error", friendlyAuthError(error));
  } finally {
    state.busy.auth = false;
    render();
  }
}
function updateAuthField(mode, key, value) {
  state.authForms[mode][key] = value;
}
function updateActivationAuthField(roleMode, key, value) {
  const targetMode = roleMode.startsWith("driver") ? "driver-signup" : "user-signup";
  state.authForms[targetMode][key] = value;
}
function updateTripField(key, value) {
  state.tripDraft[key] = value;
  state.intent = intentFromDraft();
  state.availableDrivers = [];
  state.selectedDriverId = '';
  state.approvedQuoteId = '';
  state.bookingRequestId = '';
  const consent = document.querySelector('#booking-approval');
  if (consent) consent.checked = false;
  const button = document.querySelector('#create-trip-button');
  if (button) button.disabled = true;
}
function updateDriverField(key, value) {
  state.driverForm[key] = value;
}
function renderAlert() {
  if (!state.alert) {
    return "";
  }
  return `<div class="alert ${escapeHtml(state.alert.type)}">${escapeHtml(state.alert.message)}</div>`;
}
function renderAuthAlert() {
  if (!state.alert || state.authUser) {
    return "";
  }
  return `<div class="alert ${escapeHtml(state.alert.type)} inline-auth-alert">${escapeHtml(state.alert.message)}</div>`;
}
function praeHireLink(label = "PraeHire") {
  return `<a href="https://praehire.com" target="_blank" rel="noreferrer">${label}</a>`;
}
function updateActivationRequestField(key, value) {
  state.activationRequest[key] = value;
}
function updateActivationLookupField(key, value) {
  state.activationLookup[key] = value;
}
function renderLanding(){return promptViews.home({prompt:assistantUI.homePrompt,driver:landingPage()==='driver-portal'});}
function extraSocialButtons(intent){return configuredProviders(providerConfig).filter(name=>name!=='google').map(name=>'<button class="button secondary" type="button" data-social-provider="'+name+'" data-social-intent="'+intent+'" '+(state.busy.auth?'disabled':'')+'>Continue with '+providerDetails(name).label+'</button>').join('')+(configuredProviders(providerConfig).includes('apple')?'':'<p class="muted">Apple sign-in is not available yet. Google and email are available.</p>');}
function renderAuth() {
  const mode = state.roleView;
  const form = state.authForms[mode];
  const isDriverPortal = mode.startsWith("driver");
  const activationMode = isDriverPortal ? "driver-signup" : "user-signup";
  const activationForm = state.authForms[activationMode];
  return `
    <section class="auth-grid" id="home">
      <article class="auth-panel">
        <div class="section-heading">
          <h2>Access Farad</h2>
          <p>Choose the right portal. Customers start with a one-time free allowance and can upgrade when they choose. Drivers stay 100% free.</p>
        </div>
        ${renderAuthAlert()}
        <div class="tab-row">
          ${[["user-login", "User Login"], ["driver-login", "Driver Login"]].map(([value, label]) => `<button class="tab ${mode === value ? "active" : ""}" data-mode="${value}" aria-pressed="${mode === value}" type="button">${label}</button>`).join("")}
        </div>
        <form id="auth-form" class="stack-form">
          <label><span>Active Email</span><input type="email" data-auth-key="email" value="${escapeHtml(form.email || "")}" placeholder="name@example.com" required></label>
          ${renderPasswordField({
    mode,
    key: "password",
    label: "Secure Password",
    placeholder: "Secure password"
  })}
          <div class="form-foot">
            <button class="button primary" type="submit" ${state.busy.auth ? "disabled" : ""}>${state.busy.auth ? "Please wait..." : "Login"}</button>
            <button class="text-link" id="forgot-password" type="button">Forgot Password?</button>
          </div>
        </form>
        <div class="oauth-box">
          <div class="muted">${isDriverPortal ? "Drivers join Farad free. Continue with Google or email login to open the driver portal, complete verification, and receive rider tasks." : `Start with a one-time free allowance. Upgrade to ${PLAN_NAME} or Prae Ecosystem Pass only when you want higher limits.`}</div>
          <div class="form-foot">
            <button class="button secondary" id="google-auth-button" type="button" ${state.busy.auth ? "disabled" : ""}>
              Continue with Google for ${isDriverPortal ? "Driver Login" : "User Login"}
            </button>${extraSocialButtons("login")}
          </div>
        </div>
        <form id="activation-form" class="stack-form compact">
          <div class="section-heading">
            <h3>${isDriverPortal ? "Create Free Driver Account" : "Create Free User Account"}</h3>
            <p>${isDriverPortal ? "Driver onboarding is 100% free. Create your driver account, then complete verification and set your own USD trip rates." : `Create a free Farad account first. You can upgrade to ${PLAN_NAME} or Prae Ecosystem Pass later if you want higher limits.`}</p>
          </div>
          <label><span>Full Name</span><input data-activation-auth-key="fullName" value="${escapeHtml(activationForm.fullName || "")}" placeholder="Your full name" required></label>
          <label><span>Active Email</span><input type="email" data-activation-auth-key="email" value="${escapeHtml(activationForm.email || form.email || "")}" placeholder="name@example.com" required></label>
          ${renderPasswordField({
    mode: activationMode,
    key: "password",
    label: "Secure Password",
    placeholder: "Create a secure password"
  })}
          ${renderPasswordField({
    mode: activationMode,
    key: "confirmPassword",
    label: "Confirm Password",
    placeholder: "Repeat your secure password"
  })}
          <div class="form-foot">
            <button class="button primary" id="activate-account-submit" type="submit" ${state.busy.auth ? "disabled" : ""}>${state.busy.auth ? "Please wait..." : isDriverPortal ? "Create Free Driver Account" : "Create Free Account"}</button>
            <button class="button secondary" id="google-signup-button" type="button" ${state.busy.auth ? "disabled" : ""}>
              ${isDriverPortal ? "Continue with Google Free" : "Continue with Google Free"}
            </button>${extraSocialButtons("signup")}
          </div>
        </form>
        <div class="detail-card success-soft">
          <strong>${isDriverPortal ? "Driver access is free" : "Free access is open"}</strong>
          <p>${isDriverPortal ? "Farad does not charge drivers a subscription fee. If onboarding does not open, email support@praetechnologies.online for help." : `You can try Farad with a one-time free allowance. Upgrade is optional. If anything gets stuck, contact <a href="mailto:support@praetechnologies.online">support</a>.`}</p>
        </div>
      </article>
      <article class="auth-side panel-soft">
        <div class="section-heading">
          <h2>${isDriverPortal ? "Driver Portal" : "User Command Access"}</h2>
          <p>${isDriverPortal ? "Your vehicle profile is reviewed before you receive requests. You set your own USD rates and choose which assigned trips to accept." : "Describe your trip in your own words, review available driver estimates and decide whether to send a request."}</p>
        </div>
        <div class="detail-card danger-soft">
          <strong>Access requirements</strong>
          <p>${isDriverPortal ? "Drivers can join, submit a vehicle for review, publish USD rates and receive assigned requests without buying a subscription. Optional extra-use packs or plans are available for additional account use." : `${PLAN_NAME} and Prae Ecosystem Pass are optional monthly upgrades. Free users can still use normal Farad features with limits.`}</p>
        </div>
        <div class="detail-card">
          <strong>Protected Operations</strong>
          <p>Core infrastructure controls are privately protected in the background so the experience stays clean and safe for everyone else.</p>
        </div>
      </article>
    </section>
  `;
}
function renderTripWizard() {
  const question = currentTripQuestion();
  const value = state.tripDraft[question.key] || "";
  const completed = tripQuestions.filter(item => state.tripDraft[item.key]).length;
  return `
    <section class="panel-block">
      <div class="section-heading">
        <h3>Trip details</h3>
        <p>Farad asks one operational question at a time. You can move backward if anything changes.</p>
      </div>
      <div class="wizard-shell">
        <div class="wizard-meta">Question ${state.tripStep + 1} of ${tripQuestions.length} • Completed ${completed}/${tripQuestions.length}</div>
        <div class="wizard-prompt">${escapeHtml(question.prompt)}</div>
        <label class="wizard-field">
          <span>${escapeHtml(question.label)}</span>
          <input id="trip-question-input" data-trip-key="${question.key}" value="${escapeHtml(value)}" placeholder="${escapeHtml(question.placeholder)}">
        </label>
        <label class="wizard-field"><span>Time at the pickup location</span><select id="trip-time-zone" aria-describedby="trip-time-zone-help">${[...new Set(["UTC", Intl.DateTimeFormat().resolvedOptions().timeZone, ...(Intl.supportedValuesOf?.("timeZone") || [])])].filter(Boolean).map(zone => `<option value="${escapeHtml(zone)}" ${zone === (state.intent?.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC") ? "selected" : ""}>${escapeHtml(zone.replaceAll("_", " "))}</option>`).join("")}</select><small id="trip-time-zone-help">Your device time zone is selected first. Choose the pickup city’s time zone if it is different. Check it again before requesting a driver.</small></label>
        <div class="wizard-actions">
          <button class="button secondary" type="button" id="trip-prev" ${state.tripStep === 0 ? "disabled" : ""}>Previous Question</button>
          <button class="button secondary" type="button" id="trip-next">${state.tripStep === tripQuestions.length - 1 ? "Stay on Review" : "Next Question"}</button>
        </div>
      </div>
    </section>
  `;
}
function renderConversation(){return promptViews.chat({messages:state.conversation,prompt:state.commandInput,busy:state.busy.tripAi,pending:assistantUI.pendingAction?.driver?null:assistantUI.pendingAction,preferences:readPreferences(),voiceSupported:voiceAvailable(),voiceListening:assistantUI.voiceListening==='user',canSearch:Boolean(state.intent.pickup&&state.intent.destination&&!state.intentMissing.length),publicLandmarksConfirmed:state.intent?.publicLandmarksConfirmed===true,missing:state.intentMissing});}
function renderMarketplace() {
  const selected = state.availableDrivers.find(d => d.id === state.selectedDriverId);
  return '<section class="panel-block"><div class="section-heading"><h3>Available driver estimates</h3><p>These estimates use verified driver rates and straight-line distance, not live road or traffic prices. Review the resolved addresses. No external fleet partner is configured.</p></div>' + (state.availableDrivers.length ? state.availableDrivers.map(d => '<article class="driver-card"><strong>' + escapeHtml(d.fullName) + '</strong><p>' + escapeHtml(d.vehicle?.type) + ' · ' + escapeHtml(d.vehicle?.brandModel) + '</p><strong>' + escapeHtml(formatCurrency(d.quote.totalUsd)) + ' estimated</strong><button class="button secondary select-driver" data-driver-id="' + escapeHtml(d.id) + '" type="button">Review this estimate</button></article>').join('') : '<p>No matching available driver estimate yet. Complete the proposed details and request estimates.</p>') + (selected ? '<div class="detail-card"><h4>Review before requesting a driver</h4><p>Pickup: ' + escapeHtml(selected.route.pickup.label) + '</p><p>Destination: ' + escapeHtml(selected.route.destination.label) + '</p><p>Date: ' + escapeHtml(selected.intent.departureDate) + ' · ' + escapeHtml(selected.intent.departureWindow) + ' (' + escapeHtml(selected.intent.timeZone || (selected.intent.country === 'NG' ? 'Africa/Lagos' : 'UTC')) + ')</p><p>Cargo: ' + escapeHtml(selected.intent.cargo) + ' · ' + escapeHtml(selected.intent.cargoKg || 'Not applicable') + ' kg</p><p>Requested arrival deadline: ' + escapeHtml(selected.intent.arrivalDeadline || 'Not supplied') + '. No traffic-aware ETA is promised.</p><p>Estimated distance: ' + escapeHtml(selected.route.estimatedKm) + ' km (straight-line). Estimated fare: ' + escapeHtml(formatCurrency(selected.quote.totalUsd)) + '. Quote expires ' + escapeHtml(formatDateTime(selected.expiresAt)) + '. The driver must accept this amount; changes require a new quote and approval.</p><label><input type="checkbox" id="booking-approval" ' + (state.approvedQuoteId === selected.quoteId ? 'checked' : '') + '> I approve these addresses, timing and estimated fare, and request this driver. This does not charge me or confirm the booking.</label><button class="button primary" type="button" id="create-trip-button" ' + (state.approvedQuoteId !== selected.quoteId || state.busy.drivers ? 'disabled' : '') + '>Request driver approval</button></div>' : '') + '</section>';
}
function renderPendingInterviewRoutes() {
  if (state.account?.role !== "user" || state.pendingInterviewRoutes.length === 0) {
    return "";
  }
  return `
    <section class="panel-block success-soft">
      <div class="section-heading">
        <h3>Pending Interview Routes</h3>
        <p>PraeHire interview transit is ready for Farad driver confirmation.</p>
      </div>
      <div class="driver-list">
        ${state.pendingInterviewRoutes.map(route => `
            <article class="driver-card">
              <div class="driver-top">
                <div>
                  <strong>${escapeHtml(route.interview?.company || "Interview Route")}</strong>
                  <div class="muted">${escapeHtml(route.interview?.role || "Interview")} at ${escapeHtml(route.interview?.destination || "destination pending")}</div>
                </div>
                <div class="price-pill">${escapeHtml(route.status || "pending_confirmation")}</div>
              </div>
              <div class="muted">Scheduled: ${escapeHtml(formatDateTime(route.interview?.scheduledAt || route.interview?.scheduledTimestamp || ""))}</div>
              <div class="driver-actions">
                <button class="button primary use-interview-route" data-route-id="${escapeHtml(route.id)}" type="button">Use This Route</button>
              </div>
            </article>
          `).join("")}
      </div>
    </section>
  `;
}
function renderMapPanel(){const route=state.currentTrip?.route||state.availableDrivers[0]?.route;const map=route?computeMapUrl({lat:route.pickup.lat,lng:route.pickup.lon},{lat:route.destination.lat,lng:route.destination.lon}):'';return '<section class="support-note"><h2>Your route</h2>'+trackingMap(route,state.currentTrip?.tracking)+'<p>'+(route?escapeHtml(route.pickup.label)+' → '+escapeHtml(route.destination.label):'Your route will appear after the addresses are resolved.')+'</p><button class="button secondary" type="button" data-open-map '+(!route?'disabled':'')+'>'+(assistantUI.mapExpanded?'Hide map':'Load map')+'</button>'+(assistantUI.mapExpanded&&map?'<iframe class="lazy-map" loading="lazy" referrerpolicy="no-referrer" title="Map of your requested route" src="'+escapeHtml(map)+'"></iframe><p class="map-disclaimer">© OpenStreetMap contributors. Straight-line estimate; this is not a road route or traffic forecast.</p>':'')+'<button class="text-button" type="button" data-open-vr '+(!route?'disabled':'')+'>Optional VR preview</button><p class="map-disclaimer">The standard route details work without VR. Compatible hardware and browser permission are required.</p></section>';}
function renderSubscriptionGate() {
  const unlocked = isPremiumUnlocked();
  return `
    <section class="panel-block ${unlocked ? "success-soft" : "panel-soft"}">
      <div class="section-heading">
        <h3>Farad Access Status</h3>
        <p>Farad core tools stay open with a one-time free allowance. Upgrade is optional and never blocks normal sign-in.</p>
      </div>
      <div class="gate-row">
        <div>
          <strong>${unlocked ? `${PLAN_NAME} active` : "Free access active"}</strong>
          <p>${unlocked ? "Your higher monthly limits are active." : `Your one-time free allowance is available. Choose a USD monthly upgrade only when you want higher limits.`}</p>
        </div>
        ${unlocked ? "" : `<div class="form-foot">
                <button class="button primary" data-subscribe-tier="${PRODUCT_TIER}" type="button">${PLAN_NAME} - USD ${MONTHLY_PLAN_USD}/month</button>
                <button class="button secondary" data-subscribe-tier="${ECOSYSTEM_TIER}" type="button">Prae Ecosystem Pass - USD ${ECOSYSTEM_PLAN_USD}/month</button>
              </div>`}
      </div>
    </section>
  `;
}
function renderAccessSetup() {
  const isDriverPortal = state.account?.role === "driver";
  return `
    <section class="dashboard-shell">
      <div class="dashboard-top">
        <div>
          <p class="eyebrow">${isDriverPortal ? "Driver Access Setup" : "Access Setup"}</p>
          <h2>Welcome, ${escapeHtml(state.account?.fullName || state.authUser?.displayName || state.authUser?.email || "Operator")}</h2>
          <p class="lead small">Your account is ready. Complete activation to open the full Farad command workspace instantly.</p>
        </div>
        <div class="top-actions">
          <button class="button secondary" id="logout-button" type="button">Sign Out</button>
        </div>
      </div>
      <section class="panel-block">
        <div class="section-heading">
          <h3>Activation in progress</h3>
          <p>If you already completed payment, Farad will open your dashboard as soon as the secure access check finishes. If it does not, contact <a href="mailto:support@praetechnologies.online">support</a>.</p>
        </div>
      </section>
    </section>
  `;
}
function renderTripStatus() {
  const t = state.currentTrip;
  if (!t) return '';
  const cancellable = ['awaiting_driver_response', 'confirmed', 'en_route', 'arrived'].includes(t.status);
  return '<section class="panel-block"><h3>Booking status</h3><p role="status">' + escapeHtml(tripStatusReply(t.status)) + '</p>' + (t.receipt ? '<div class="detail-card"><strong>Assigned driver confirmed</strong><p>Receipt ' + escapeHtml(t.receipt.id) + ' · ' + escapeHtml(formatDateTime(t.receipt.confirmedAt)) + '</p></div>' : '<p>Waiting for assigned driver confirmation. No confirmed booking receipt exists.</p>') + '<p>Approved estimate: ' + escapeHtml(formatCurrency(t.quote?.totalUsd || 0)) + '. Payment: ' + escapeHtml(t.paymentStatus) + '. A verified customer payment is not proof of a driver payout.</p>' + (t.tracking ? '<p>Last location shared by the assigned driver: ' + escapeHtml(formatDateTime(t.tracking.at)) + ' · accuracy ' + escapeHtml(t.tracking.accuracy) + ' m. This is not continuous live tracking.</p>' : '<p>No location has been shared by the assigned driver.</p>') + (t.receipt && t.contact?.driverPhone ? '<a class="button secondary" href="tel:' + escapeHtml((t.contact.driverCountryCode || '') + t.contact.driverPhone) + '">Contact assigned driver</a>' : '') + '<button class="button secondary" id="refresh-trip" type="button">Refresh status</button>' + (cancellable ? '<button class="button secondary" id="cancel-current-trip" type="button">Cancel request</button>' : '') + (t.status === 'completed' && t.paymentStatus !== 'paid' ? '<button class="button primary" id="pay-driver-button" type="button" ' + (state.busy.payment ? 'disabled' : '') + '>Review completed-trip payment</button>' : '') + (t.paymentStatus === 'paid' ? '<button class="button secondary" id="request-refund" type="button">Request refund review</button><p>Refund status: ' + escapeHtml(t.refundStatus || 'No refund requested') + '. Refunds require support review; no automatic refund is claimed.</p>' : '') + '</section>';
}
function renderDriverOnboarding() {
  const question = currentDriverQuestion();
  const value = state.driverForm[question.key] || "";
  const verificationState = state.account?.verification?.state || "not_started";
  const verificationMessage = state.account?.verification?.message || "Complete the driver onboarding wizard and upload a clear vehicle image.";
  const rejected = verificationState === "rejected" || verificationState === "locked" || state.account?.status === "locked";
  return `
    <section class="panel-block" id="driver-portal">
      <div class="section-heading">
        <h3>Verified Driver Portal</h3>
        <p>Farad Fleet AI collects your driver details one step at a time, then runs a human verification review.</p>
      </div>
      ${rejected ? `<div class="detail-card danger-soft"><strong>Vehicle inspection verification failed.</strong><p>${escapeHtml(verificationMessage)} To appeal your model year status or complete manual verification, please talk directly to Mexty at <a href="https://mexty101.web.app" target="_blank" rel="noreferrer">mexty101.web.app</a>.</p></div>` : `<div class="detail-card"><strong>Verification status</strong><p>${escapeHtml(verificationState)} • ${escapeHtml(verificationMessage)}</p></div>`}
      <div class="wizard-shell">
        <div class="wizard-meta">Question ${state.driverStep + 1} of ${driverQuestions.length}</div>
        <div class="wizard-prompt">${escapeHtml(question.prompt)}</div>
        <label class="wizard-field">
          <span>${escapeHtml(question.label)}</span>
          <input id="driver-question-input" data-driver-key="${question.key}" value="${escapeHtml(value)}" placeholder="${escapeHtml(question.placeholder)}">
        </label>
        <div class="wizard-actions">
          <button class="button secondary" type="button" id="driver-prev" ${state.driverStep === 0 ? "disabled" : ""}>Previous Question</button>
          <button class="button secondary" type="button" id="driver-next">${state.driverStep === driverQuestions.length - 1 ? "Stay on Review" : "Next Question"}</button>
        </div>
      </div>
      <form id="driver-onboarding-form" class="stack-form compact">
        <label>
          <span>Vehicle Image for AI Verification</span>
          <input id="driver-image" type="file" accept="image/*">
        </label>
        <div class="muted">Submit a clear vehicle photo. An authorized reviewer must verify identity, vehicle suitability and operating permissions.</div>
        <button class="button primary" type="submit" ${state.busy.driverSave ? "disabled" : ""}>${state.busy.driverSave ? "Verifying vehicle..." : "Submit Driver Verification"}</button>
      </form>
    </section>
  `;
}
function renderDriverTrips() {
  const transitions = {
    awaiting_driver_response: [['accepted', 'Accept and confirm'], ['reject', 'Reject']],
    confirmed: [['en_route', 'Start approach'], ['cancelled', 'Cancel']],
    en_route: [['arrived', 'Mark arrived'], ['cancelled', 'Cancel']],
    arrived: [['in_transit', 'Start journey'], ['cancelled', 'Cancel']],
    in_transit: [['completed', 'Mark completed']]
  };
  return '<section class="panel-block"><h3>Your trip requests</h3><label><input type="checkbox" id="driver-available" disabled aria-label="Current driver availability; use Review availability to change it" ' + (state.account?.available ? 'checked' : '') + '> Available for new booking requests</label><p>New requests appear here after your driver review is complete. Check the pickup, destination and price before accepting.</p>' + state.trips.filter(t=>t.driverUid===(state.account?.uid||state.authUser?.uid)).map(t => '<article class="driver-card"><strong>' + escapeHtml(t.pickup) + ' → ' + escapeHtml(t.destination) + '</strong><p>' + escapeHtml(t.status) + ' · ' + escapeHtml(formatCurrency(t.quote?.totalUsd || 0)) + '</p>' + (transitions[t.status] || []).map(([action, label]) => '<button class="button secondary trip-status" data-trip-id="' + escapeHtml(t.id) + '" data-status="' + action + '" type="button">' + label + '</button>').join('') + (['confirmed', 'en_route', 'arrived', 'in_transit'].includes(t.status) ? '<button type="button" class="button secondary share-trip-location" data-trip-id="' + escapeHtml(t.id) + '">Share live location</button>' : '') + '</article>').join('') + '</section>';
}
function renderAdminCard() {
  if (!isAdminAccount()) return '';
  return '<section class="panel-block"><h3>Farad driver review</h3><p>Administrator access comes from a server-issued claim. Verify identity, vehicle, local operating permissions, service cities and capacity independently. Image-model output cannot approve a driver.</p><form id="driver-review-form" class="stack-form"><label>Driver account ID<input name="driverId" required></label><label>Verified cargo capacity (kg)<input name="capacityKg" type="number" min="1" max="100000" required></label><label>Private evidence record reference<input name="evidenceReference" maxlength="160" required></label><label>Approved service cities<textarea name="serviceAreas" rows="4" placeholder="City | latitude | longitude | radius in km" aria-describedby="service-area-help"></textarea><small id="service-area-help">Required for approval. One city per line, up to 20. Use a public city centre and a verified radius from 1 to 100 km. Both pickup and destination must lie in approved service areas. Country comes from the driver profile.</small></label><label>Decision<select name="decision"><option value="reject">Reject</option><option value="approve">Approve</option></select></label><button class="button primary" type="submit">Save authorized review</button></form></section>';
}
function renderIntegrationCard(provider, label) {
  const integration = state.integrations[provider];
  const status = integration.status || "not_connected";
  return `
    <article class="integration-card">
      <div class="integration-top">
        <strong>${escapeHtml(label)}</strong>
      </div>
      <div class="form-foot">
        <button class="button primary connect-integration" data-integration-connect="${provider}" type="button" ${status === "pending" ? "disabled" : ""}>
          ${status === "connected" ? "Connected" : status === "pending" ? "Waiting" : "Connect"}
        </button>
      </div>
    </article>
  `;
}
function renderIntegrationsMarketplacePanel() {
  return `
    <section class="panel-block">
      <div class="section-heading">
        <h3>Integrations Marketplace</h3>
      </div>
      <div class="integration-grid">
        ${renderIntegrationCard("chatgpt", "ChatGPT")}
        ${renderIntegrationCard("calendar", "Google Calendar")}
        ${renderIntegrationCard("slack", "Slack")}
      </div>
    </section>
  `;
}
function renderDeveloperSettingsPanel() {
  const token = state.developerSettings.apiToken;
  const created = state.developerSettings.tokenCreatedAt ? formatDateTime(state.developerSettings.tokenCreatedAt) : "No active token";
  return `
    <section class="panel-block">
      <div class="section-heading">
        <h3>Developer Settings</h3>
        <p>Manage a mocked Farad API token for future automations, partner dispatches, and secure account extensions.</p>
      </div>
      <div class="developer-token-box">
        <div>
          <span class="muted">Current API Token</span>
          <code>${token ? escapeHtml(token) : "No token generated yet"}</code>
        </div>
        <div>
          <span class="muted">Created</span>
          <strong>${escapeHtml(created)}</strong>
        </div>
      </div>
      <div class="form-foot">
        <button class="button primary" id="generate-api-token" type="button">${token ? "Regenerate Token" : "Generate Token"}</button>
        <button class="button secondary" id="revoke-api-token" type="button" ${token ? "" : "disabled"}>Revoke Token</button>
      </div>
    </section>
  `;
}
function renderUserPremiumWorkspace() {
  if (state.account?.role !== "user") {
    return "";
  }
  return `
    <section class="premium-workspace">
      <div class="tab-row workspace-tabs">
        <button class="tab ${state.userWorkspaceTab === "integrations" ? "active" : ""}" data-user-workspace-tab="integrations" type="button">Integrations Marketplace</button>
        <button class="tab ${state.userWorkspaceTab === "developer" ? "active" : ""}" data-user-workspace-tab="developer" type="button">Developer Settings</button>
      </div>
      ${state.userWorkspaceTab === "developer" ? renderDeveloperSettingsPanel() : renderIntegrationsMarketplacePanel()}
    </section>
  `;
}
function renderFounderAndPolicies() {
  const page = landingPage();
  if (page === "founder") {
    return `
      <section class="page-shell" id="founder">
        <div class="founder-hero">
          <div class="founder-mark">
            <img src="/logo.png" alt="Farad logo">
          </div>
          <h1 class="founder-title">The Mind Behind Farad</h1>
        </div>
        <article class="panel-block page-panel narrative-card">
          <p class="policy-text">
I am <strong>Jeremiah Adedurin</strong>, also known as Jerry Adedurin, Founder of Prae Autonomous Systems, AI Engineer, Software Engineer, Product Builder, and the architect behind Farad. I hold a Bachelor of Science (B.Sc.) in Computer Science, Magna Cum Laude (High Honors), from University of the People and develop AI-powered software products for a global audience.
</p>
          <p class="policy-text">
            My journey into technology was built on persistence, reinvention, and an obsession with designing systems that solve real human problems at scale. I taught myself to master complex tools, sharpened my engineering mindset through years of deep practice, and kept building until difficult ideas became usable products.
          </p>
          <p class="policy-text">
            Farad exists because movement, logistics, and delivery should feel smarter, calmer, and more coordinated. I built it to turn modern automation into something practical people can trust every day.
          </p>
        </article>
        <article class="panel-block page-panel narrative-card">
          <div class="section-heading">
            <h3>Why Farad?</h3>
          </div>
          <p class="policy-text">
            I built Farad because transportation and delivery should not feel chaotic, wasteful, or guess-heavy. Whether someone is moving across town, dispatching a driver, or managing premium logistics, the experience should be smooth, exact, and intelligent from start to finish.
          </p>
        </article>
      <article class="panel-block page-panel narrative-card"><section class="founder-media" id="founder-media" aria-labelledby="founder-media-heading">
  <h2 id="founder-media-heading">Founder in the Media</h2>
  <div class="media-list">
    <article class="media-card">
      <p><strong>BusinessDay</strong> · <time datetime="2026-10-23">23 October 2026</time></p>
      <h3 data-historical-title>Stroke survivor resumes Computer Science degree through UoPeople</h3>
      <p>A profile of Jeremiah Adedurin’s education and work building Prae Autonomous Systems products.</p>
      <a href="https://businessday.ng/news/article/stroke-survivor-resumes-computer-science-degree-through-uopeople/" target="_blank" rel="noopener noreferrer">Read the BusinessDay feature</a>
    </article>
    <article class="media-card">
      <p><strong>University of the People · Student Stories</strong></p>
      <h3 data-historical-title>“UoPeople Was the Only University That Felt Possible”: Jeremiah A., a Computer Science Student from Nigeria</h3>
      <p>The university’s account of Jeremiah’s learning journey and product-building work.</p>
      <a href="https://www.uopeople.edu/student-experience/student-life/student-stories/jeremiah-a-uopeople-student-stories/" target="_blank" rel="noopener noreferrer">Read the university story</a>
    </article>
  </div>
  <p class="media-context">Original headlines describe the time of publication. Jeremiah is now a B.Sc. Computer Science graduate, Magna Cum Laude (High Honors), of University of the People. These features do not imply publisher endorsement of Prae Autonomous Systems or its products.</p>
</section></article>
</section>
    `;
  }
  if (page === "policies") {
    return `
      <section class="page-shell" id="policies">
        <article class="panel-block page-panel legal-panel">
          <div class="section-heading">
            <h2>Privacy Policy</h2>
            <p>Last updated: 3 December 2026</p>
          </div>

          <p class="policy-text"><strong>About Farad</strong></p><p class="policy-text">Farad helps people plan rides, transport and deliveries in their own words. It is built by Prae Autonomous Systems. Farad accepts accounts and domestic trip requests across countries. Rides and deliveries are available only where approved, available drivers have verified service areas covering both your pickup and destination. Local legal requirements and location-provider coverage also apply. Support for an international address does not promise an operating service in that country or city. No external logistics partner is connected in this release. Cross-border trips are not supported. Farad is not an emergency service or a self-driving taxi.</p>
          <p class="policy-text"><strong>Accounts and trip requests</strong></p><p class="policy-text">Create an account with email or Google. Drivers join free and need an authorized review before receiving requests. Check your pickup, destination, estimate and driver details. Sending a request does not confirm a trip. The assigned driver must accept first. Estimates may use straight-line distance; they are not traffic forecasts.</p>
          <p class="policy-text"><strong>Free and paid use</strong></p><p class="policy-text">Each account has a one-time free allowance of 10 messages to Farad, 6 driver searches and 2 trip requests. It does not renew. The existing USD 29 Farad plan and USD 39 Prae Ecosystem Pass are optional monthly plans with 300 messages, 150 searches and 60 requests per UTC calendar month. Paid access lasts 30 days per verified payment. Trip fares are separate. Existing subscription records and earlier usage are preserved. Optional one-time extra-use packs add the published allowances after backend payment verification, for customers and drivers on any plan. Credits are used after included allowances, do not expire or reset and do not change subscriptions. They are Farad service allowances, not Groq tokens, money or trip fares. Refund requests require support review.</p>
          <p class="policy-text"><strong>Privacy and location</strong></p><p class="policy-text">Farad uses account, trip, vehicle, payment-reference and preference records to run the service. Location and microphone access are optional. You can type a pickup instead and review a shared pickup point before using it. Driver location is shared only with trip participants while the driver chooses to share it. Sharing stops when this screen is hidden or closed. Connection or device limits can delay updates. Voice recognition may use your browser’s speech provider; you can keep typing. Firebase and Supabase process service records, and hosted checkout is provided by Flutterwave. When AI assistance is enabled, Groq may process your trip messages and proposed trip details to understand your request. Avoid sharing passwords, card details or identity documents in chat. These providers may process data outside your country. Using Farad does not mean every payment method or local transport service is available in your location.</p>
          <p class="policy-text"><strong>Maps, payments and your choices</strong></p><p class="policy-text">Optional maps use OpenStreetMap. Public landmark lookup uses Geoapify with app-wide rate limiting and caching after your confirmation. Do not submit private home addresses, personal details or exact GPS points for that lookup. Exact private pickup lookup needs a suitable separately configured provider. Hosted checkout uses Flutterwave. A browser payment message never grants access: the server must verify it. Farad does not ask you to enter card details into chat. Sounds, spoken replies, browser alerts and VR are optional and depend on your device. Standard text controls remain available.</p>
          <p class="policy-text"><strong>Refunds, safety and support</strong></p><p class="policy-text">Refund requests go through Prae Autonomous Systems support review. A request does not issue an automatic refund. Driver payouts and emergency assistance are not connected through this release. For account, privacy, deletion, payment or trip questions, <a href="mailto:support@praetechnologies.online">contact support</a>. Contact local emergency services directly for urgent help.</p>
        </article>
      </section>
    `;
  }
  return `
    <section class="page-shell compact-empty"></section>
  `;
}
function renderUserDashboard(){return promptViews.customerFrame({name:(state.account?.fullName||state.authUser?.displayName||'there').split(' ')[0],chat:renderConversation(),usage:renderUsageSummary(),plans:promptViews.pricing(),review:locationPanel()+renderMarketplace()+renderTripStatus(),map:renderMapPanel(),manual:renderTripWizard(),more:window.env?.FARAD_STAGE_MODE===true?'<p>Extra account tools are disabled in this private test preview.</p>':renderUserPremiumWorkspace(),admin:renderAdminCard(),pendingRoutes:renderPendingInterviewRoutes()});}
function renderDriverDashboard(){const profile=renderDriverOnboarding().replace(/(<input[^>]*id="driver-image"[^>]*)(>)/,'$1 disabled aria-label="Private uploads are not available yet"$2').replace(/(<input[^>]*id="driver-available"[^>]*)(>)/,'$1 disabled$2');return promptViews.driverFrame({name:(state.account?.fullName||state.authUser?.displayName||'driver').split(' ')[0],chat:promptViews.chat({messages:assistantUI.driverMessages,prompt:assistantUI.driverPrompt,busy:false,driver:true,pending:assistantUI.pendingAction?.driver?assistantUI.pendingAction:null,preferences:readPreferences(),voiceSupported:voiceAvailable(),voiceListening:assistantUI.voiceListening==='driver',missing:assistantUI.onboardingMissing||[]}),jobs:'<section class="support-note"><button type="button" class="text-button" data-trip-notifications>Allow trip notifications</button><p>Optional browser alerts while the app is connected. No background alerts are promised when it is closed.</p></section>'+(locationTools.state.tripId?'<section class="support-note"><p role="status">'+escapeHtml(locationTools.state.message)+'</p><button type="button" class="button secondary" data-location-stop>Stop sharing location</button></section>':'')+renderDriverTrips(),profile,extras:renderUsageSummary()+'<details class="extra-tools"><summary>Optional monthly plans</summary>'+promptViews.pricing()+'</details>',admin:renderAdminCard(),verified:state.account?.status==='verified'&&state.account?.verification?.approved===true,available:state.account?.available===true});}
function renderApp(){
 const focused=document.activeElement,focusId=focused?.id,selection=typeof focused?.selectionStart==='number'?[focused.selectionStart,focused.selectionEnd]:null;const page=landingPage();
 const nav='<a class="skip-link" data-skip-main href="#main-content">Skip to main content</a><header class="topbar"><a class="brand" href="#home"><img src="/logo.png" alt="Farad" width="42" height="42"><div><strong>Farad</strong><span>Travel and deliveries, made simpler.</span></div></a><button class="menu-button" id="menu-button" type="button" aria-expanded="'+Boolean(state.menuOpen)+'" aria-controls="site-nav">Menu</button><nav id="site-nav" class="'+(state.menuOpen?'open':'')+'" aria-label="Main navigation"><a href="#home">Ask Farad</a><a href="#pricing">Plans</a><a href="#download">Download</a><a href="#driver-portal" data-portal="driver">For drivers</a><a href="#founder">About</a><a href="#policies">Policies</a><a href="#drivers">Meet drivers</a>'+(state.authUser?'<button type="button" class="text-button" data-back-chat>My assistant</button>':'<button type="button" class="text-button" data-open-auth>Sign in</button>')+'</nav>'+(window.FaradTheme?.control()||'')+'</header>';
 let content;if(page==='download'||page.startsWith('download-'))content=renderDownloads(window.navigator,page);else if(page==='founder'||page==='policies')content=renderFounderAndPolicies();else if(page==='pricing')content=promptViews.pricing()+(state.authUser?'<button type="button" class="button secondary" data-back-chat>Back to my assistant</button>':assistantUI.showAuth?renderAuth():'');else if(state.authUser&&state.account)content=isDriver()?renderDriverDashboard():renderUserDashboard();else content=renderLanding()+'<section class="auth-welcome"><a class="button secondary" href="#download">Download Farad</a><p>Find versions and installation options for your device.</p></section>'+(assistantUI.showAuth?renderAuth():'<section class="auth-welcome"><p>Start with a one-time free allowance. Your trips and payments always need your approval.</p><button class="button secondary" type="button" data-open-auth>Sign in or create an account</button></section>');
 app.dataset.accountUid=state.authUser?.uid||'';app.innerHTML='<div class="shell">'+nav+(state.alert?renderAlert():'')+'<main id="main-content" tabindex="-1">'+content+'</main><footer class="footer"><span>&copy; 2026 Prae Autonomous Systems. All rights reserved.</span><span><a href="#founder">Founder and media</a> · <a href="#download">Download</a> · <a href="#policies">Terms, privacy and refunds</a> · <a href="mailto:support@praetechnologies.online">Get support</a></span></footer></div>';
 if(window.env?.FARAD_STAGE_MODE===true){const notice=document.createElement('aside');notice.className='staging-notice';notice.setAttribute('role','note');notice.textContent='Private staging preview. Test customers, driver and estimates only. No real ride, delivery or payment. Use Maryland Mall, Lagos and Ikeja City Mall, Lagos for the test route.';if(state.authUser){const test=document.createElement('button');test.type='button';test.id='run-staging-checks';test.className='button secondary';test.textContent=assistantUI.stageChecking?'Checking sandbox…':'Run isolated sandbox checks';test.disabled=Boolean(assistantUI.stageChecking);notice.append(document.createElement('br'),test);const output=document.createElement('pre');output.id='staging-check-results';output.setAttribute('role','status');output.textContent=assistantUI.stageResults||'';notice.append(output);}app.prepend(notice);}
 if(page==='drivers'){document.querySelector('#main-content').replaceChildren(driverHighlights());}wireEvents();mountImmersiveControls(document.querySelector('#main-content'));if(focusId){const focus=document.getElementById(focusId);if(focus){focus.focus({preventScroll:true});if(selection)try{focus.setSelectionRange(...selection);}catch{}}}
}
function wireEvents() {
  promptController.wire();
  document.querySelector('[data-account-settings]')?.addEventListener('click',()=>openAccountSettings().catch(()=>setAlert('error','Settings could not open. Please sign in again.')));
  document.querySelectorAll('[data-social-provider]').forEach(button=>button.addEventListener('click',async()=>{
   const name=button.dataset.socialProvider,intent=button.dataset.socialIntent;state.busy.auth=true;
   const role=state.roleView.startsWith('driver')?'driver':'user';render();
   try{const result=await signInWithSocialFlow(name,{role,intent});if(result?.user){await hydrateSession(result.user);setAlert('success','You’re signed in.');}}
   catch(error){setAlert('error',socialAuthMessage(error));}finally{state.busy.auth=false;render();}
  }));
  document.querySelector('#run-staging-checks')?.addEventListener('click',async()=>{if(assistantUI.stageChecking)return;assistantUI.stageChecking=true;assistantUI.stageResults='Checking the deployed isolated environment…';render();try{const {runStagingChecks}=await import('./prompt/staging-checks.js');const result=await runStagingChecks(faradRequest,text=>{assistantUI.stageResults=text;const output=document.querySelector('#staging-check-results');if(output)output.textContent=text;});assistantUI.stageResults+=(result.passed?'\nAll non-payment sandbox checks passed.':'');}catch(error){assistantUI.stageResults+='\nStopped: '+error.message;}finally{assistantUI.stageChecking=false;await hydrateSession(state.authUser);render();}});
  document.querySelector('[data-location-find]')?.addEventListener('click',()=>locationTools.locate());
  document.querySelector('[data-location-use]')?.addEventListener('click',()=>{
    const point=locationTools.choose(true);if(!point)return;
    const pickup='GPS: '+point.lat.toFixed(6)+','+point.lon.toFixed(6);
    state.tripDraft.pickup=pickup;state.intent.pickup=pickup;
    state.conversation.push({role:'ai',content:'I have selected your shared pickup point. Where would you like to go? You can also tell me a different pickup.',time:new Date()});render();
  });
  document.querySelector('[data-location-manual]')?.addEventListener('click',()=>{const wasGps=/^GPS:/.test(state.tripDraft.pickup||'');locationTools.choose(false);if(wasGps){state.tripDraft.pickup='';state.intent.pickup='';}state.commandInput='';render();document.querySelector('#command-input')?.focus();});
  document.querySelector('[data-location-stop]')?.addEventListener('click',()=>locationTools.stop());
  document.querySelector('[data-trip-notifications]')?.addEventListener('click',async()=>{if(!window.Notification){setAlert('info','This browser does not support alerts. Keep Farad open for trip updates.');return;}const permission=await Notification.requestPermission();setAlert('info',permission==='granted'?'Browser trip alerts are allowed while Farad is connected.':'You can still see trip updates in Farad.');});

  document.querySelector('#booking-approval')?.addEventListener('change', event => {
    const q = state.availableDrivers.find(d => d.id === state.selectedDriverId);
    state.approvedQuoteId = event.target.checked ? q?.quoteId || '' : '';
    render();
  });
  document.querySelector('#cancel-current-trip')?.addEventListener('click', async () => {
    if (!await confirmAction('Cancel this booking request? Refunds, if applicable, require separate support review.')) return;
    try {
      await updateTripLifecycle(state.currentTrip.id, {
        status: 'cancelled'
      });
      await refreshCurrentTrip();
    } catch (error) {
      setAlert('error', error.message);
    }
  });
  document.querySelector('#request-refund')?.addEventListener('click', async () => {
    if (!await confirmAction('Send a refund-review request to support? This does not issue a refund.')) return;
    try {
      const r = await faradRequest('/bookings/' + encodeURIComponent(state.currentTrip.id) + '/refund', {});
      await refreshCurrentTrip();
      setAlert('success', r.notice || 'Refund review is pending. No money has been returned.');
    } catch (error) {
      setAlert('error', error.message);
    }
  });
  document.querySelector('#driver-available')?.addEventListener('change', async event => {
    try {
      const r = await faradRequest('/drivers/availability', {
        available: event.target.checked
      });
      state.account.available = r.available;
      render();
    } catch (error) {
      setAlert('error', error.message);
    }
  });
  document.querySelectorAll('.share-trip-location').forEach(button => button.addEventListener('click', () => shareTripLocation(button.dataset.tripId)));
  document.querySelector('#verify-email')?.addEventListener('click', async () => {
    try {
      await requestEmailVerification();
      setAlert('success', 'Verification email requested. Complete it, then sign in again.');
    } catch {
      setAlert('error', 'Verification email could not be sent. Please try again later.');
    }
  });
  document.querySelector('#driver-review-form')?.addEventListener('submit', async event => {
    event.preventDefault();
    if (!await confirmAction('Save this independently verified driver review?')) return;
    const data = new FormData(event.currentTarget);
    try {
      await faradRequest('/drivers/review', {
        driverId: data.get('driverId'),
        capacityKg: Number(data.get('capacityKg')),
        evidenceReference: data.get('evidenceReference'),
        serviceAreas: String(data.get('serviceAreas')||'').split(/\r?\n/).filter(line=>line.trim()).map(line=>{const parts=line.split('|').map(v=>v.trim());if(parts.length!==4)return null;return {city:parts[0],lat:Number(parts[1]||'NaN'),lon:Number(parts[2]||'NaN'),radiusKm:Number(parts[3]||'NaN')};}),
        approved: data.get('decision') === 'approve'
      });
      setAlert('success', 'Authorized driver review saved. The driver must opt into availability separately.');
    } catch (error) {
      setAlert('error', error.message);
    }
  });
  document.querySelectorAll("[data-mode]").forEach(button => {
    button.addEventListener("click", () => {
      state.roleView = button.getAttribute("data-mode");
      assistantUI.portal = state.roleView.startsWith("driver") ? "driver" : "user";
      rememberPreferredRole(assistantUI.portal);
      window.location.hash = assistantUI.portal === "driver" ? "driver-portal" : "home";
      clearAlert();
      render();
    });
  });
  const authForm = document.querySelector("#auth-form");
  if (authForm) {
    authForm.addEventListener("submit", handleAuthSubmit);
    authForm.querySelectorAll("[data-auth-key]").forEach(input => {
      input.addEventListener("input", () => {
        updateAuthField(state.roleView, input.getAttribute("data-auth-key"), input.value);
      });
    });
    authForm.querySelectorAll("[data-toggle-secret]").forEach(button => {
      button.addEventListener("click", () => {
        toggleAuthVisibility(state.roleView, button.getAttribute("data-toggle-secret"));
      });
    });
  }
  const activationForm = document.querySelector("#activation-form");
  if (activationForm) {
    activationForm.addEventListener("submit", handleActivationSubmit);
    activationForm.querySelectorAll("[data-activation-auth-key]").forEach(input => {
      input.addEventListener("input", () => {
        updateActivationAuthField(state.roleView, input.getAttribute("data-activation-auth-key"), input.value);
      });
    });
    activationForm.querySelectorAll("[data-toggle-secret]").forEach(button => {
      button.addEventListener("click", () => {
        const mode = state.roleView.startsWith("driver") ? "driver-signup" : "user-signup";
        toggleAuthVisibility(mode, button.getAttribute("data-toggle-secret"));
      });
    });
  }
  document.querySelector("#forgot-password")?.addEventListener("click", handleForgotPassword);
  document.querySelector("#google-auth-button")?.addEventListener("click", handleGoogleAuth);
  document.querySelector("#google-signup-button")?.addEventListener("click", handleGoogleAuth);
  document.querySelector("#menu-button")?.addEventListener("click", () => {
    state.menuOpen = !state.menuOpen;
    render();
  });
  document.querySelectorAll("#site-nav a").forEach(link => {
    link.addEventListener("click", () => {
      state.menuOpen = false;
      render();
    });
  });
  document.querySelector("#logout-button")?.addEventListener("click", async () => {
    await logout();
  });
  const tripInput = document.querySelector("#trip-question-input");
  tripInput?.addEventListener("input", () => updateTripField(tripInput.getAttribute("data-trip-key"), tripInput.value));
  document.querySelector("#trip-prev")?.addEventListener("click", () => {
    state.tripStep = Math.max(0, state.tripStep - 1);
    render();
  });
  document.querySelector("#trip-next")?.addEventListener("click", () => {
    state.tripStep = Math.min(tripQuestions.length - 1, state.tripStep + 1);
    render();
  });
  const driverInput = document.querySelector("#driver-question-input");
  driverInput?.addEventListener("input", () => updateDriverField(driverInput.getAttribute("data-driver-key"), driverInput.value));
  document.querySelector("#driver-prev")?.addEventListener("click", () => {
    state.driverStep = Math.max(0, state.driverStep - 1);
    render();
  });
  document.querySelector("#driver-next")?.addEventListener("click", () => {
    state.driverStep = Math.min(driverQuestions.length - 1, state.driverStep + 1);
    render();
  });
  const driverImageInput = document.querySelector("#driver-image");
  driverImageInput?.addEventListener("change", async event => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    state.driverForm.vehicleImageFile = file;
    state.driverForm.vehicleImageName = file.name;
    state.driverForm.vehicleImageBase64 = await fileToBase64(file);
  });
  document.querySelector("#driver-onboarding-form")?.addEventListener("submit", handleDriverOnboardingSubmit);
  const aiForm = document.querySelector("#ai-form");
  aiForm?.addEventListener("submit", handleAiSubmit);
  document.querySelector("#command-input")?.addEventListener("input", event => {
    state.commandInput = event.target.value;
  });
  document.querySelector("#sync-marketplace")?.addEventListener("click", refreshDriverMarketplace);
  document.querySelector("#map-pickup-input")?.addEventListener("input", event => {
    updateTripField("pickup", event.target.value);
  });
  document.querySelector("#map-destination-input")?.addEventListener("input", event => {
    updateTripField("destination", event.target.value);
  });
  document.querySelector("#use-current-location")?.addEventListener("click", requestCurrentLocation);
  document.querySelector("#refresh-route-preview")?.addEventListener("click", () => syncRoutePreview());
  document.querySelectorAll(".select-driver").forEach(button => {
    button.addEventListener("click", () => {
      state.selectedDriverId = button.getAttribute("data-driver-id");
      state.routeMap.driverCoords = null;
      state.approvedQuoteId = "";
      state.bookingRequestId = "";
      render();
    });
  });
  document.querySelector("#create-trip-button")?.addEventListener("click", handleCreateTrip);
  document.querySelectorAll("[data-subscribe-tier]").forEach(button => {
    button.addEventListener("click", () => handleSubscriptionCheckout(button.dataset.subscribeTier));
  });
  document.querySelectorAll('[data-credit-pack]').forEach(button=>button.addEventListener('click',()=>handleCreditCheckout(button.dataset.creditPack)));
  document.querySelector("#refresh-trip")?.addEventListener("click", refreshCurrentTrip);
  document.querySelector("#pay-driver-button")?.addEventListener("click", handleTripPayment);
  document.querySelectorAll(".use-interview-route").forEach(button => {
    button.addEventListener("click", () => {
      const route = state.pendingInterviewRoutes.find(item => item.id === button.getAttribute("data-route-id"));
      if (!route) {
        return;
      }
      state.tripDraft = {
        ...state.tripDraft,
        destination: route.interview?.destination || state.tripDraft.destination,
        arrivalTime: route.interview?.scheduledTimestamp || route.interview?.scheduledAt || state.tripDraft.arrivalTime
      };
      state.tripStep = 0;
      setAlert("success", "Interview route loaded into Farad trip intake. Add pickup details, then refresh the driver marketplace.");
      render();
    });
  });
  document.querySelectorAll("[data-user-workspace-tab]").forEach(button => {
    button.addEventListener("click", () => {
      state.userWorkspaceTab = button.getAttribute("data-user-workspace-tab");
      render();
    });
  });
  document.querySelectorAll("[data-integration-connect]").forEach(button => {
    button.addEventListener("click", () => {
      connectIntegration(button.getAttribute("data-integration-connect"));
    });
  });
  document.querySelectorAll("[data-integration-disconnect]").forEach(button => {
    button.addEventListener("click", () => {
      disconnectIntegration(button.getAttribute("data-integration-disconnect"));
    });
  });
  document.querySelector("#generate-api-token")?.addEventListener("click", generateApiToken);
  document.querySelector("#revoke-api-token")?.addEventListener("click", revokeApiToken);
  document.querySelectorAll(".trip-status").forEach(button => {
    button.addEventListener("click", async () => {
      if (!await confirmAction('Confirm this booking status change?')) return;
      try {
        await updateTripLifecycle(button.getAttribute('data-trip-id'), {
          status: button.getAttribute('data-status')
        });
        await loadTripsForCurrentUser();
        setAlert('success', 'The server saved the authorized booking status.');
      } catch (error) {
        setAlert('error', error.message);
      }
    });
  });
  mountRouteMap();
}
async function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      resolve(result.split(",")[1] || "");
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
async function buildRouteIntelligence() {
  const result = await fetchAvailableDrivers({
    intent: intentFromDraft()
  });
  state.availableDrivers = result.quotes.map(q => ({
    ...q.driver,
    ...q,
    id: q.driver.id,
    quote: {
      totalUsd: q.amountCents / 100,
      amountCents: q.amountCents
    }
  }));
  const route = result.quotes[0]?.route;
  state.mapEmbedUrl = route ? computeMapUrl({
    lat: route.pickup.lat,
    lng: route.pickup.lon
  }, {
    lat: route.destination.lat,
    lng: route.destination.lon
  }) : '';
  return result;
}
async function refreshDriverMarketplace() {
  if (state.busy.drivers) return;
  state.busy.drivers = true;
  state.approvedQuoteId = '';
  state.selectedDriverId = '';
  state.bookingRequestId = '';
  render();
  try {
    const result = await buildRouteIntelligence();
    state.alert = {
      type: result.quotes.length ? 'success' : 'error',
      message: result.notice
    };
  } catch (error) {
    state.availableDrivers = [];
    state.alert = {
      type: 'error',
      message: error.message
    };
  } finally {
    state.busy.drivers = false;
    render();
  }
}
async function handleAiSubmit(event){return promptController.submitCustomer(event);}
async function handleDriverOnboardingSubmit(event){return promptController.queueProfile(event);}
async function handleCreateTrip() {
  const selected = state.availableDrivers.find(d => d.id === state.selectedDriverId);
  if (!selected || state.approvedQuoteId !== selected.quoteId) {
    setAlert('error', 'Review and approve the current estimate first.');
    return;
  }
  if (state.busy.drivers) return;
  state.busy.drivers = true;
  if (!state.bookingRequestId) state.bookingRequestId = requestKey();
  render();
  try {
    const t = await createMarketplaceTrip({
      quote: selected,
      approved: true,
      idempotencyKey: state.bookingRequestId
    });
    state.currentTripId = t.id;
    state.currentTrip = t;
    await loadTripsForCurrentUser();
    state.availableDrivers = [];
    state.approvedQuoteId = '';
    setAlert('success', 'Request saved. Waiting for the assigned driver; the booking is not yet confirmed.');
  } catch (error) {
    setAlert('error', error.message);
  } finally {
    state.busy.drivers = false;
    render();
  }
}
async function refreshCurrentTrip() {
  if (!state.currentTripId) {
    await loadTripsForCurrentUser();
    return;
  }
  const trip = await getTripRecord(state.currentTripId);
  state.currentTrip = trip;
  await loadTripsForCurrentUser();
}
async function handleCreditCheckout(packId){
  const pack=state.subscription.creditPacks?.packs?.[packId];
  if(!state.authUser||!state.subscription.creditPacks?.enabled||!pack){setAlert('info','Extra-use checkout is not available yet. Your existing plan is unchanged.');return;}
  if(!await confirmAction('Buy one Farad extra-use pack for USD '+pack.priceUsd+'? It adds '+pack.credits.aiCommands+' messages, '+pack.credits.driverSearches+' searches and '+pack.credits.dispatches+' trip requests after server verification. No subscription is started or changed.'))return;
  state.busy.payment=true;render();try{await openCreditCheckout(packId);}catch(error){setAlert('error',error.message);}finally{state.busy.payment=false;render();}
}
async function handleSubscriptionCheckout(productTier = PRODUCT_TIER) {
  if(!state.authUser){assistantUI.showAuth=true;assistantUI.showPlans=true;state.roleView='user-login';window.location.hash='home';setAlert('info','Sign in to choose your monthly plan.');return;}
  const plan=planConfiguration[productTier];if(!plan?.purchasable){setAlert('error','Choose a current monthly plan.');return;}
  if(!await confirmAction('Subscribe to '+plan.name+' for USD '+plan.priceUsd+' for '+plan.accessDays+' days? Flutterwave will handle checkout, and the server must verify payment.'))return;
  state.busy.payment = true;
  render();
  try {
    await openSubscriptionCheckout({
      planId: productTier
    });
  } catch (error) {
    setAlert("error", error.message);
  } finally {
    state.busy.payment = false;
    render();
  }
}
async function handleActivationRequestSubmit(event) {
  event.preventDefault();
  const {
    fullName,
    email,
    portal,
    txRef,
    note
  } = state.activationRequest;
  if (!fullName.trim() || !email.trim() || !txRef.trim()) {
    setAlert("error", "Enter your full name, email, and payment reference before sending your verification request.");
    return;
  }
  if (!db) {
    setAlert("error", "Verification requests are not available right now. Please contact support.");
    return;
  }
  try {
    await addDoc(collection(db, "activation_requests"), {
      fullName: fullName.trim(),
      email: email.trim(),
      emailLower: email.trim().toLowerCase(),
      portal,
      txRef: txRef.trim(),
      note: note.trim(),
      status: "pending",
      source: "farad-web",
      createdAt: serverTimestamp()
    });
    state.activationRequest = {
      fullName: "",
      email: email.trim(),
      portal,
      txRef: "",
      note: ""
    };
    setAlert("success", "Your verification request has been sent. Access will be updated after payment review.");
  } catch (error) {
    captureAppError(error, {
      area: "activation",
      action: "request-submit"
    });
    setAlert("error", "Verification request could not be sent right now. Please contact support with your payment reference.");
  } finally {
    render();
  }
}
async function handleActivationStatusLookup(event) {
  event.preventDefault();
  const email = state.activationLookup.email.trim();
  const txRef = state.activationLookup.txRef.trim();
  if (!email) {
    setAlert("error", "Enter your email first to check your access status.");
    return;
  }
  try {
    const approval = await loadAccessApprovalByEmail(email);
    if (approval?.status === "active") {
      state.activationLookupResult = {
        status: "approved",
        message: "Your access is active. You can now continue with login using this email.",
        reference: txRef || approval.lastTxRef || ""
      };
      render();
      return;
    }
    const requestSnapshot = await getDocs(query(collection(db, "activation_requests"), where("emailLower", "==", email.toLowerCase()), limit(10)));
    const requests = requestSnapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));
    const matched = txRef ? requests.find(item => String(item.txRef || "").trim().toLowerCase() === txRef.toLowerCase()) : requests[0];
    if (!matched) {
      state.activationLookupResult = {
        status: "not_found",
        message: "No access request was found for this email yet. Activate your subscription and send your payment reference first.",
        reference: txRef
      };
      render();
      return;
    }
    const statusMap = {
      pending: "Your verification request is pending review. Please check back shortly.",
      approved: "Your payment has been approved. You can continue with login using this email.",
      rejected: "Your request was not approved yet. Please contact support with your payment reference."
    };
    state.activationLookupResult = {
      status: matched.status || "pending",
      message: statusMap[matched.status || "pending"] || "Your request is being reviewed.",
      reference: matched.txRef || txRef
    };
  } catch (error) {
    captureAppError(error, {
      area: "activation",
      action: "status-lookup"
    });
    state.activationLookupResult = {
      status: "unavailable",
      message: "Status lookup is not available right now. Please contact support with your payment reference.",
      reference: txRef
    };
  } finally {
    render();
  }
}
async function loadActivationRequests() {
  if (!db || !isAdminAccount()) {
    state.activationRequests = [];
    return;
  }
  const snapshot = await getDocs(query(collection(db, "activation_requests"), where("status", "==", "pending"), limit(20)));
  state.activationRequests = snapshot.docs.map(item => ({
    id: item.id,
    ...item.data()
  }));
}
async function handleActivationDecision(requestId, decision) {
  const request = state.activationRequests.find(item => item.id === requestId);
  if (!request || !db || !state.authUser?.email) {
    return;
  }
  state.busy.activationReview = true;
  render();
  try {
    if (decision === "approve") {
      await setDoc(doc(db, "access_approvals", String(request.emailLower || request.email || "").trim().toLowerCase()), {
        email: request.email,
        emailLower: String(request.emailLower || request.email || "").trim().toLowerCase(),
        portal: request.portal || "user",
        status: "active",
        premium_access: {
          farad: true,
          praehire: true
        },
        subscription_status: "active",
        approvedAt: serverTimestamp(),
        approvedBy: state.authUser.email
      }, {
        merge: true
      });
    }
    await updateDoc(doc(db, "activation_requests", requestId), {
      status: decision === "approve" ? "approved" : "rejected",
      reviewedAt: serverTimestamp(),
      reviewedBy: state.authUser.email
    });
    state.activationRequests = state.activationRequests.filter(item => item.id !== requestId);
    setAlert("success", decision === "approve" ? "Access approved successfully." : "Verification request rejected.");
  } catch (error) {
    captureAppError(error, {
      area: "activation",
      action: "admin-decision"
    });
    setAlert("error", "Activation review could not be completed right now.");
  } finally {
    state.busy.activationReview = false;
    render();
  }
}
async function handleTripPayment() {
  const t = state.currentTrip;
  if (!t || state.busy.payment) return;
  if (!await confirmAction('Approve payment of ' + formatCurrency(t.quote?.totalUsd || 0) + ' for this completed, driver-confirmed booking?')) return;
  state.busy.payment = true;
  render();
  try {
    await openTripSettlementCheckout({
      bookingId: t.id
    });
    await refreshCurrentTrip();
  } catch (error) {
    setAlert('error', error.message);
  } finally {
    state.busy.payment = false;
    render();
  }
}
function render() {
  renderApp();
}
window.addEventListener('farad-usage',event=>{state.subscription={...state.subscription,...event.detail};});
window.addEventListener("hashchange", () => {
  if (landingPage() === "driver-portal") {
    assistantUI.portal = "driver";
    rememberPreferredRole('driver');
    if (!state.authUser) state.roleView = "driver-login";
    else { assistantUI.showAuth=true; state.roleView='driver-login'; hydrateSession(state.authUser); return; }
  }
  render();
});
if (!firebaseReady) {
  state.loading = false;
  state.alert = {
    type: "error",
    message: "Farad is having trouble connecting. Please try again in a moment."
  };
}
capturePraeHireTransitFromUrl();
window.addEventListener("farad-payment-closed", event => {
  if (event.detail?.type !== "subscription") return;
  state.alert = {
    type: "error",
    message: "Upgrade checkout was closed or cancelled. Your free access remains active."
  };
  clearPendingPayment();
  render();
});
window.addEventListener("farad-payment-verifying", () => {
  state.alert = {
    type: "success",
    message: "Verifying payment securely. Please keep this page open."
  };
  render();
});
window.addEventListener("farad-payment-verification-failed", event => {
  state.alert = {
    type: "error",
    message: event.detail?.message || "Payment verification failed. Your free access remains active."
  };
  clearPendingPayment();
  render();
});
async function bootstrapApp() {
  try {
    resolveIntegrationCallback();
    await ensureAuthPersistence();
    const googleResult = await resolveGoogleRedirectFlow();
    if (googleResult) {
      setAlert("success", `Google ${googleResult.intent === "signup" ? "sign-up" : "login"} completed successfully.`);
      await hydrateSession(googleResult.user);
    } else {
      const currentUser = await waitForCurrentAuthUser(5000);
      if (currentUser?.uid) {
        await hydrateSession(currentUser);
      }
    }
  } catch (error) {
    captureAppError(error, {
      area: "bootstrap",
      action: "initial-auth-routing"
    });
    state.loading = false;
    setAlert("error", friendlyAuthError(error));
  } finally {
    render();
    subscribeToAuth(hydrateSession);
  }
}
state.loading=false;render();
bootstrapApp();
function intentFromDraft() {
  const d = state.tripDraft;
  return {
    ...state.intent,
    country: d.country,
    timeZone: state.intent?.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    pickup: d.pickup,
    destination: d.destination,
    departureDate: d.departureDate,
    departureWindow: d.departureWindow,
    vehicleType: d.vehiclePreference,
    cargo: d.cargoNotes,
    cargoKg: d.cargoKg === '' ? null : Number(d.cargoKg),
    extraStop: d.extraStop,
    arrivalDeadline: d.arrivalTime
  };
}
async function shareTripLocation(tripId) {
 const trip=state.trips.find(t=>t.id===tripId);
 if(!trip||trip.driverUid!==(state.account?.uid||state.authUser?.uid)||!['confirmed','en_route','arrived','in_transit'].includes(trip.status)){setAlert('info','Location sharing is available only to the assigned driver on a confirmed active trip.');return;}
 if(!await confirmAction('Share your live location with this trip’s participants while this screen stays open? You can stop at any time.'))return;
 locationTools.start(tripId);
}
window.addEventListener('pagehide',()=>{locationTools.stop();stopTripSubscription();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){locationTools.stop();stopTripSubscription();}else if(state.authUser)subscribeToTrips();});
window.addEventListener('hashchange',()=>{if(locationTools.state.tripId)locationTools.stop();});
async function handleTransportPrompt(event) {
  event.preventDefault();
  if (state.busy.tripAi || !state.commandInput.trim()) return;
  const prompt = state.commandInput.trim();
  state.intent={...state.intent,publicLandmarksConfirmed:false};
  state.conversation.push({
    role: 'user',
    content: prompt,
    time: new Date()
  });
  state.commandInput = '';
  state.busy.tripAi = true;
  state.approvedQuoteId = '';
  state.selectedDriverId = '';
  state.availableDrivers = [];
  state.bookingRequestId = '';
  render();
  try {
    const result = await runFleetConversation({
      prompt,
      intent: intentFromDraft(),
      answerTo: state.intentMissing[0]?.field || ''
    });
    state.intent = result.intent;
    state.intentMissing = result.missing;
    const i = result.intent;
    Object.assign(state.tripDraft, {
      country: i.country,
      pickup: i.pickup,
      destination: i.destination,
      departureDate: i.departureDate,
      departureWindow: i.departureWindow,
      vehiclePreference: i.vehicleType,
      cargoNotes: i.cargo,
      cargoKg: i.cargoKg ?? '',
      arrivalTime: i.arrivalDeadline || ''
    });
    state.conversation.push({
      role: 'ai',
      content: result.text,
      source: result.source,
      time: new Date()
    });
  } catch (error) {
    state.conversation.push({
      role: 'ai',
      content: error.message + ' No booking or payment has been made.',
      source: 'error',
      time: new Date()
    });
  } finally {
    state.busy.tripAi = false;
    state.conversation = state.conversation.slice(-30);
    render();
  }
}
async function persistDriverProfile(event) {
  event.preventDefault();
  if (!state.authUser) {
    return;
  }
  state.busy.driverSave = true;
  render();
  try {
    const verification = await saveDriverOnboarding(state.authUser.uid, state.driverForm);
    state.account = await loadAccountRecord(state.authUser.uid);
    setAlert(verification.state === "pending_review" ? "success" : "error", verification.state === "pending_review" ? "Profile submitted for authorized human review. You are not yet approved to receive bookings." : "Driver verification is not complete. Contact support for review.");
    await loadTripsForCurrentUser();
    return verification;
  } catch (error) {
    setAlert("error", error.message || "Driver verification failed.");
    throw error;
  } finally {
    state.busy.driverSave = false;
    render();
  }
}
