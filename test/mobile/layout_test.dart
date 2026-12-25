import 'dart:io';
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:farad_app/mobile/main.dart';
import 'package:farad_app/mobile/screens.dart';
import 'package:farad_app/mobile/services.dart';

class UnusedAccount implements AccountService {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  testWidgets('Appearance is available before login and persists the choice', (tester) async {
    SharedPreferences.setMockInitialValues({});
    final preferences = AppPreferences();
    await preferences.load();
    await tester.pumpWidget(MaterialApp(home: LoginScreen(account: UnusedAccount(), preferences: preferences, onSignedIn: (_) {})));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.byTooltip('Choose appearance'));
    await tester.tap(find.byTooltip('Choose appearance'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Dark'));
    await tester.pumpAndSettle();
    expect(preferences.theme, ThemeMode.dark);
    final restored = AppPreferences();
    await restored.load();
    expect(restored.theme, ThemeMode.dark);
    expect(find.text('Continue with Yahoo'), findsOneWidget);
  });
  testWidgets('Windows does not advertise unavailable native social plugins', (tester) async {
    debugDefaultTargetPlatformOverride = TargetPlatform.windows;
    try {
    await tester.pumpWidget(MaterialApp(home: LoginScreen(account: UnusedAccount(), preferences: AppPreferences(), onSignedIn: (_) {})));
    await tester.pumpAndSettle();
    expect(find.text('Continue with Google'), findsNothing);
    expect(find.text('Continue with Yahoo'), findsNothing);
    expect(find.text('Open the Farad website'), findsOneWidget);
    expect(find.byType(TextFormField), findsNWidgets(2));
    } finally { debugDefaultTargetPlatformOverride = null; }
  });
  setUpAll(() async {
    final sdk = Platform.environment['FLUTTER_ROOT'];
    if (sdk != null) {
      final font = File('$sdk/bin/cache/artifacts/material_fonts/Roboto-Regular.ttf');
      if (font.existsSync()) { final loader = FontLoader('Roboto')..addFont(Future.value(ByteData.sublistView(await font.readAsBytes()))); await loader.load(); }
      final icons = File('$sdk/bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf');
      if (icons.existsSync()) { final loader = FontLoader('MaterialIcons')..addFont(Future.value(ByteData.sublistView(await icons.readAsBytes()))); await loader.load(); }
    }
  });
  for (final width in [240.0, 320.0, 390.0, 600.0, 1024.0, 3840.0]) {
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
        await tester.ensureVisible(find.text('Driver'));
        await tester.tap(find.text('Driver')); await tester.pumpAndSettle(); expect(tester.takeException(), isNull);
        expect(tester.widget<ChoiceChip>(find.widgetWithText(ChoiceChip, 'Driver')).selected, isTrue);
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
  testWidgets('Spacious controls increase the actual touch target', (tester) async {
    const button = ValueKey('target');
    await tester.pumpWidget(MaterialApp(theme: faradTheme(Brightness.dark), home: Scaffold(body: Center(child: FilledButton(key: button, onPressed: () {}, child: const Text('Send'))))));
    await tester.pumpAndSettle(); final normal = tester.getSize(find.byKey(button));
    await tester.pumpWidget(MaterialApp(theme: faradTheme(Brightness.dark, spacious: true), home: Scaffold(body: Center(child: FilledButton(key: button, onPressed: () {}, child: const Text('Send'))))));
    await tester.pumpAndSettle(); final enlarged = tester.getSize(find.byKey(button));
    expect(enlarged.height, greaterThan(normal.height)); expect(enlarged.height, greaterThanOrEqualTo(60));
  });
  testWidgets('Capture actual native login layouts without real account data', (tester) async {
    const capture = ValueKey('capture');
    tester.view.physicalSize = const Size(420, 900); tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize); addTearDown(tester.view.resetDevicePixelRatio);
    for (final brightness in Brightness.values) {
      await tester.pumpWidget(RepaintBoundary(key: capture, child: MaterialApp(debugShowCheckedModeBanner: false, theme: faradTheme(brightness), home: LoginScreen(key: ValueKey(brightness), account: UnusedAccount(), preferences: AppPreferences(), onSignedIn: (_) {}))));
      await tester.pumpAndSettle();
      for (final driver in [false, true]) {
      if (driver) { await tester.ensureVisible(find.text('Driver')); await tester.tap(find.text('Driver')); await tester.pumpAndSettle(); }
      await tester.runAsync(() async {
        final render = tester.renderObject<RenderRepaintBoundary>(find.byKey(capture));
        final image = await render.toImage(pixelRatio: 1);
        final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
        if (bytes != null) { final file = File('mobile-screenshots/${driver ? 'driver-login' : 'login'}-${brightness.name}.png'); await file.parent.create(recursive: true); await file.writeAsBytes(bytes.buffer.asUint8List()); }
        image.dispose();
      });
      }
      expect(tester.takeException(), isNull);
    }
  });
}
