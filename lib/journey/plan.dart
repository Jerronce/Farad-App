class JourneyPlan {
  final String pickup, destination, kind, when;
  const JourneyPlan({this.pickup = '', this.destination = '', this.kind = 'Ride', this.when = ''});
  bool get complete => pickup.isNotEmpty && destination.isNotEmpty;
  Map<String, String> toJson() => {'pickup': pickup, 'destination': destination, 'kind': kind, 'when': when};
  static JourneyPlan fromJson(Map<String, dynamic> value) {
    String field(String key) => value[key] is String && (value[key] as String).length <= 160 ? value[key] as String : '';
    return JourneyPlan(pickup: field('pickup'), destination: field('destination'), kind: const ['Ride', 'Delivery', 'Truck'].contains(field('kind')) ? field('kind') : 'Ride', when: field('when'));
  }
  String get summary => '$kind plan\nFrom: $pickup\nTo: $destination${when.isEmpty ? '' : '\nWhen: $when'}\n\nPlanning only. No driver, fare or booking has been arranged. Confirm your arrangements with a transport provider yourself.';
  String get nextQuestion => pickup.isEmpty ? 'Where would you like to start? Use a public place.' : destination.isEmpty ? 'Where would you like to go? Use a public place.' : 'Your plan is ready to check. This has not booked a ride or delivery.';
  JourneyPlan update(String input) {
    final text = input.trim();
    if (text.isEmpty || text.length > 500 || text.contains(RegExp(r'[\u0000-\u0008]'))) throw const FormatException('Please use between 1 and 500 characters.');
    var start = pickup, end = destination, service = kind, time = when;
    if (RegExp(r'\b(truck|lorry)\b', caseSensitive: false).hasMatch(text)) {
      service = 'Truck';
    } else if (RegExp(r'\b(deliver|delivery|parcel|package)\b', caseSensitive: false).hasMatch(text)) {
      service = 'Delivery';
    } else if (RegExp(r'\b(ride|taxi|car)\b', caseSensitive: false).hasMatch(text)) {
      service = 'Ride';
    }
    final timing = RegExp(r'\b(today|tomorrow|next week)(?:\s+(?:morning|afternoon|evening))?', caseSensitive: false).firstMatch(text);
    if (timing != null) time = timing.group(0)!;
    final route = RegExp(r'\bfrom\s+(.+?)\s+to\s+(.+?)(?:\s+(?:today|tomorrow|next week)\b.*)?[.!?]?$', caseSensitive: false).firstMatch(text);
    final change = RegExp(r'^(?:change|set)\s+(pickup|start|destination)\s+to\s+(.+)$', caseSensitive: false).firstMatch(text);
    if (change != null) {
      if (change.group(1)!.toLowerCase() == 'destination') { end = change.group(2)!.trim(); } else { start = change.group(2)!.trim(); }
    } else if (route != null) {
      start = route.group(1)!.trim(); end = route.group(2)!.trim();
    } else if (pickup.isEmpty && !RegExp(r'\b(need|want|ride|deliver|truck|hello|hi)\b', caseSensitive: false).hasMatch(text)) {
      start = text;
    } else if (pickup.isNotEmpty && destination.isEmpty && timing == null) {
      end = text;
    }
    if (start.length > 160 || end.length > 160) throw const FormatException('Please use a shorter place name.');
    return JourneyPlan(pickup: start, destination: end, kind: service, when: time);
  }
}
