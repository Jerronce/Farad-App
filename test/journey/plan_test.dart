import 'package:flutter_test/flutter_test.dart';
import 'package:farad_app/journey/plan.dart';
void main() {
 test('a real local planning function extracts public places without claiming a booking', () {
  final plan = const JourneyPlan().update('A delivery from Meiran market to Lekki market tomorrow');
  expect(plan.pickup, 'Meiran market'); expect(plan.destination, 'Lekki market'); expect(plan.kind, 'Delivery'); expect(plan.when, 'tomorrow'); expect(plan.complete, true); expect(plan.summary, contains('No driver, fare or booking'));
 });
 test('missing places prompt for details and corrections preserve other fields', () {
  final first = const JourneyPlan().update('Meiran market'); expect(first.complete, false);
  final next = first.update('Lekki market').update('change pickup to Ikeja station'); expect(next.pickup, 'Ikeja station'); expect(next.destination, 'Lekki market');
 });
 test('long, corrupt, or empty drafts fail without retaining unbounded content', () {
  expect(() => const JourneyPlan().update(''), throwsFormatException);expect(() => const JourneyPlan().update('a'*501), throwsFormatException);
  expect(JourneyPlan.fromJson({'pickup': 42, 'destination': [], 'kind': 'Confirmed booking'}).complete, false);
 });
}
