// Thin Node runtime adapter; business, auth, billing and policy guards stay shared.
import worker from '../../workers/index.mjs';
const names = ['FARAD_FIREBASE_PROJECT_ID','PRAEHIRE_FIREBASE_PROJECT_ID',
  'FARAD_FIREBASE_SERVICE_ACCOUNT_JSON','PRAEHIRE_FIREBASE_SERVICE_ACCOUNT_JSON',
  'FLUTTERWAVE_SECRET_KEY','FLUTTERWAVE_WEBHOOK_SECRET','FARAD_ALLOWED_ORIGINS',
  'FARAD_DEPLOYMENT_ENV','FARAD_STAGING_NAMESPACE','FARAD_STAGING_OWNER_UIDS','FARAD_PAYMENT_POLICY_CONFIRMED','FARAD_NOMINATIM_ENABLED','FARAD_GEOCODER_BASE_URL','FARAD_RELEASE_ID'];
let environment;
export default async function farad(request) {
  // An explicit allowlist keeps unrelated process credentials out of the app.
  environment ||= Object.freeze({...Object.fromEntries(names.map(name => [name,process.env[name] || ''])),FARAD_AI_ENABLED:'false',FARAD_INFRA_TIER:'free'});
  return worker.fetch(request,environment);
}
export const config = {path:'/api/farad/*'};
