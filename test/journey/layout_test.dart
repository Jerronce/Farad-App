import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:farad_app/journey/main.dart';
void main() {
 for(final size in [const Size(240,600),const Size(360,800),const Size(673,841),const Size(1280,800),const Size(1920,1080),const Size(3440,1440)]) {
  testWidgets('offline planner stays usable at $size and enlarged text', (tester) async {
   SharedPreferences.setMockInitialValues({}); tester.view.physicalSize=size;tester.view.devicePixelRatio=1;addTearDown(tester.view.resetPhysicalSize);addTearDown(tester.view.resetDevicePixelRatio);
   tester.platformDispatcher.textScaleFactorTestValue = 1.5;
   addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
   await tester.pumpWidget(const FaradJourneyApp());await tester.pumpAndSettle();
   expect(find.textContaining('Farad is not arranging real rides'),findsOneWidget);expect(tester.takeException(),isNull);
   await tester.scrollUntilVisible(find.byType(TextField), 120, scrollable: find.byType(Scrollable).first);
   await tester.enterText(find.byType(TextField),'A truck from Meiran market to Lekki market tomorrow');
   await tester.ensureVisible(find.text('Add to plan'));await tester.tap(find.text('Add to plan'));await tester.pumpAndSettle();expect(find.text('Truck'),findsOneWidget);expect(tester.takeException(),isNull);
   await tester.scrollUntilVisible(find.textContaining('does not provide road directions'), 120, scrollable: find.byType(Scrollable).first);
   expect(find.textContaining('does not provide road directions'),findsOneWidget);expect(tester.takeException(),isNull);
   await tester.pumpWidget(const SizedBox());await tester.pumpAndSettle();
  });
 }
}
