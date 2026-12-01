// Interpretation is separate from authorization. All results are proposed details only.
import { faradRequest } from './farad-api.js';
export async function runFleetConversation({
  prompt,
  intent = {},
  answerTo = ''
}) {
  const result = await faradRequest('/intent', {
    message: prompt,
    previous: intent,
    answerTo
  });
  const fields = result.intent;
  const summary = ['Proposed trip', 'Pickup: ' + (fields.pickup || 'Not supplied'), 'Destination: ' + (fields.destination || 'Not supplied'), 'Date: ' + (fields.departureDate || 'Not supplied'), 'Pickup window: ' + (fields.departureWindow || 'Not supplied'), 'Vehicle: ' + (fields.vehicleType || 'Not supplied'), 'Cargo: ' + (fields.cargo || 'Not supplied'), fields.cargoKg ? 'Cargo weight: ' + fields.cargoKg + ' kg' : '', '', result.missing.length ? result.missing[0].question : 'Details captured. Review them, then request estimates from verified available drivers.', '', result.notice].filter(Boolean).join('\n');
  return {
    text: summary,
    source: result.engine,
    intent: fields,
    missing: result.missing
  };
}
// Legacy names remain explicit failures rather than direct client-side provider calls.
export async function geocodePlace() {
  throw new Error('Locations are resolved by the trusted estimate service.');
}
export async function auditVehicleImage() {
  return {
    approved: false,
    reason: 'human_review_required',
    summary: 'Vehicle images support authorized human verification. AI output cannot grant driver access.'
  };
}
