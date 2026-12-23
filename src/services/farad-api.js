import { auth } from '../config/firebase.js';
import {resolveApiBase,assertApiResponse} from './api-response.js';
const BASE = resolveApiBase({buildValue:import.meta.env.VITE_FARAD_API_BASE_URL,runtimeValue:window.env?.VITE_FARAD_API_BASE_URL,hostname:window.location.hostname});
export async function faradRequest(route, body) {
  if (!auth?.currentUser) throw new Error('Sign in to continue.');
  const session = auth.currentUser;
  const sessionUnchanged = () => {if(auth.currentUser?.uid!==session.uid)throw new Error('Your session changed. Please sign in again.');};
  const token = await session.getIdToken();
  sessionUnchanged();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(BASE + route, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token,
        ...(window.env?.FARAD_STAGE_MODE===true?{'X-Farad-Test-Persona':(()=>{try{return localStorage.getItem('farad_preferred_role')==='driver'?'driver':localStorage.getItem('farad_stage_plan')||'free';}catch{return 'free';}})()}:{})
      },
      ...(body === undefined ? {} : {
        body: JSON.stringify(body)
      }),
      signal: controller.signal
    });
    const result = await response.json().catch(() => ({}));
    sessionUnchanged();
    if (!response.ok) {
      const error = new Error(result.error?.message || 'Farad could not complete the request.');
      error.code = result.error?.code;
      throw error;
    }
    assertApiResponse(route,result,response.headers.get('Content-Type')||'',body===undefined?'GET':'POST');
    // Refresh the authoritative allowance after a chargeable action. A failed
    // balance refresh must never turn a confirmed booking into an apparent failure.
    let allowance=result;
    if(body!==undefined&&['/intent','/quotes','/bookings'].includes(route))try{
      const balanceResponse=await fetch(BASE+'/subscription',{headers:{Authorization:'Bearer '+token,...(window.env?.FARAD_STAGE_MODE===true?{'X-Farad-Test-Persona':(()=>{try{return localStorage.getItem('farad_preferred_role')==='driver'?'driver':localStorage.getItem('farad_stage_plan')||'free';}catch{return 'free';}})()}:{})},signal:controller.signal});
      if(balanceResponse.ok)allowance=assertApiResponse('/subscription',await balanceResponse.json(),balanceResponse.headers.get('Content-Type')||'');
    }catch{/* Keep the action result. The next account refresh reconciles the balance. */}
    sessionUnchanged();
    if (allowance.usage) window.dispatchEvent(new CustomEvent('farad-usage',{detail:{usage:allowance.usage,...(allowance.planId?{planId:allowance.planId,status:allowance.status,limits:allowance.limits,period:allowance.period,expiresAt:allowance.expiresAt,credits:allowance.credits,remaining:allowance.remaining,creditPacks:allowance.creditPacks}:{})}}));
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
