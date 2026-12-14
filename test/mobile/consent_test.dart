import 'dart:convert';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:farad_app/mobile/screens.dart';
import 'package:farad_app/mobile/services.dart';

class DemoUser implements User {
  @override
  String get uid => 'consent-fixture';
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
class DemoAuth implements FirebaseAuth {
  @override
  User get currentUser => DemoUser();
  @override
  Stream<User?> authStateChanges() => Stream.value(currentUser);
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
class DemoAccount implements AccountService {
  final bool customerOnly;
  DemoAccount({this.customerOnly = false});
  @override
  final FirebaseAuth auth = DemoAuth();
  @override
  Future<Map<String, dynamic>?> profile(String uid, String role) async => {'uid': uid, 'role': customerOnly ? 'user' : role, 'phone': ''};
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  testWidgets('A customer cannot enter the native driver workspace by changing a portal choice', (tester) async {
    var calls = 0;
    final api = FaradApi(token: () async => 'fixture-only', client: MockClient((_) async { calls++; return http.Response('{}', 200); }));
    await tester.pumpWidget(MaterialApp(home: Workspace(account: DemoAccount(customerOnly: true), preferences: AppPreferences(), role: 'driver', onSignOut: () async {}, api: api)));
    await tester.pumpAndSettle(); expect(calls, 0); expect(find.textContaining('registered driver account'), findsOneWidget); expect(find.text('Talk'), findsNothing);
    await tester.pumpWidget(const SizedBox()); await tester.pumpAndSettle();
  });
  testWidgets('A trip message is never transmitted before explicit AI consent', (tester) async {
    var intentCalls = 0;
    final api = FaradApi(token: () async => 'fixture-only', client: MockClient((request) async {
      Map<String, dynamic> response = {'ok': true};
      if (request.url.path.endsWith('/subscription')) {
        response.addAll({'planId': 'free', 'status': 'free', 'limits': {'aiCommands': 10}, 'usage': {'aiCommands': 0}});
      } else if (request.url.path.endsWith('/bookings')) {
        response['bookings'] = [];
      } else if (request.url.path.endsWith('/intent')) {
        intentCalls++;
        response.addAll({'intent': {}, 'missing': [{'field': 'pickup', 'question': 'Where should the trip begin?'}]});
      }
      return http.Response(jsonEncode(response), 200, headers: {'content-type': 'application/json'});
    }));
    await tester.pumpWidget(MaterialApp(home: Workspace(account: DemoAccount(), preferences: AppPreferences(), role: 'user', onSignOut: () async {}, api: api)));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.byType(TextField), 250, scrollable: find.byType(Scrollable).first);
    final composer = find.byType(TextField).first;
    await tester.enterText(composer, 'I need a ride');
    final send = find.text('Send');
    await tester.ensureVisible(send); await tester.tap(send); await tester.pumpAndSettle();
    expect(intentCalls, 0); expect(find.text('Use AI to help plan your trip?'), findsOneWidget);
    await tester.tap(find.text('Go back')); await tester.pumpAndSettle(); expect(intentCalls, 0);
    await tester.ensureVisible(send); await tester.tap(send); await tester.pumpAndSettle();
    await tester.tap(find.text('Confirm')); await tester.pumpAndSettle(); expect(intentCalls, 1);
    await tester.pumpWidget(const SizedBox()); await tester.pumpAndSettle();
  });
}
