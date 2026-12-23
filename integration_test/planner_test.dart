import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:farad_app/journey/main.dart';
void main() {
 IntegrationTestWidgetsFlutterBinding.ensureInitialized();
 testWidgets('native planning works without account, network, driver or payment', (tester) async {
  await tester.pumpWidget(const FaradJourneyApp());await tester.pumpAndSettle();
  await tester.enterText(find.byType(TextField),'A truck from Meiran market to Lekki market tomorrow');
  await tester.ensureVisible(find.text('Add to plan'));await tester.tap(find.text('Add to plan'));await tester.pumpAndSettle();
  expect(find.text('Truck'),findsOneWidget);expect(find.text('From: Meiran market'),findsOneWidget);expect(find.text('To: Lekki market'),findsOneWidget);
  expect(find.textContaining('does not provide road directions'),findsOneWidget);
 });
}
