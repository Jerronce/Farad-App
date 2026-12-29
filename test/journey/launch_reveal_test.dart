import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:farad_app/journey/launch_reveal.dart';

void main() {
  testWidgets('brand reveal never blocks planner and ends in 360ms', (tester) async {
    var taps = 0;
    await tester.pumpWidget(MaterialApp(home: FaradLaunchReveal(child: Scaffold(
      body: TextButton(onPressed: () => taps++, child: const Text('Planner'))))));
    expect(find.byKey(const Key('farad-launch-brand')), findsOneWidget);
    await tester.tap(find.text('Planner'));
    expect(taps, 1);
    // The first ticker frame establishes the epoch in the test clock.
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 180));
    final fade = tester.widget<FadeTransition>(find.byKey(const Key('farad-launch-brand')));
    expect(fade.opacity.value, lessThan(1));
    expect(fade.opacity.value, greaterThan(0));
    await tester.pump(const Duration(milliseconds: 200));
    await tester.pump();
    expect(find.byKey(const Key('farad-launch-brand')), findsNothing);
    expect(find.text('Planner'), findsOneWidget);
  });
  testWidgets('Reduce Motion skips branding overlay', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: MediaQuery(
      data: MediaQueryData(disableAnimations: true),
      child: FaradLaunchReveal(child: Scaffold(body: Text('Planner'))))));
    expect(find.byKey(Key('farad-launch-brand')), findsNothing);
    expect(find.text('Planner'), findsOneWidget);
  });
}
