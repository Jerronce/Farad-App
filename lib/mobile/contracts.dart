class FaradFailure implements Exception {
  final String message;
  const FaradFailure(this.message);
  @override
  String toString() => message;
}

String internationalPhone(String value) {
  final phone = value.trim().replaceAll(RegExp(r'[\s().-]'), '');
  if (!RegExp(r'^\+[1-9]\d{6,14}$').hasMatch(phone)) {
    throw const FaradFailure('Include + and your country code, such as +2348012345678.');
  }
  return phone;
}

String plainReply(String text) => text
    .replaceAll(RegExp(r'[*#`]+'), '')
    .replaceAll(RegExp(r'[\u{1F000}-\u{1FAFF}\u2600-\u27BF]', unicode: true), '')
    .replaceAll(RegExp(r'^\s*\d+[.)]\s+', multiLine: true), '')
    .trim();

/// The backend owns plans, balances, fare estimates and operations. These values
/// are read from the existing shared plan file for presentation, never authority.
class Allowance {
  final String planId;
  final String status;
  final Map<String, dynamic> limits;
  final Map<String, dynamic> usage;
  final Map<String, dynamic> remaining;
  Allowance(Map<String, dynamic> json)
      : planId = json['planId'] is String ? json['planId'] as String : 'free',
        status = json['status'] is String ? json['status'] as String : 'unavailable',
        limits = Map<String, dynamic>.from(json['limits'] as Map? ?? {}),
        usage = Map<String, dynamic>.from(json['usage'] as Map? ?? {}),
        remaining = Map<String, dynamic>.from(json['remaining'] as Map? ?? {});
  int? left(String key) {
    final explicit = remaining[key];
    if (explicit is int && explicit >= 0) return explicit;
    final limit = limits[key], used = usage[key];
    if (limit is! int || used is! int || limit < 0 || used < 0) return null;
    return (limit - used).clamp(0, limit).toInt();
  }
}

class ChatLine {
  final String text;
  final bool fromUser;
  const ChatLine(this.text, {this.fromUser = false});
}

String trackingLabel(Map<dynamic, dynamic> point) {
  final lat = point['lat'], lon = point['lon'], at = point['at'];
  if (lat is! num || lon is! num || at is! num || !lat.isFinite || !lon.isFinite || lat.abs() > 90 || lon.abs() > 180) return 'A location update could not be read. Check the trip status instead.';
  final date = DateTime.fromMillisecondsSinceEpoch(at.toInt()).toLocal();
  return 'Last shared location: $lat, $lon. Updated $date. Updates can be delayed.';
}

/// Only known lifecycle actions may leave the app. No prompt can grant admin
/// rights, approve a driver, charge a card or mark a payment as verified.
const tripActions = ['accept', 'reject', 'cancel', 'en_route', 'arrived', 'in_transit', 'completed'];
String tripActionLabel(String action) => const {
  'accept': 'Accept request', 'reject': 'Decline request', 'cancel': 'Cancel request',
  'en_route': 'I’m on my way', 'arrived': 'I’ve arrived',
  'in_transit': 'Start trip', 'completed': 'Finish trip',
}[action] ?? 'Check trip';

String tripStatusLabel(String status) => const {
  'awaiting_driver_response': 'Waiting for the driver', 'confirmed': 'Driver accepted',
  'en_route': 'Driver is on the way', 'arrived': 'Driver has arrived',
  'in_transit': 'Trip in progress', 'completed': 'Trip finished',
  'rejected': 'Driver declined', 'cancelled': 'Trip cancelled', 'expired': 'Request expired',
}[status] ?? 'Check trip status';

String planStatusLabel(String status) => const {
  'free': 'Free', 'active': 'Active', 'inactive': 'Not active',
  'expired': 'Expired', 'cancelled': 'Cancelled', 'past_due': 'Payment needed',
}[status] ?? 'Check plan status';

String bookingPath(String id, [String? action]) {
  if (!RegExp(r'^[\w-]{1,128}$').hasMatch(id) || (action != null && !tripActions.contains(action))) {
    throw const FaradFailure('Choose a trip and an available action.');
  }
  return '/bookings/$id${action == null ? '' : '/$action'}';
}

String bookingReply(String status) {
  if (status == 'confirmed') return 'The driver has confirmed your trip. Open Trips for the details.';
  if (status == 'awaiting_driver_response') return 'Your request has been sent. It is waiting for the driver’s response.';
  if (['en_route', 'arrived', 'in_transit', 'completed', 'rejected', 'cancelled', 'expired'].contains(status)) return 'This request is ${status.replaceAll('_', ' ')}. Open Trips for the latest details.';
  throw const FaradFailure('Farad could not confirm that trip status. Check Trips before trying again.');
}
