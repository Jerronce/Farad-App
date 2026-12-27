// Local deterministic planning ONLY; no network calls, geocoding, driver data or AI.
import {promptCountry} from '../src/prompt/countries.js';
import {tripReply} from '../src/prompt/replies.js';
const text=v=>String(v??'').trim().replace(/\s+/g,' ').slice(0,180);
const fields=['country','pickup','destination','departureDate','departureWindow','vehicleType'];
export function previewPlan(message,previous={},now=new Date()){
 const prompt=text(message);const intent={...previous};if(!prompt)return {intent,reply:'Type a journey you want to plan.',missing:fields.filter(k=>!intent[k])};
 if(/\b(track|tracking|driver availability|find drivers|book|payment|subscribe|pay)\b/i.test(prompt)&&!/\bfrom\b.+\bto\b/i.test(prompt))return {intent,reply:'This is a local staging preview. No real trips, drivers, quotes, checkout or tracking are connected.',missing:fields.filter(k=>!intent[k])};
 const route=prompt.match(/\bfrom\s+(.+?)\s+to\s+(.+?)(?=\s+(?:tomorrow|today|on\s+\d|next\s+|this\s+|at\s+\d|in the\s+|with\s+|carrying\s+)|[.!?;]|$)/i);
 if(route){intent.pickup=text(route[1]);intent.destination=text(route[2]);}
 const c=promptCountry(prompt);if(c)intent.country=c;
 const vehicle=prompt.match(/\b(truck|suv|car)\b/i);if(vehicle)intent.vehicleType=vehicle[1].toLowerCase();
 const date=prompt.match(/\b(20\d{2}-\d{2}-\d{2})\b/);if(date)intent.departureDate=date[1];
 else if(/\b(?:today|tomorrow)\b/i.test(prompt)){const day=new Date(now);if(/\btomorrow\b/i.test(prompt))day.setUTCDate(day.getUTCDate()+1);intent.departureDate=day.toISOString().slice(0,10);}
 const window=prompt.match(/\b(morning|afternoon|evening|night|\d{1,2}:\d{2}\s*(?:am|pm)?|\d{1,2}\s*(?:am|pm))\b/i);if(window)intent.departureWindow=window[0];
 const needs=fields.filter(k=>!previous[k]);if(!route&&!c&&!vehicle&&!date&&!window&&needs.length&&['pickup','destination'].includes(needs[0]))intent[needs[0]]=prompt;
 const missing=fields.filter(k=>!intent[k]);
 return {intent,missing,reply:missing.length?tripReply({intent,missing:missing.map(field=>({field}))},previous):'Your local journey outline is ready for you to review. No driver search, booking, payment or external request has happened.'};
}
