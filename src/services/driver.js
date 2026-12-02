import { auth, uploadVehicleImage } from '../config/firebase.js';
import { faradRequest } from './farad-api.js';
export async function fetchAvailableDrivers({
  intent
}) {
  return faradRequest('/quotes', {
    intent
  });
}
export async function saveDriverOnboarding(uid, payload) {
  if (auth?.currentUser?.uid !== uid) throw new Error('The driver session changed. Sign in again.');
  let vehicleImagePath = '';
  if (payload.vehicleImageFile) vehicleImagePath = await uploadVehicleImage(uid, payload.vehicleImageFile);
  return faradRequest('/drivers/profile', {
    fullName: payload.fullName,
    phone: payload.phone,
    country: payload.country,
    countryCode: payload.countryCode,
    serviceCities: payload.serviceCities,
    vehicleType: payload.vehicleType,
    brandModel: payload.brandModel,
    modelYear: Number(payload.modelYear),
    baseFeeUsd: payload.baseFeeUsd,
    perKmUsd: payload.perKmUsd,
    vehicleImagePath
  });
}
export async function createMarketplaceTrip({
  quote,
  idempotencyKey,
  approved
}) {
  return faradRequest('/bookings', {
    quoteId: quote.quoteId,
    approvalToken: quote.approvalToken,
    idempotencyKey,
    approved
  });
}
export async function updateTripLifecycle(tripId, payload) {
  const action = {
    accepted: 'accept',
    cancelled: 'cancel'
  }[payload.status] || payload.status;
  if (!['accept', 'reject', 'cancel', 'en_route', 'arrived', 'in_transit', 'completed'].includes(action)) throw new Error('Unsupported booking transition.');
  return faradRequest('/bookings/' + encodeURIComponent(tripId) + '/' + action, {});
}
export function getTripRecord(tripId) {
  return faradRequest('/bookings/' + encodeURIComponent(tripId));
}
export function listTripRecords() {
  return faradRequest('/bookings');
}
