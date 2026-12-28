import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:farad_app/journey/main.dart';
import 'package:farad_app/journey/screen.dart';
import 'package:shared_preferences/shared_preferences.dart';
void main() {
 IntegrationTestWidgetsFlutterBinding.ensureInitialized();
 testWidgets('native planning works without account, network, driver or payment', (tester) async {
  await tester.pumpWidget(const FaradJourneyApp());await tester.pumpAndSettle();
  await tester.enterText(find.byType(TextField),'A truck from Meiran market to Lekki market tomorrow');
  await tester.ensureVisible(find.text('Add to plan'));await tester.tap(find.text('Add to plan'));await tester.pumpAndSettle();
  expect(find.text('Truck'),findsOneWidget);expect(find.text('From: Meiran market'),findsOneWidget);expect(find.text('To: Lekki market'),findsOneWidget);
  expect(find.textContaining('does not provide road directions'),findsOneWidget);
 });
 testWidgets('local save stays on this device and online account opens only canonical website', (tester) async {
  SharedPreferences.setMockInitialValues({});
  Uri? opened;
  await tester.pumpWidget(MaterialApp(home: JourneyPlanner(openWebsite: (uri) async { opened=uri; return true; })));
  await tester.pumpAndSettle();
  await tester.enterText(find.byType(TextField),'A delivery from City market to Port station tomorrow');
  await tester.ensureVisible(find.text('Add to plan'));
  await tester.tap(find.text('Add to plan')); await tester.pumpAndSettle();
  await tester.ensureVisible(find.text('Save on device')); await tester.tap(find.text('Save on device')); await tester.pumpAndSettle();
  expect(find.text('Save on this device?'),findsOneWidget);
  await tester.tap(find.text('Continue')); await tester.pumpAndSettle();
  expect((await SharedPreferences.getInstance()).getString('farad_public_place_plans_v1'),contains('City market'));
  await tester.ensureVisible(find.text('Clear local plans')); await tester.tap(find.text('Clear local plans')); await tester.pumpAndSettle();
  await tester.tap(find.text('Continue')); await tester.pumpAndSettle();
  expect((await SharedPreferences.getInstance()).getString('farad_public_place_plans_v1'),isNull);
  await tester.ensureVisible(find.text('Open Farad online')); await tester.tap(find.text('Open Farad online')); await tester.pumpAndSettle();
  expect(opened, Uri.parse('https://farad.praetechnologies.online'));
  expect(find.textContaining('this app does not sign you in'), findsOneWidget);
 });
}
