'use strict';

const {
  randomUUID,
  createHash
} = require('node:crypto');
const PLANS = require('./plans.json');
const {codes:COUNTRIES,country,promptCountry}=require('./countries.cjs');
const {normalizeAreas,coversRoute}=require('./coverage.cjs');
const {createUsage}=require('./usage.cjs');
const credits=require('./credits.cjs');
class Fault extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
const fail = (status, code, message) => {
  throw new Fault(status, code, message);
};
const clean = (value, max = 200) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
function actorOf(actor) {
  if (!actor || !/^[\w-]{1,128}$/.test(actor.uid || '')) fail(401, 'AUTH_REQUIRED', 'Sign in to continue.');
  return actor;
}
function id(value) {
  if (!/^[\w-]{1,160}$/.test(value || '')) fail(400, 'INVALID_ID', 'Invalid reference.');
  return value;
}
function money(value) {
  const raw = String(value);
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) fail(400, 'INVALID_AMOUNT', 'Invalid monetary amount.');
  const cents = Math.round(Number(raw) * 100);
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > 100000000) fail(400, 'INVALID_AMOUNT', 'Amount is outside supported limits.');
  return cents;
}
function localDate(now, zone = 'Africa/Lagos') {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(now));
}
function addDay(date, days) {
  return new Date(Date.parse(date + 'T12:00:00Z') + days * 86400000).toISOString().slice(0, 10);
}
const QUESTIONS = {
  country: 'Which country is the journey in?',
  pickup: 'What is the exact pickup address or landmark?',
  destination: 'What is the exact delivery address or landmark?',
  departureDate: 'What date should the trip start?',
  departureWindow: 'What pickup time or window do you need?',
  vehicleType: 'Do you need a car, SUV, or truck?',
  cargo: 'What goods or passengers will be transported?',
  cargoKg: 'What is the approximate cargo weight in kilograms?'
};
function normalizeIntent(v = {}) {
  if (!v || typeof v !== "object" || Array.isArray(v)) fail(400, "INVALID_INTENT", "Expected proposed trip details.");
  return {
    country: country(v.country),
    timeZone: clean(v.timeZone, 80) || (country(v.country)==='NG'?'Africa/Lagos':'UTC'),
    publicLandmarksConfirmed: v.publicLandmarksConfirmed===true,
    pickup: clean(v.pickup),
    destination: clean(v.destination),
    departureDate: clean(v.departureDate, 10),
    departureWindow: clean(v.departureWindow, 80),
    vehicleType: clean(v.vehicleType, 10).toLowerCase(),
    cargo: clean(v.cargo, 400),
    cargoKg: v.cargoKg == null || v.cargoKg === '' ? null : Number(v.cargoKg),
    extraStop: clean(v.extraStop),
    arrivalDeadline: clean(v.arrivalDeadline, 80)
  };
}
function missing(intent) {
  const keys = ['country', 'pickup', 'destination', 'departureDate', 'departureWindow', 'vehicleType', 'cargo'];
  if (intent.vehicleType === 'truck') keys.push('cargoKg');
  return keys.filter(k => intent[k] == null || intent[k] === '').map(k => ({
    field: k,
    question: QUESTIONS[k]
  }));
}
function extractIntent(message, previous = {}, now = Date.now(), answerTo = '') {
  if (typeof message !== 'string' || !message.trim() || message.length > 2000) fail(400, 'INVALID_PROMPT', 'Describe your request in 1–2,000 characters.');
  const p = message.trim(),
    s = p.toLowerCase(),
    d = normalizeIntent(previous);
  const zone=p.match(/\btime\s*zone\s*[:=]?\s*([A-Za-z_]+(?:\/[A-Za-z_+-]+){1,2}|UTC)\b/i);
  if(zone)d.timeZone=zone[1];
  const route = p.match(/\bfrom\s+(.+?)\s+to\s+(.+?)(?=\s+(?:tomorrow|today|on\s+\d|next\s+|this\s+|at\s+\d|in the\s+|with\s+|carrying\s+)|[.!?;]|$)/i);
  if (route) {
    d.pickup = clean(route[1]);
    d.destination = clean(route[2]);
  }
  const proposedCountry=promptCountry(p);
  if(proposedCountry)d.country=proposedCountry;
  else if(/\blagos\b.*\babuja\b|\babuja\b.*\blagos\b/i.test(p))d.country='NG';
  const vehicle = s.match(/\b(truck|suv|car)\b/);
  if (vehicle) d.vehicleType = vehicle[1];
  const weight = s.match(/(\d+(?:\.\d+)?)\s*(kg|kilograms?|tonnes?|tons?)\b/);
  if (weight) d.cargoKg = Number(weight[1]) * (/^t/.test(weight[2]) ? 1000 : 1);
  const cargo = p.match(/(?:carrying|transport(?:ing)?|deliver(?:ing)?|move)\s+(.+?)(?=\s+from\s|\s+to\s|\s+tomorrow|\s+today|[.!?]|$)/i);
  if (cargo) d.cargo = clean(cargo[1], 400);else if (/\bgoods\b/i.test(p) && !d.cargo) d.cargo = 'Goods; confirm description with driver';
  const arrival = s.match(/arriv(?:e|al)(?:\s+(?:by|at|before))?\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm))/);
  if (arrival) d.arrivalDeadline = arrival[1];
  const date = s.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (date) d.departureDate = date[1];
  let day;try{day=localDate(now,d.timeZone);}catch{fail(400,'INVALID_TIME_ZONE','Choose a valid time zone for the pickup time.');}
  if (/\btomorrow\b/.test(s)) d.departureDate = addDay(day, 1);else if (/\btoday\b/.test(s)) d.departureDate = day;
  const window = s.match(/\b(morning|afternoon|evening|night|\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/);
  if (window) d.departureWindow = window[1];
  // A follow-up answers one explicitly named missing field; it never authorizes an action.
  if (Object.hasOwn(QUESTIONS, answerTo) && !route) {
    if (answerTo === 'cargoKg' && !weight) {
      const n = Number(s);
      if (Number.isFinite(n)) d.cargoKg = n;
    } else if (!['departureDate', 'departureWindow', 'vehicleType', 'cargoKg'].includes(answerTo) && (answerTo === 'cargo' || !(weight || vehicle || date || window))) d[answerTo] = clean(p, answerTo === 'cargo' ? 400 : 200);else if (answerTo === 'departureDate' && date) d.departureDate = date[1];
  }
  if (/\b(via|stop at|multiple stops)\b/.test(s)) d.extraStop = 'Additional stops requested';
  return {
    intent: normalizeIntent(d),
    missing: missing(d),
    engine: 'local-parser',
    notice: 'Proposed details only. No booking or payment has been made.'
  };
}
function validateIntent(raw, now, countries = COUNTRIES) {
  const d = normalizeIntent(raw);
  if (missing(d).length) fail(400, 'MISSING_DETAILS', 'Complete the essential trip details first.');
  if (!COUNTRIES.includes(d.country)||!countries.includes(d.country)) fail(422, 'UNSUPPORTED_COUNTRY', 'Choose a recognized country. Trip availability depends on approved local drivers and local requirements.');
  let today;try{today=localDate(now,d.timeZone);}catch{fail(400,'INVALID_TIME_ZONE','Choose a valid time zone for the pickup time.');}
  if (!['car', 'suv', 'truck'].includes(d.vehicleType)) fail(400, 'INVALID_VEHICLE', 'Choose car, SUV, or truck.');
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(d.departureDate) || !Number.isFinite(Date.parse(d.departureDate + 'T12:00:00Z')) || new Date(d.departureDate + 'T12:00:00Z').toISOString().slice(0, 10) !== d.departureDate || d.departureDate < today || d.departureDate > addDay(today, 180)) fail(400, 'INVALID_DATE', 'Choose a valid date within the next 180 days.');
  if (!/^(morning|afternoon|evening|night|(?:0?[1-9]|1[0-2])(?::[0-5]\d)?\s*(?:am|pm)|(?:[01]\d|2[0-3]):[0-5]\d)$/i.test(d.departureWindow)) fail(400, 'INVALID_TIME', 'Choose morning, afternoon, evening, night or a valid pickup time.');
  if (d.cargoKg !== null && (!Number.isFinite(d.cargoKg) || d.cargoKg <= 0 || d.cargoKg > 100000)) fail(400, 'INVALID_CARGO', 'Provide a valid cargo weight.');
  if (d.extraStop) fail(422, 'MULTISTOP_UNAVAILABLE', 'Multi-stop dispatch is not supported yet. Request a single pickup and destination.');
  return d;
}
function kmBetween(a, b) {
  const r = x => x * Math.PI / 180;
  const dlat = r(b.lat - a.lat),
    dlon = r(b.lon - a.lon);
  const n = Math.sin(dlat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dlon / 2) ** 2;
  return Math.max(1, Math.round(6371 * 2 * Math.atan2(Math.sqrt(n), Math.sqrt(1 - n)) * 10) / 10);
}
function activeDriver(d, intent, now, route, verificationMethod = 'human-review-v1') {
  return d && coversRoute(d,route,intent.country) && d.status === 'verified' && d.verification?.approved === true && d.verification?.method === verificationMethod && d.available === true && d.pricing?.currency === 'USD' && Number.isFinite(d.pricing?.baseFeeUsd) && d.pricing.baseFeeUsd > 0 && Number.isFinite(d.pricing?.perKmUsd) && d.pricing.perKmUsd > 0 && !d.activeTripId && (!d.hold || d.hold.until <= now) && country(d.contact?.country) === intent.country && clean(d.vehicle?.type).toLowerCase() === intent.vehicleType && (intent.vehicleType !== 'truck' || Number(d.verifiedCapacityKg) >= intent.cargoKg);
}
function accessible(actor, t) {
  return actor.admin === true || t.riderUid === actor.uid || t.driverUid === actor.uid;
}
function createService({
  store,
  geocoder,
  payments,
  clock = Date.now,
  newId = randomUUID,
  countries = COUNTRIES,
  ecosystemProvisioner = null,
  creditPurchasesEnabled = false,
  simulationOnly = false
}) {
  const verificationMethod = simulationOnly ? 'volunteer-simulation-v1' : 'human-review-v1';
  const now = () => clock();
  const usage=createUsage({store,clock:now,fail});
  const event = (tx, actor, action, reference) => tx.set('farad_audit', newId(), {
    actorHash: digest(actor.uid),
    action,
    reference,
    at: now(),
    deleteAfter: new Date(now() + 30 * 86400000)
  });
  async function rate(actor) {
    actorOf(actor);
    await store.run(async tx => {
      const key = digest([actor.uid, Math.floor(now() / 60000)]);
      const row = await tx.get('farad_rate_limits', key);
      if ((row?.count || 0) >= 30) fail(429, 'RATE_LIMITED', 'Too many requests. Try again in a minute.');
      tx.set('farad_rate_limits', key, {
        count: (row?.count || 0) + 1,
        deleteAfter: new Date(now() + 120000)
      });
    });
  }
  async function quotes(actor, input) {
    actorOf(actor);
    const intent = validateIntent(input, now(), countries);
    if(geocoder.requiresPublicLandmarks&&intent.publicLandmarksConfirmed!==true)fail(400,'PUBLIC_LANDMARK_REQUIRED','Confirm that both places are public landmarks before looking them up. Private home addresses and exact GPS lookup are not available with this map provider.');
    await usage.inspect(actor, "driverSearches");
    const pickup = await geocoder.resolve(intent.pickup, intent.country);
    const destination = await geocoder.resolve(intent.destination, intent.country);
    for (const p of [pickup, destination]) {
      if (!p || !Number.isFinite(p.lat) || !Number.isFinite(p.lon) || Math.abs(p.lat) > 90 || Math.abs(p.lon) > 180 || p.country !== intent.country) fail(422, 'LOCATION_UNRESOLVED', 'A location could not be resolved in the service country.');
      if (!p.precise) fail(422, 'EXACT_ADDRESS_REQUIRED', 'Provide a street address or specific pickup and delivery landmark. City names alone are insufficient.');
    }
    const searchUsage=await usage.consume(actor, "driverSearches");
    const km = kmBetween(pickup, destination);
    const drivers = await store.query('drivers', 'status', 'verified', 50);
    const available = drivers.filter(d => activeDriver(d, intent, now(), {pickup,destination}, verificationMethod)).slice(0, 10);
    const result = [];
    for (const d of available) {
      const base = money(d.pricing?.baseFeeUsd),
        perKm = money(d.pricing?.perKmUsd);
      const amountCents = base + Math.round(perKm * km);
      if (amountCents > 100000000) continue;
      const quoteId = newId();
      const quote = {
        ...(simulationOnly ? {simulationOnly:true} : {}),
        id: quoteId,
        ownerUid: actor.uid,
        driverId: d.id,
        intent,
        route: {
          pickup,
          destination,
          estimatedKm: km,
          distanceMethod: 'straight-line estimate; not a road route or traffic ETA'
        },
        amountCents,
        currency: 'USD',
        pricingVersion: d.pricingVersion || '',
        expiresAt: now() + 15 * 60000,
        createdAt: now(),
        deleteAfter: new Date(now() + 86400000)
      };
      quote.approvalToken = digest([quoteId, actor.uid, d.id, amountCents, intent, quote.expiresAt]);
      await store.run(tx => tx.set('farad_quotes', quoteId, quote));
      result.push({
        quoteId,
        ...(simulationOnly ? {simulationOnly:true} : {}),
        approvalToken: quote.approvalToken,
        driver: {
          id: d.id,
          fullName: clean(d.fullName, 100),
          vehicle: {
            type: d.vehicle.type,
            brandModel: clean(d.vehicle.brandModel)
          },
          country: intent.country
        },
        amountCents,
        currency: 'USD',
        estimated: true,
        expiresAt: quote.expiresAt,
        intent,
        route: quote.route
      });
    }
    return {
      quotes: result,
      usage:searchUsage,
      notice: simulationOnly ? (result.length ? 'Practice estimates from available volunteers. No money is due and no real trip will take place.' : 'No volunteer driver is available for practice yet. Ask your test partner to go available.') : result.length ? 'Estimates from verified, opted-in drivers. No booking exists until you approve and an assigned driver accepts.' : 'No verified available driver matches this request. No booking was made.'
    };
  }
  async function book(actor, b) {
    actorOf(actor);
    await usage.prepare(actor);
    if (b.approved !== true) fail(400, 'APPROVAL_REQUIRED', 'Approve the displayed quote before requesting a driver.');
    id(b.quoteId);
    id(b.idempotencyKey);
    const requestId = digest([actor.uid, b.idempotencyKey]);
    return store.run(async tx => {
      const replay = await tx.get('farad_booking_requests', requestId);
      const hash = digest([b.quoteId, b.approvalToken]);
      if (replay) {
        if (replay.payloadHash !== hash) fail(409, 'IDEMPOTENCY_CONFLICT', 'This request key was used for different booking details.');
        const previous = await tx.get('trips', replay.bookingId);
        if (!previous || previous.riderUid !== actor.uid) fail(409, 'BOOKING_UNAVAILABLE', 'Booking is unavailable.');
        return previous;
      }
      const q = await tx.get('farad_quotes', b.quoteId);
      if (!q || q.ownerUid !== actor.uid) fail(404, 'QUOTE_NOT_FOUND', 'Quote not found.');
      if (q.usedBy) fail(409, 'QUOTE_USED', 'This quote already has a booking.');
      if (q.expiresAt <= now()) fail(409, 'QUOTE_EXPIRED', 'Refresh the driver estimates before approving.');
      if (q.approvalToken !== b.approvalToken) fail(409, 'QUOTE_CHANGED', 'Approve the current quote.');
      validateIntent(q.intent, now(), countries);
      const dispatchBudget=await usage.inspect(actor, "dispatches", tx);
      const driver = await tx.get('drivers', q.driverId);
      if (!activeDriver(driver, q.intent, now(), q.route, verificationMethod) || (driver.pricingVersion || '') !== q.pricingVersion) fail(409, 'DRIVER_UNAVAILABLE', 'Driver availability or pricing changed. Request a fresh estimate.');
      const riderProfile = await tx.get('users', actor.uid);
      if (!clean(riderProfile?.phone, 40)) fail(400, 'PROFILE_PHONE_REQUIRED', 'Add a contact phone to your own profile before requesting a driver.');
      const bookingId = newId(),
        until = now() + 30 * 60000;
      const t = {
        id: bookingId,
        schemaVersion: 1,
        ...(simulationOnly ? {simulationOnly:true} : {}),
        riderUid: actor.uid,
        riderName: clean(actor.name || 'Rider', 100),
        riderPhone: clean(riderProfile.phone, 40),
        driverUid: q.driverId,
        driverName: clean(driver.fullName, 100),
        pickup: q.route.pickup.label,
        destination: q.route.destination.label,
        country: q.intent.country,
        intent: q.intent,
        route: q.route,
        quote: {
          amountCents: q.amountCents,
          totalUsd: q.amountCents / 100,
          currency: 'USD',
          estimated: true
        },
        status: 'awaiting_driver_response',
        paymentStatus: 'unpaid',
        createdAt: now(),
        updatedAt: now(),
        acceptUntil: until,
        receipt: null,
        notifications: [{
          type: 'booking_requested',
          at: now(),
          message: 'Waiting for the assigned driver. This is not a confirmed booking.'
        }]
      };
      usage.commit(tx, dispatchBudget);
      tx.set('trips', bookingId, t);
      tx.set('farad_quotes', q.id, {
        ...q,
        usedBy: bookingId
      });
      tx.set('drivers', q.driverId, {
        ...driver,
        hold: {
          bookingId,
          until
        }
      });
      tx.set('farad_booking_requests', requestId, {
        ownerUid: actor.uid,
        bookingId,
        payloadHash: hash
      });
      event(tx, actor, 'booking_requested', bookingId);
      return t;
    });
  }
  async function transition(actor, bookingId, action) {
    actorOf(actor);
    id(bookingId);
    return store.run(async tx => {
      const t = await tx.get('trips', bookingId);
      if (!t || !accessible(actor, t)) fail(404, 'BOOKING_NOT_FOUND', 'Booking not found.');
      if (t.schemaVersion !== 1) fail(409, 'LEGACY_BOOKING_REVIEW_REQUIRED', 'This earlier booking needs support review. Its original record has been preserved.');
      const d = await tx.get('drivers', t.driverUid);
      const driver = actor.uid === t.driverUid,
        rider = actor.uid === t.riderUid;
      let target;
      if (t.status === 'awaiting_driver_response' && t.acceptUntil <= now()) {
        target = 'expired';
      } else if (action === 'accept') {
        if (!driver || d?.status !== 'verified' || d.verification?.approved !== true || d.verification?.method !== verificationMethod || !coversRoute(d,t.route,t.country)) fail(403, 'DRIVER_REQUIRED', 'Only the assigned verified driver can confirm.');
        if (t.status === 'confirmed') return t;
        if (t.status !== 'awaiting_driver_response' || d.hold?.bookingId !== bookingId || d.activeTripId) fail(409, 'INVALID_TRANSITION', 'This booking cannot be accepted.');
        target = 'confirmed';
      } else if (action === 'reject') {
        if (!driver) fail(403, 'DRIVER_REQUIRED', 'Only the assigned driver can reject.');
        if (t.status !== 'awaiting_driver_response') fail(409, 'INVALID_TRANSITION', 'The request can no longer be rejected.');
        target = 'rejected';
      } else if (action === 'cancel') {
        if (!rider && !driver && !actor.admin) fail(403, 'NOT_ALLOWED', 'Cancellation is not permitted.');
        if (!['awaiting_driver_response', 'confirmed', 'en_route', 'arrived'].includes(t.status)) fail(409, 'INVALID_TRANSITION', 'Contact support for an in-progress or completed journey.');
        target = 'cancelled';
      } else {
        const next = {
          en_route: 'confirmed',
          arrived: 'en_route',
          in_transit: 'arrived',
          completed: 'in_transit'
        };
        if (!driver || !next[action]) fail(403, 'DRIVER_REQUIRED', 'Only the assigned driver can update movement status.');
        if (t.status !== next[action]) fail(409, 'INVALID_TRANSITION', 'The requested status is out of order.');
        target = action;
      }
      const terminal = ['rejected', 'cancelled', 'expired', 'completed'].includes(target);
      const updated = {
        ...t,
        status: target,
        updatedAt: now(),
        notifications: [...(t.notifications || []).slice(-19), {
          type: target,
          at: now(),
          message: target === 'confirmed' ? 'The assigned driver accepted this booking.' : 'Booking status: ' + target
        }]
      };
      if (target === 'confirmed') updated.contact = {
        driverPhone: clean(d.contact?.phone, 40),
        driverCountryCode: clean(d.contact?.countryCode, 8),
        riderPhone: clean(t.riderPhone, 40)
      };
      if (target === 'confirmed') updated.receipt = {
        id: newId(),
        bookingId,
        confirmedBy: actor.uid,
        confirmedAt: now(),
        provider: simulationOnly ? 'Farad volunteer simulation; no real trip or payment' : 'Farad verified driver network',
        amountCents: t.quote.amountCents,
        currency: 'USD'
      };
      if (terminal) updated.tracking = null;
      if (['cancelled', 'rejected', 'expired'].includes(target) && t.paymentStatus === 'paid') updated.refundStatus = 'manual_review_required';
      tx.set('trips', bookingId, updated);
      if (d) {
        const nextDriver = {
          ...d
        };
        if(target==='completed'&&!simulationOnly&&t.simulationOnly!==true&&t.testOnly!==true&&d.status==='verified'&&d.verification?.method==='human-review-v1')nextDriver.tripStats={version:1,completed:Math.max(0,Number(d.tripStats?.version===1?d.tripStats.completed:0)||0)+1};
        if (target === 'confirmed') {
          nextDriver.activeTripId = bookingId;
          nextDriver.hold = null;
        }
        if (terminal) {
          if (nextDriver.hold?.bookingId === bookingId) nextDriver.hold = null;
          if (nextDriver.activeTripId === bookingId) nextDriver.activeTripId = null;
        }
        tx.set('drivers', t.driverUid, nextDriver);
      }
      event(tx, actor, target, bookingId);
      return updated;
    });
  }
  async function getBooking(actor, bookingId) {
    actorOf(actor);
    id(bookingId);
    let t = await store.get('trips', bookingId);
    if (!t || !accessible(actor, t)) fail(404, 'BOOKING_NOT_FOUND', 'Booking not found.');
    if (t.status === 'awaiting_driver_response' && t.acceptUntil <= now()) t = await transition(actor, bookingId, 'expire');
    return t;
  }
  async function list(actor) {
    actorOf(actor);
    const rows = [...(await store.query('trips', 'riderUid', actor.uid, 30)), ...(await store.query('trips', 'driverUid', actor.uid, 30))];
    return {
      bookings: [...new Map(rows.map(t => [t.id, t])).values()].sort((a, b) => b.createdAt - a.createdAt)
    };
  }
  async function tracking(actor, bookingId, p) {
    actorOf(actor);
    id(bookingId);
    if (!Number.isFinite(p.lat) || !Number.isFinite(p.lon) || Math.abs(p.lat) > 90 || Math.abs(p.lon) > 180 || !Number.isFinite(p.accuracy) || p.accuracy < 0 || p.accuracy > 10000) fail(400, 'INVALID_LOCATION', 'Invalid location sample.');
    return store.run(async tx => {
      const t = await tx.get('trips', bookingId);
      if (!t || t.driverUid !== actor.uid) fail(404, 'BOOKING_NOT_FOUND', 'Booking not found.');
      if (!['confirmed', 'en_route', 'arrived', 'in_transit'].includes(t.status)) fail(409, 'TRACKING_CLOSED', 'Tracking is not open for this booking.');
      const sample = {
        lat: p.lat,
        lon: p.lon,
        accuracy: p.accuracy,
        at: now(),
        source: 'assigned_driver_browser'
      };
      tx.set('trips', bookingId, {
        ...t,
        tracking: sample,
        updatedAt: now()
      });
      event(tx, actor, 'location_shared', bookingId);
      return {
        tracking: sample
      };
    });
  }
  async function driverProfile(actor, p) {
    actorOf(actor);
    const c = country(p.country),
      type = clean(p.vehicleType).toLowerCase();
    if (!countries.includes(c) || !['car', 'suv', 'truck'].includes(type) || !clean(p.fullName) || !clean(p.phone)) fail(400, 'INVALID_DRIVER', 'Complete the supported country, vehicle, name and phone details.');
    money(p.baseFeeUsd);
    money(p.perKmUsd);
    const year = Number(p.modelYear);
    if (!Number.isInteger(year) || year < 2020 || year > new Date(now()).getUTCFullYear() + 1) fail(400, 'INVALID_VEHICLE', 'Provide a valid vehicle model year.');
    if (p.vehicleImagePath && !clean(p.vehicleImagePath, 400).startsWith('driver_vehicles/' + actor.uid + '/')) fail(400, 'INVALID_IMAGE', 'Vehicle image must belong to this driver.');
    return store.run(async tx => {
      const current = await tx.get('drivers', actor.uid);
      if (!current) fail(403, 'DRIVER_ACCOUNT_REQUIRED', 'Register a driver account before submitting a vehicle profile. Customer access does not grant driver access.');
      if (current?.activeTripId || current?.hold?.until > now()) fail(409, 'DRIVER_BUSY', 'Finish or release the active request before changing vehicle details.');
      const next = {
        ...(current || {}),
        uid: actor.uid,
        role: 'driver',
        fullName: clean(p.fullName, 100),
        serviceCitiesRequested: clean(p.serviceCities, 300),
        phone: clean(p.phone, 40),
        contact: {
          phone: clean(p.phone, 40),
          countryCode: clean(p.countryCode, 8),
          country: c
        },
        vehicle: {
          type,
          brandModel: clean(p.brandModel, 100),
          modelYearClaimed: year,
          imagePath: clean(p.vehicleImagePath, 400)
        },
        pricing: {
          baseFeeUsd: Number(p.baseFeeUsd),
          perKmUsd: Number(p.perKmUsd),
          currency: 'USD'
        },
        pricingVersion: newId(),
        available: false,
        status: 'pending_review',
        verification: {
          approved: false,
          state: 'pending_review',
          message: 'Awaiting authorized human verification; image analysis cannot grant driver access.'
        },
        updatedAt: now()
      };
      tx.set('drivers', actor.uid, next);
      event(tx, actor, 'driver_profile_submitted', actor.uid);
      return next.verification;
    });
  }
  async function reviewDriver(actor, p) {
    actorOf(actor);
    if (simulationOnly) fail(403, 'BETA_SIMULATION_ONLY', 'Simulation driver access uses beta participation review only.');
    if (actor.admin !== true) fail(403, 'ADMIN_REQUIRED', 'Administrator permission is required.');
    id(p.driverId);
    if (typeof p.approved !== 'boolean' || !clean(p.evidenceReference, 160) || !Number.isFinite(p.capacityKg) || p.capacityKg <= 0 || p.capacityKg > 100000) fail(400, 'INVALID_REVIEW', 'A verification evidence reference and supported capacity are required.');
    return store.run(async tx => {
      const d = await tx.get('drivers', p.driverId);
      if (!d) fail(404, 'DRIVER_NOT_FOUND', 'Driver not found.');
      if (d.activeTripId || d.hold?.until > now()) fail(409, 'DRIVER_BUSY', 'Resolve active bookings before changing verification.');
      const serviceAreas=p.approved?normalizeAreas(p.serviceAreas,d.contact?.country):[];
      if(p.approved&&!serviceAreas)fail(400,'INVALID_SERVICE_AREA','Approve at least one valid local service city and its coverage radius.');
      const next = {
        ...d,
        status: p.approved ? 'verified' : 'rejected',
        verifiedCapacityKg: p.capacityKg,
        available: false,
        verification: {
          approved: p.approved,
          state: p.approved ? 'verified' : 'rejected',
          method: 'human-review-v1',
          reviewedBy: actor.uid,
          reviewedAt: now(),
          evidenceReference: clean(p.evidenceReference, 160),
          serviceAreas
        }
      };
      tx.set('drivers', p.driverId, next);
      event(tx, actor, 'driver_reviewed', p.driverId);
      return {
        status: next.status
      };
    });
  }
  async function availability(actor, available) {
    actorOf(actor);
    if (typeof available !== 'boolean') fail(400, 'INVALID_AVAILABILITY', 'Choose available or unavailable.');
    return store.run(async tx => {
      const d = await tx.get('drivers', actor.uid);
      if (!d || d.status !== 'verified' || d.verification?.approved !== true) fail(403, 'DRIVER_REQUIRED', 'Human verification is required before receiving bookings.');
      if(available&&!normalizeAreas(d.verification?.serviceAreas,d.contact?.country))fail(403,'SERVICE_AREA_REVIEW_REQUIRED','Your service cities need an authorized review before you receive new requests.');
      tx.set('drivers', actor.uid, {
        ...d,
        available,
        updatedAt: now()
      });
      event(tx, actor, 'availability_changed', actor.uid);
      return {
        available
      };
    });
  }
  async function paymentIntent(actor, b) {
    actorOf(actor);
    if (payments.isConfigured && !payments.isConfigured()) fail(503, 'PAYMENTS_UNCONFIGURED', 'Secure payments are not configured.');
    if (!actor.emailVerified) fail(403, 'EMAIL_VERIFICATION_REQUIRED', 'Verify your sign-in email before payment.');
    if (b.approved !== true) fail(400, 'APPROVAL_REQUIRED', 'Approve the payment before checkout.');
    id(b.idempotencyKey);
    if (b.kind==='credits' && !creditPurchasesEnabled) fail(503,'CREDIT_CHECKOUT_PENDING','Extra-use checkout is not available yet. Your plan and balance are unchanged.');
    if (b.kind === 'subscription' && b.planId === 'ecosystem_pass') {
      if (!ecosystemProvisioner || typeof ecosystemProvisioner.ready !== 'function' || typeof ecosystemProvisioner.activateVerified !== 'function') fail(503,'ECOSYSTEM_BILLING_UNAVAILABLE','Ecosystem activation is not configured yet. Existing subscriptions are unchanged; no new payment has started.');
      await ecosystemProvisioner.ready(actor);
    }
    const key = digest([actor.uid, b.idempotencyKey]);
    const requestHash = digest(b.kind==='credits'?[b.kind,b.packId||'']:[b.kind, b.planId || '', b.bookingId || '']);
    const lockKey = digest([actor.uid, b.kind, b.bookingId || b.planId || b.packId || '']);
    const intent = await store.run(async tx => {
      const old = await tx.get('farad_payment_intents', key);
      if (old) {
        if (old.requestHash !== requestHash) fail(409, 'IDEMPOTENCY_CONFLICT', 'Payment request key has already been used.');
        return old;
      }
      const activeLock = await tx.get('farad_checkout_locks', lockKey);
      if (activeLock?.expiresAt > now()) {
        const pending = await tx.get('farad_payment_intents', activeLock.intentId);
        if (pending && pending.status === 'pending' && pending.requestHash === requestHash) return pending;
      }
      let cents,
        planId,
        bookingId = null, creditPurchase = null;
      if (b.kind === 'subscription') {
        const plan = Object.hasOwn(PLANS, b.planId) ? PLANS[b.planId] : null;
        if (!plan || plan.purchasable !== true) fail(400, 'INVALID_PLAN', 'Unknown subscription plan.');
        cents = plan.priceUsd * 100;
        planId = b.planId;
      } else if (b.kind === 'credits') {
        creditPurchase=credits.snapshot(b.packId,fail);
        cents=creditPurchase.amountCents;
        // Validate the existing balance before creating any checkout.
        const w=credits.wallet(await tx.get('farad_credit_wallets',actor.uid),actor.uid,fail);
        for(const k of credits.kinds)if(w.purchased[k]+creditPurchase.credits[k]>1000000)fail(409,'CREDIT_BALANCE_LIMIT','Use your remaining extra-use balance before buying another pack.');
      } else if (b.kind === 'trip') {
        bookingId = id(b.bookingId);
        const trip = await tx.get('trips', bookingId);
        if (!trip || trip.riderUid !== actor.uid) fail(404, 'BOOKING_NOT_FOUND', 'Booking not found.');
        if (trip.schemaVersion !== 1 || trip.status !== 'completed' || !trip.receipt) fail(409, 'TRIP_NOT_COMPLETED', 'Driver confirmation and journey completion are required before settlement.');
        if (trip.paymentStatus === 'paid') fail(409, 'ALREADY_PAID', 'This booking is already paid.');
        cents = trip.quote.amountCents;
      } else fail(400, 'INVALID_PAYMENT', 'Choose a valid payment type.');
      const row = {
        id: key,
        reference: 'farad_' + newId(),
        requestHash,
        ownerUid: actor.uid,
        customerEmail: clean(actor.email, 254).toLowerCase(),
        kind: b.kind,
        planId: planId || null,
        bookingId,
        ...(creditPurchase?{creditPurchase}:{}),
        amountCents: cents,
        currency: 'USD',
        status: 'pending',
        createdAt: now(),
        expiresAt: now() + 3600000
      };
      tx.set('farad_checkout_locks', lockKey, {
        intentId: key,
        expiresAt: row.expiresAt
      });
      tx.set('farad_payment_intents', key, row);
      tx.set('farad_payment_refs', row.reference, {
        intentId: key
      });
      event(tx, actor, 'payment_intent_created', row.reference);
      return row;
    });
    if (intent.status === 'paid') return {
      reference: intent.reference,
      status: 'paid'
    };
    if (intent.expiresAt <= now()) fail(409, 'PAYMENT_EXPIRED', 'Create a new checkout request.');
    const claimed = await store.run(async tx => {
      const latest = await tx.get('farad_payment_intents', intent.id);
      if (latest.paymentLink) return {
        row: latest,
        create: false
      };
      if (latest.checkoutState) fail(409, 'CHECKOUT_REVIEW_REQUIRED', 'Checkout is starting or requires reconciliation. Retry verification or contact support; do not pay twice.');
      tx.set('farad_payment_intents', intent.id, {
        ...latest,
        checkoutState: 'starting'
      });
      return {
        row: latest,
        create: true
      };
    });
    let link = claimed.row.paymentLink;
    if (claimed.create) {
      try {
        link = await payments.create(intent);
        await store.run(async tx => {
          const latest = await tx.get('farad_payment_intents', intent.id);
          tx.set('farad_payment_intents', intent.id, {
            ...latest,
            paymentLink: link,
            checkoutState: 'ready'
          });
        });
      } catch (error) {
        await store.run(async tx => {
          const latest = await tx.get('farad_payment_intents', intent.id);
          tx.set('farad_payment_intents', intent.id, {
            ...latest,
            checkoutState: 'review_required'
          });
        });
        throw error;
      }
    }
    return {
      reference: intent.reference,
      paymentLink: link,
      amountCents: intent.amountCents,
      currency: 'USD',
      status: 'pending'
    };
  }
  async function verifyPayment(actor, reference, transactionId, {
    webhook = false
  } = {}) {
    if (!webhook) actorOf(actor);
    id(reference);
    const missingTransactionId = transactionId == null || transactionId === '';
    if (!missingTransactionId && !/^\d{1,30}$/.test(String(transactionId))) fail(400, 'INVALID_TRANSACTION', 'A valid provider transaction ID is required.');
    const ref = await store.get('farad_payment_refs', reference);
    const initial = ref && (await store.get('farad_payment_intents', ref.intentId));
    if (!initial || !webhook && initial.ownerUid !== actor.uid) fail(404, 'PAYMENT_NOT_FOUND', 'Payment reference not found.');
    // Some hosted returns contain only our reference. Resolve an ID exclusively
    // from this owner's already-paid server record, then verify it with the
    // provider again. A pending callback can never discover or activate a charge.
    if (missingTransactionId && !webhook) {
      if (initial.status !== 'paid' || !/^\d{1,30}$/.test(String(initial.transactionId || ''))) return {status:'pending',reference,message:'Your checkout is awaiting server verification. You do not need to pay again.'};
      transactionId = initial.transactionId;
    }
    if (!/^\d{1,30}$/.test(String(transactionId))) fail(400, 'INVALID_TRANSACTION', 'A valid provider transaction ID is required.');
    const verified = await payments.verify(String(transactionId));
    const sameCustomer = clean(verified.customer?.email, 254).toLowerCase() === initial.customerEmail;
    const boundIntent = /^[a-f0-9]{64}$/.test(initial.id || '') && verified.intentId === initial.id;
    // Hosted checkout allows a payer to edit their contact email. Access still
    // belongs to the original authenticated intent owner. A changed email needs
    // the exact server-created intent binding returned by the provider GET.
    const conflictingBinding = verified.intentBindingInvalid === true || verified.intentId != null && !boundIntent;
    if (verified.status !== 'successful' || verified.tx_ref !== initial.reference || String(verified.id) !== String(transactionId) || verified.currency !== initial.currency || money(verified.amount) !== initial.amountCents || conflictingBinding || !sameCustomer && !boundIntent) fail(409, 'PAYMENT_MISMATCH', 'The payment does not match the approved checkout.');
    let ecosystemActivation=null;
    if (initial.kind==='subscription' && initial.planId==='ecosystem_pass') {
      if (!ecosystemProvisioner) fail(503,'ACTIVATION_PENDING','Your payment requires server-side ecosystem activation. No new charge was created.');
      ecosystemActivation=await ecosystemProvisioner.activateVerified({intent:initial,transactionId:String(transactionId)});
      if (!Number.isFinite(ecosystemActivation?.expiresAt) || ecosystemActivation.expiresAt<=now()) fail(503,'ACTIVATION_PENDING','Ecosystem activation has not finished. Your payment record is preserved for retry.');
    }
    return store.run(async tx => {
      const intent = await tx.get('farad_payment_intents', ref.intentId);
      const ledger = await tx.get('farad_payment_transactions', String(transactionId));
      if (ledger && ledger.reference !== reference) fail(409, 'TRANSACTION_REUSED', 'This transaction is already assigned to another payment.');
      if (intent.status === 'paid') {
        if (intent.transactionId !== String(transactionId)) fail(409, 'ALREADY_PAID', 'This reference has already been paid.');
        return {
          status: 'paid',
          reference,
          replayed: true
        };
      }
      const sub = intent.kind === 'subscription' ? await tx.get('farad_entitlements', intent.ownerUid) : null;
      const canonicalSubscription = intent.kind === 'subscription' ? await tx.get('subscriptions', intent.ownerUid) : null;
      const trip = intent.kind === 'trip' ? await tx.get('trips', intent.bookingId) : null;
      const userProfile=intent.kind==='subscription'?await tx.get('users',intent.ownerUid):null;
      const driverProfile=intent.kind==='subscription'&&!userProfile?await tx.get('drivers',intent.ownerUid):null;
      const creditWallet=intent.kind==='credits'?await tx.get('farad_credit_wallets',intent.ownerUid):null;
      if (trip?.paymentStatus === 'paid') fail(409, 'ALREADY_PAID', 'This booking has already been paid.');
      tx.set('farad_payment_transactions', String(transactionId), {
        reference,
        ownerUid: intent.ownerUid,
        verifiedAt: now()
      });
      tx.set('farad_payment_intents', intent.id, {
        ...intent,
        status: 'paid',
        transactionId: String(transactionId),
        verifiedAt: now()
      });
      if(intent.kind==='credits')credits.grant(tx,creditWallet,intent.ownerUid,intent.creditPurchase,now(),fail);
      if (intent.kind === 'subscription') {
        const expiresAt = ecosystemActivation ? Math.max(sub?.status==='active'?sub.expiresAt:0,ecosystemActivation.expiresAt) : Math.max(now(), sub?.status === 'active' ? sub.expiresAt : 0) + PLANS[intent.planId].accessDays * 86400000;
        const subscription={userId:intent.ownerUid,status:'active',productTier:intent.planId,planId:intent.planId,app:intent.planId==='ecosystem_pass'?'all':'farad',currency:'USD',amount:intent.amountCents/100,billingCycle:'monthly',expiresAt:new Date(expiresAt).toISOString(),flutterwaveTransactionId:String(transactionId),txRef:intent.reference,verifiedAt:now()};
        tx.set('subscriptions',intent.ownerUid,{...(canonicalSubscription||{}),...subscription});
        const profile=userProfile||driverProfile||{uid:intent.ownerUid,role:'user',email:intent.customerEmail,emailLower:intent.customerEmail};
        tx.set(driverProfile?'drivers':'users',intent.ownerUid,{...profile,subscription:{...(profile.subscription||{}),...subscription},subscription_status:'active',productTier:intent.planId,premium_access:{...(profile.premium_access||{}),farad:true,...(intent.planId==='ecosystem_pass'?{praehire:true,prachat:true}:{})}});
        tx.set('farad_entitlements', intent.ownerUid, {
          status: 'active',
          planId: intent.planId,
          expiresAt,
          transactionId: String(transactionId),
          verifiedAt: now()
        });
      }
      if (trip) {
        const requiresRefund = ['cancelled', 'expired', 'rejected'].includes(trip.status);
        tx.set('trips', intent.bookingId, {
          ...trip,
          paymentStatus: 'paid',
          paymentTransactionId: String(transactionId),
          refundStatus: requiresRefund ? 'manual_review_required' : trip.refundStatus || null,
          updatedAt: now()
        });
      }
      event(tx, {
        uid: intent.ownerUid
      }, 'payment_verified', reference);
      return {
        status: 'paid',
        reference
      };
    });
  }
  async function refund(actor, bookingId) {
    const t = await getBooking(actor, bookingId);
    if (actor.uid !== t.riderUid && !actor.admin) fail(403, 'NOT_ALLOWED', 'Only the paying customer can request a refund.');
    if (t.paymentStatus !== 'paid') fail(409, 'NOT_PAID', 'No verified payment exists for this booking.');
    return store.run(async tx => {
      const current = await tx.get('trips', bookingId);
      if (current.refundStatus === 'requested' || current.refundStatus === 'manual_review_required') return {
        status: current.refundStatus,
        refunded: false
      };
      tx.set('trips', bookingId, {
        ...current,
        refundStatus: 'requested',
        updatedAt: now()
      });
      event(tx, actor, 'refund_requested', bookingId);
      return {
        status: 'requested',
        refunded: false,
        notice: 'Support review required. No money has been refunded.'
      };
    });
  }
  async function publicProfile(actor,payload){
    actorOf(actor);if(Object.keys(payload).some(k=>!['enabled','showPhoto'].includes(k))||typeof payload.enabled!=='boolean'||typeof payload.showPhoto!=='boolean')fail(400,'INVALID_PROFILE','Choose what you want to share.');
    return store.run(async tx=>{const driver=await tx.get('drivers',actor.uid);if(!driver)fail(403,'DRIVER_ACCOUNT_REQUIRED','Register a driver account first.');let photo='';if(payload.showPhoto&&actor.picture){try{const u=new URL(actor.picture);if(u.protocol==='https:'&&/^(?:lh[0-9]+\.)?googleusercontent\.com$/.test(u.hostname)&&!u.username&&!u.password)photo=u.href.slice(0,1000);}catch{}}
      tx.set('drivers',actor.uid,{...driver,publicProfile:{enabled:payload.enabled,photoUrl:photo,id:driver.publicProfile?.id||newId(),updatedAt:now()}});return {publicProfileEnabled:payload.enabled};});
  }
  async function highlights(){if(simulationOnly)return {drivers:[]};const rows=await store.query('drivers','status','verified',100);return {drivers:rows.filter(d=>d.verification?.approved===true&&d.verification.method==='human-review-v1'&&d.publicProfile?.enabled===true&&d.tripStats?.version===1&&Number.isSafeInteger(d.tripStats.completed)&&d.tripStats.completed>0).sort((a,b)=>b.tripStats.completed-a.tripStats.completed).slice(0,10).map(d=>({id:d.publicProfile.id,displayName:clean(d.fullName,70),photoUrl:d.publicProfile.photoUrl||'',completedTrips:d.tripStats.completed}))};}
  return {
    rate,
    publicProfile,
    highlights,
    consumeUsage: usage.consume,
    usage: usage.summary,
    quotes,
    book,
    transition,
    getBooking,
    list,
    tracking,
    driverProfile,
    reviewDriver,
    availability,
    paymentIntent,
    verifyPayment,
    refund,
    async subscription(actor) {
      actorOf(actor);
      return {...await usage.summary(actor),creditPacks:{enabled:creditPurchasesEnabled,packs:credits.packs}};
    }
  };
}
module.exports = {
  Fault,
  fail,
  clean,
  id,
  money,
  digest,
  country,
  actorOf,
  localDate,
  extractIntent,
  normalizeIntent,
  missing,
  validateIntent,
  activeDriver,
  createService,
  PLANS
};
