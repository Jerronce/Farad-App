import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import '../firebase_options.dart';
import 'screens.dart';
import 'services.dart';
import '../journey/screen.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final preferences = AppPreferences();
  await preferences.load();
  try {
    await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform).timeout(const Duration(seconds: 15));
    runApp(FaradMobile(preferences: preferences));
  } catch (_) {
    // Account service failures must not make the whole app unusable. This
    // separate local planner never pretends authentication or booking worked.
    runApp(MaterialApp(theme: faradTheme(Brightness.light), darkTheme: faradTheme(Brightness.dark), home: const JourneyPlanner()));
  }
}

ThemeData faradTheme(Brightness brightness, {bool spacious = false}) {
  final dark = brightness == Brightness.dark;
  final scheme = ColorScheme.fromSeed(seedColor: const Color(0xff087f84), brightness: brightness,
      surface: dark ? const Color(0xff101e2c) : const Color(0xfff7fafb));
  return ThemeData(useMaterial3: true, brightness: brightness, colorScheme: scheme,
      scaffoldBackgroundColor: dark ? const Color(0xff08131f) : const Color(0xfff0f5f6),
      visualDensity: spacious ? const VisualDensity(horizontal: 2, vertical: 2) : VisualDensity.standard,
      inputDecorationTheme: InputDecorationTheme(filled: true, border: OutlineInputBorder(borderRadius: BorderRadius.circular(18), borderSide: BorderSide.none), contentPadding: EdgeInsets.all(spacious ? 22 : 18)),
      filledButtonTheme: FilledButtonThemeData(style: FilledButton.styleFrom(minimumSize: Size(48, spacious ? 60 : 52), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)))),
      outlinedButtonTheme: OutlinedButtonThemeData(style: OutlinedButton.styleFrom(minimumSize: Size(48, spacious ? 58 : 50), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)))),
      textButtonTheme: TextButtonThemeData(style: TextButton.styleFrom(minimumSize: const Size(48, 48))),
      textTheme: Typography.material2021().black.apply(bodyColor: scheme.onSurface, displayColor: scheme.onSurface));
}

class FaradMobile extends StatelessWidget {
  final AppPreferences preferences;
  const FaradMobile({super.key, required this.preferences});
  @override
  Widget build(BuildContext context) => ListenableBuilder(listenable: preferences, builder: (context, _) => MaterialApp(
      title: 'Farad', debugShowCheckedModeBanner: false, themeMode: preferences.theme,
      theme: faradTheme(Brightness.light, spacious: preferences.spacious), darkTheme: faradTheme(Brightness.dark, spacious: preferences.spacious),
      home: AccountGate(preferences: preferences)));
}
