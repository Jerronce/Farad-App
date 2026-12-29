import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'screen.dart';
import 'launch_reveal.dart';

Future<void> main() async { WidgetsFlutterBinding.ensureInitialized(); runApp(const FaradJourneyApp()); }
class FaradJourneyApp extends StatefulWidget {
  const FaradJourneyApp({super.key});
  @override
  State<FaradJourneyApp> createState() => _FaradJourneyAppState();
}
class _FaradJourneyAppState extends State<FaradJourneyApp> {
  ThemeMode mode = ThemeMode.system;
  @override
  void initState() { super.initState(); restore(); }
  Future<void> restore() async { try { final value = (await SharedPreferences.getInstance()).getString('farad_journey_theme'); if (mounted) setState(() => mode = ThemeMode.values.firstWhere((m) => m.name == value, orElse: () => ThemeMode.system)); } catch (_) {} }
  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Farad', debugShowCheckedModeBanner: false, themeMode: mode,
    theme: ThemeData(colorSchemeSeed: const Color(0xff087f84), useMaterial3: true, brightness: Brightness.light),
    darkTheme: ThemeData(colorSchemeSeed: const Color(0xff087f84), useMaterial3: true, brightness: Brightness.dark),
    builder: (context, child) => FaradLaunchReveal(child: Column(children: [Expanded(child: child!),
      Material(child: SafeArea(top: false, child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 360), child: Column(mainAxisSize: MainAxisSize.min, children: [
          const Text('Appearance'),
          DropdownButton<ThemeMode>(isExpanded: true, value: mode,
            items: const [DropdownMenuItem(value: ThemeMode.system, child: Text('Follow device')), DropdownMenuItem(value: ThemeMode.light, child: Text('Light')), DropdownMenuItem(value: ThemeMode.dark, child: Text('Dark'))],
            onChanged: (value) async {
              if (value == null) return;
              setState(() => mode = value);
              try { await (await SharedPreferences.getInstance()).setString('farad_journey_theme', value.name); } catch (_) {}
            }),
        ])),
      ))),
    ])), home: const JourneyPlanner());
}
