import 'dart:async';
import 'package:flutter_test/flutter_test.dart';
import 'package:farad_app/mobile/contracts.dart';
import 'package:farad_app/mobile/services.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:flutter/material.dart';

void main() {
  test('A session token cannot be issued or reused after the account changes', () async {
    var uid = 'a'; var issued = 0;
    final token = bindSessionToken(uid: 'a', currentUid: () => uid, issue: () async { issued++; return 'fixture-only'; });
    expect(await token(), 'fixture-only'); uid = 'b';
    await expectLater(token(), throwsA(isA<FaradFailure>())); expect(issued, 1);
    uid = 'a'; final pending = Completer<String>();
    final refreshing = bindSessionToken(uid: 'a', currentUid: () => uid, issue: () => pending.future)();
    uid = 'b'; pending.complete('fixture-only'); await expectLater(refreshing, throwsA(isA<FaradFailure>()));
  });
  test('An old session response cannot reveal the previous account records', () async {
    var current = true; final response = Completer<http.Response>();
    final api = FaradApi(token: () async => 'fixture-only', sessionCurrent: () => current, client: MockClient((_) => response.future));
    final request = api.request('/bookings'); await Future<void>.delayed(Duration.zero); current = false;
    response.complete(http.Response('{"ok":true,"bookings":[{"id":"previous-account-fixture"}]}', 200, headers: {'content-type': 'application/json'}));
    await expectLater(request, throwsA(isA<FaradFailure>())); api.close();
  });
  test('Phone numbers need an explicit international code', () {
    expect(internationalPhone('+44 (20) 7123-4567'), '+442071234567');
    expect(() => internationalPhone('08012345678'), throwsA(isA<FaradFailure>()));
    expect(() => internationalPhone('+000'), throwsA(isA<FaradFailure>()));
  });
  test('Unknown allowance is never shown as free or unlimited', () {
    expect(Allowance({}).left('aiCommands'), isNull);
    expect(Allowance({'limits': {'aiCommands': 10}, 'usage': {'aiCommands': 11}}).left('aiCommands'), 0);
  });
  test('A prompt cannot call admin or payment-verification routes', () async {
    var calls = 0;
    final api = FaradApi(token: () async => 'fixture-only', client: MockClient((request) async { calls++; return http.Response('{}', 200); }));
    for (final path in ['/drivers/review', '/payments/verify', '/payments/webhook', '/bookings/../admin']) {
      await expectLater(api.request(path, {}), throwsA(isA<FaradFailure>()));
    }
    expect(calls, 0); api.close();
  });
  test('API never forwards raw provider error details or credentials to the user', () async {
    final api = FaradApi(token: () async => 'fixture-only', client: MockClient((request) async => http.Response('{"error":{"code":"UPSTREAM","message":"private-upstream-detail"}}', 502, headers: {'content-type': 'application/json'})));
    try { await api.request('/intent', {'message': 'test'}); fail('Expected failure'); }
    on FaradFailure catch (error) { expect(error.message, isNot(contains('private-upstream-detail'))); }
    api.close();
  });
  test('Invalid JSON and HTML do not masquerade as successful bookings', () async {
    for (final response in [http.Response('<html>login</html>', 200, headers: {'content-type': 'text/html'}), http.Response('[]', 200, headers: {'content-type': 'application/json'}), http.Response('{', 200, headers: {'content-type': 'application/json'})]) {
      final api = FaradApi(token: () async => 'fixture-only', client: MockClient((_) async => response));
      await expectLater(api.request('/bookings'), throwsA(isA<FaradFailure>())); api.close();
    }
  });
  test('An OK envelope without a booking receipt is not success', () async {
    final api = FaradApi(token: () async => 'fixture-only', client: MockClient((_) async => http.Response('{"ok":true}', 200, headers: {'content-type': 'application/json'})));
    await expectLater(api.request('/bookings', {'approved': true}), throwsA(isA<FaradFailure>())); api.close();
  });
  test('Theme and optional sound preference persist without saving auth tokens', () async {
    SharedPreferences.setMockInitialValues({});
    final preferences = AppPreferences(); await preferences.load(); expect(preferences.theme, ThemeMode.system); expect(preferences.sounds, false);
    await preferences.save(appearance: ThemeMode.dark, sound: true, largeControls: true);
    final restored = AppPreferences(); await restored.load(); expect(restored.theme, ThemeMode.dark); expect(restored.sounds, true); expect(restored.spacious, true);
    expect((await SharedPreferences.getInstance()).getKeys(), {'farad_theme', 'farad_sounds', 'farad_spacious'});
  });
  test('Lifecycle actions and conversational formatting stay bounded', () {
    expect(bookingPath('trip-123', 'accept'), '/bookings/trip-123/accept');
    expect(() => bookingPath('trip-123', 'paid'), throwsA(isA<FaradFailure>()));
    expect(plainReply('## Hi **there**. 🚗\n1. Tell me more.'), 'Hi there. \nTell me more.');
    expect(tripActionLabel('en_route'), 'I’m on my way');
    expect(tripStatusLabel('in_transit'), 'Trip in progress');
    expect(tripStatusLabel('private_backend_detail'), 'Check trip status');
    expect(planStatusLabel('private_backend_detail'), 'Check plan status');
  });
  test('Replayed rejected or expired requests never become confirmation or a new pending request', () {
    expect(bookingReply('confirmed'), contains('driver has confirmed'));
    for (final status in ['rejected', 'expired', 'cancelled']) {
      final reply = bookingReply(status); expect(reply, contains(status)); expect(reply, isNot(contains('waiting'))); expect(reply, isNot(contains('has confirmed')));
    }
    expect(() => bookingReply('payment_verified'), throwsA(isA<FaradFailure>()));
  });
}
