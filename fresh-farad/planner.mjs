// Deliberately limited deterministic preview. No provider, storage or auth access.
export const labels=Object.freeze({kind:'service',pickup:'pickup',destination:'destination',date:'date',time:'time window'});
export const defaults=Object.freeze({kind:'',pickup:'',destination:'',date:'',time:'',vehicle:''});
export function blank(){return {...defaults};}
const clean=(v,max)=>String(v??'').trim().replace(/\s+/g,' ').slice(0,max);
const oneOf=(value,choices)=>choices.includes(value)?value:'';
function dayLabel(day){return [day.getFullYear(),String(day.getMonth()+1).padStart(2,'0'),String(day.getDate()).padStart(2,'0')].join('-');}
function validDay(value,now){if(!/^\d{4}-\d\d-\d\d$/.test(value))return '';const [y,m,d]=value.split('-').map(Number);const date=new Date(y,m-1,d,12);if(dayLabel(date)!==value||value<dayLabel(now))return '';return value;}
export function normalize(input,now=new Date()){
  return {
    kind:oneOf(input?.kind,['ride','parcel','cargo']),
    pickup:clean(input?.pickup,120),destination:clean(input?.destination,120),
    date:validDay(clean(input?.date,32),now),
    time:oneOf(input?.time,['morning','afternoon','evening','night','flexible']),
    vehicle:oneOf(input?.vehicle,['car','suv','truck'])
  };
}
export function missingFields(input,now=new Date()){
  const plan=normalize(input,now);
  const missing=Object.keys(labels).filter(key=>!plan[key]);
  if(plan.pickup&&plan.destination&&plan.pickup.toLowerCase()===plan.destination.toLowerCase())missing.push('different pickup and destination');
  return missing.map(key=>labels[key]??key);
}
export function outlineFromPrompt(value,previous={},now=new Date()){
  const prompt=clean(value,700);
  const plan=normalize(previous,now);
  if(!prompt)return {plan,missing:missingFields(plan,now),reply:'Describe what you need or edit the outline.'};
  const kinds=[[/\b(?:passenger|ride|taxi|pick me up|take me)\b/i,'ride'],[/\b(?:parcel|package|delivery|deliver)\b/i,'parcel'],[/\b(?:cargo|goods|freight|truckload)\b/i,'cargo']].filter(([rx])=>rx.test(prompt));
  if(kinds.length===1)plan.kind=kinds[0][1];
  // Do not guess the service when conflicting signals are present.
  if(kinds.length>1)plan.kind='';
  const route=prompt.match(/\bfrom\s+(.+?)\s+to\s+(.+?)(?=\s+(?:today\b|tomorrow\b|next\b|on\s+\d|20\d{2}-\d\d-\d\d|in\s+the\b|morning\b|afternoon\b|evening\b|night\b|with\s+(?:a\s+)?(?:car|suv|truck)\b|using\s+(?:a\s+)?(?:car|suv|truck)\b|at\s+\d)|[.;!?]|$)/i);
  if(route){plan.pickup=clean(route[1],120);plan.destination=clean(route[2],120).replace(/,$/,'');}
  const dates=[...prompt.matchAll(/\b20\d{2}-\d\d-\d\d\b/g)].map(match=>match[0]);const relative=[...prompt.matchAll(/\b(today|tomorrow)\b/gi)].map(match=>match[0].toLowerCase());
  const unique=[...new Set(dates.concat(relative))];
  if(unique.length===1){
    const value=unique[0];if(value==='today'||value==='tomorrow'){const d=new Date(now);if(value==='tomorrow')d.setDate(d.getDate()+1);plan.date=dayLabel(d);}else plan.date=validDay(value,now);
  }else if(unique.length>1){plan.date='';}
  const windows=[...new Set([...prompt.matchAll(/\b(morning|afternoon|evening|night|flexible)\b/gi)].map(m=>m[0].toLowerCase()))];
  if(windows.length===1)plan.time=windows[0];else if(windows.length>1)plan.time='';
  const vehicles=[...new Set([...prompt.matchAll(/\b(car|suv|truck)\b/gi)].map(m=>m[0].toLowerCase()))];
  if(vehicles.length===1)plan.vehicle=vehicles[0];else if(vehicles.length>1)plan.vehicle='';
  const missing=missingFields(plan,now);
  return {plan,missing,reply:missing.length?'I can prepare a journey outline. Please check the interpretation and complete the following: '+missing.join(', ')+'.':'The journey outline is ready to review. Check each detail. No driver, fare or booking has been requested.'};
}
export function confirmOutline(input,now=new Date()){
  const plan=normalize(input,now);const missing=missingFields(plan,now);
  return missing.length?{ok:false,plan,missing}:{ok:true,plan,missing:[],scope:'in-memory-review-only',bookingCreated:false,quoteRequested:false,saved:false};
}
