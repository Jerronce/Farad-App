import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:farad_app/mobile/main.dart';
import 'package:farad_app/mobile/screens.dart';
import 'package:farad_app/mobile/services.dart';

class UnusedAccount implements AccountService {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  for (final width in [320.0, 390.0, 1024.0]) {
    for (final brightness in Brightness.values) {
      testWidgets('Login supports $width pixels, $brightness and large text', (tester) async {
        tester.view.physicalSize = Size(width, 900); tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.resetPhysicalSize); addTearDown(tester.view.resetDevicePixelRatio);
        await tester.pumpWidget(MaterialApp(theme: faradTheme(brightness), builder: (context, child) => MediaQuery(data: MediaQuery.of(context).copyWith(textScaler: const TextScaler.linear(1.6)), child: child!), home: LoginScreen(account: UnusedAccount(), preferences: AppPreferences(), onSignedIn: (_) {})));
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
        expect(find.text('Customer'), findsOneWidget); expect(find.text('Driver'), findsOneWidget);
        expect(find.text('Continue with Google'), findsOneWidget);
        expect(find.byType(TextFormField), findsNWidgets(2));
      });
    }
  }
  testWidgets('Password reveal works and signup has no phone-number field', (tester) async {
    await tester.pumpWidget(MaterialApp(home: LoginScreen(account: UnusedAccount(), preferences: AppPreferences(), onSignedIn: (_) {})));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.byTooltip('Show password')); await tester.tap(find.byTooltip('Show password')); await tester.pump(); expect(find.byTooltip('Hide password'), findsOneWidget);
    await tester.ensureVisible(find.text('Create an account')); await tester.tap(find.text('Create an account')); await tester.pumpAndSettle();
    expect(find.byType(TextFormField), findsNWidgets(3)); expect(find.text('Phone login'), findsNothing);
    expect(tester.takeException(), isNull);
  });
}
