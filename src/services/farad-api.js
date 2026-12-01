import { auth } from '../config/firebase.js';
const BASE = (import.meta.env.VITE_FARAD_API_BASE_URL || window.env?.VITE_FARAD_API_BASE_URL || '/api/farad').replace(/\/$/, '');
export async function faradRequest(route, body) {
  if (!auth?.currentUser) throw new Error('Sign in to continue.');
  const token = await auth.currentUser.getIdToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(BASE + route, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token
      },
      ...(body === undefined ? {} : {
        body: JSON.stringify(body)
      }),
      signal: controller.signal
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error?.message || 'Farad could not complete the request.');
    if (result.usage) window.dispatchEvent(new CustomEvent('farad-usage',{detail:{usage:result.usage,...(result.planId?{planId:result.planId,status:result.status,limits:result.limits,period:result.period,expiresAt:result.expiresAt}:{})}}));
    return result;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Farad timed out. Check the booking status before retrying; no success is implied.');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
export function requestKey() {
  return crypto.randomUUID();
}
