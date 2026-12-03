import plans from '../../functions/logistics/plans.json';
import { faradRequest, requestKey } from './farad-api.js';
export const MONTHLY_PLAN_USD = plans.farad_enterprise.priceUsd;
const pending = new Map();
export function hasActivePremium(subscription) {
  return subscription?.status === 'active' && Number(subscription.expiresAt) > Date.now() && ['farad_enterprise', 'ecosystem_pass'].includes(subscription.planId);
}
async function checkout(details) {
  const key = details.kind + ':' + (details.bookingId || details.planId || details.packId);
  if (!pending.has(key)) pending.set(key, requestKey());
  const result = await faradRequest('/payments/intents', {
    ...details,
    approved: true,
    idempotencyKey: pending.get(key)
  });
  if (result.status === 'paid') return result;
  if (!result.paymentLink) throw new Error('No verified checkout link was supplied.');
  window.location.assign(result.paymentLink);
  return result;
}
export function openSubscriptionCheckout({
  planId = 'farad_enterprise'
} = {}) {
  return checkout({
    kind: 'subscription',
    planId
  });
}
export function openCreditCheckout(packId){return checkout({kind:'credits',packId});}
export function openTripSettlementCheckout({
  bookingId
}) {
  return checkout({
    kind: 'trip',
    bookingId
  });
}
export async function verifyPaymentReturn() {
  const url = new URL(window.location.href);
  const reference = url.searchParams.get('payment_reference') || url.searchParams.get('tx_ref');
  const transactionId = url.searchParams.get('transaction_id');
  if (!reference) return null;
  // Every value is an untrusted lookup hint; the server checks identity and Flutterwave.
  try {
    return await faradRequest('/payments/verify', {
      reference,
      ...(transactionId ? {transactionId} : {})
    });
  } catch (error) {
    // During a rolling backend update, the previous verified adapter requires
    // a transaction ID. Never infer payment success or prompt another charge.
    if (!transactionId && error.code === 'INVALID_TRANSACTION') return {
      status: 'pending', reference,
      message: 'Your checkout is awaiting server verification. You do not need to pay again.'
    };
    throw error;
  } finally {
    for (const key of ['payment_reference', 'tx_ref', 'transaction_id', 'status', 'verified', 'payment']) url.searchParams.delete(key);
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
  }
}

export const PLAN_NAME="Farad AI Enterprise";
export const PRODUCT_TIER="farad_enterprise";
export const ECOSYSTEM_TIER="ecosystem_pass";
export const ECOSYSTEM_PLAN_USD=plans.ecosystem_pass.priceUsd;
export function buildSubscriptionRecord(){return {status:"pending",notice:"Only the verified backend can activate access."};}

export const FARAD_USAGE_LIMITS={free:plans.free.limits,pro:plans.farad_enterprise.limits};

export const planConfiguration=plans;
