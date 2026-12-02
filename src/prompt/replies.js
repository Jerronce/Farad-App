// Presentation only. Conversation never grants a booking, payment or driver role.
export function plainReply(value) {
  return String(value ?? '')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
    .replace(/```(?:json|text|markdown|md|javascript|js)?[ \t]*\r?\n/gi, '')
    .replace(/```/g, '')
    .replace(/(^|\n)\s*(?:#{1,6}\s*|[-*•]\s+|\d+[.)]\s+)/g, '$1')
    .replace(/[*_`~]/g, '')
    .replace(/#(?=\d)/g, 'number ')
    .replace(/#/g, '')
    .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D\u20E3]/gu, '')
    .replace(/(^|\s)[:;=][-'^]?[)(DPp](?=\s|$)/g, '$1')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
const field = value => plainReply(value).replace(/\s+/g, ' ').slice(0, 200);
const questions = {
  country: 'Which country is this trip in?',
  pickup: 'Where should the driver pick you up or collect the delivery? An address or nearby landmark would help.',
  destination: 'Where are you heading, or where should the delivery go?',
  departureDate: 'What day would you like to travel or send the delivery?',
  departureWindow: 'What time would you like the pickup?',
  vehicleType: 'Would a car, an SUV or a truck suit this trip?',
  cargo: 'Who or what will be travelling?',
  cargoKg: 'About how much does the load weigh in kilograms?'
};
export function tripReply({intent = {}, missing = []}, previous = {}) {
  const pickup = field(intent.pickup), destination = field(intent.destination);
  const vehicle = {car:'a car',suv:'an SUV',truck:'a truck'}[intent.vehicleType] || 'transport';
  const hasPrevious = Object.values(previous).some(value => value !== '' && value != null);
  const changed = Object.keys(intent).some(key => String(intent[key] ?? '') !== String(previous[key] ?? ''));
  let opening = hasPrevious ? (changed ? "Thanks, I've added that." : "Let's fill in the next detail.") : 'Sure, I can help with that.';
  if (!hasPrevious && pickup && destination) {
    opening = "Got it. You'd like " + vehicle + ' from ' + pickup + ' to ' + destination + '.';
    if (intent.vehicleType === 'truck' && intent.cargo) {
      const weight = Number(intent.cargoKg);
      opening += " We'll include " + (Number.isFinite(weight) && weight > 0 ? weight + ' kg of ' : '') + field(intent.cargo) + ' in the request.';
    }
  }
  if (missing.length) return plainReply(opening + '\n\n' + (questions[missing[0].field] || missing[0].question || 'What else should I know about the trip?'));
  return plainReply(opening + "\n\nThe details are ready for you to review. You can now look for available driver estimates. You'll choose whether to send a request, and the driver will need to accept before the booking is confirmed.");
}
export function tripStatusReply(status) {
  const replies = {
    awaiting_driver_response: "Your request is waiting for the driver's reply.",
    confirmed: 'Your driver has accepted the request. Your trip is confirmed.',
    en_route: 'Your driver has marked themselves as on the way to the pickup.',
    arrived: 'Your driver has marked themselves as at the pickup.',
    in_transit: 'Your driver has marked the journey as underway.',
    completed: 'Your driver has marked this trip as completed.',
    rejected: "The driver declined this request. You can review other available options.",
    cancelled: 'This trip request has been cancelled.',
    expired: 'This request has expired. You can check for a fresh estimate.'
  };
  return replies[status] || "I don't have a confirmed update for this trip yet. Try refreshing its details.";
}
