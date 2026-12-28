import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:speech_to_text/speech_to_text.dart';
import 'package:url_launcher/url_launcher.dart';
import 'plan.dart';

const canonicalFaradWebsite = 'https://farad.praetechnologies.online';

class JourneyPlanner extends StatefulWidget {
  const JourneyPlanner({super.key, this.openWebsite});
  final Future<bool> Function(Uri uri)? openWebsite;
  @override
  State<JourneyPlanner> createState() => _JourneyPlannerState();
}
class _JourneyPlannerState extends State<JourneyPlanner> {
  final input = TextEditingController(), speech = SpeechToText();
  JourneyPlan plan = const JourneyPlan();
  List<JourneyPlan> saved = [];
  String reply = 'Where would you like to go, or what would you like to move?';
  bool listening = false, loading = true;
  static const storageKey = 'farad_public_place_plans_v1';
  @override
  void initState() { super.initState(); load(); }
  Future<void> load() async {
    try { final store = await SharedPreferences.getInstance(); final values = jsonDecode(store.getString(storageKey) ?? '[]');
      if (values is List) saved = values.whereType<Map>().take(20).map((v) => JourneyPlan.fromJson(Map<String, dynamic>.from(v))).where((v) => v.complete).toList();
    } catch (_) { reply = 'Saved plans could not be opened. You can still make a new plan.'; }
    if (mounted) setState(() => loading = false);
  }
  @override
  void dispose() { input.dispose(); speech.cancel(); super.dispose(); }
  void send() {
    try { final next = plan.update(input.text); setState(() { plan = next; reply = next.nextQuestion; input.clear(); }); }
    on FormatException catch (error) { setState(() => reply = error.message.toString()); }
  }
  Future<bool> confirm(String title, String text) async => await showDialog<bool>(context: context, builder: (context) => AlertDialog(title: Text(title), content: SingleChildScrollView(child: Text(text)), actions: [TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Go back')), FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Continue'))])) ?? false;
  Future<void> save() async {
    if (!plan.complete || !await confirm('Save on this device?', 'Save public place names only. Anyone using this app on this device can see these plans. They are not uploaded or linked to a customer account. You can clear them below.')) return;
    try { final next = [plan, ...saved].take(20).toList(); final store = await SharedPreferences.getInstance(); await store.setString(storageKey, jsonEncode(next.map((p) => p.toJson()).toList())); if (mounted) setState(() { saved = next; reply = 'Saved on this device. Nothing has been booked.'; }); }
    catch (_) { if (mounted) setState(() => reply = 'This device could not save the plan. You can still copy it.'); }
  }
  Future<void> clear() async {
    if (!await confirm('Clear saved plans?', 'This removes only the local plans made in this planner. Your account, past trips and subscriptions stay unchanged.')) return;
    try { await (await SharedPreferences.getInstance()).remove(storageKey); if (mounted) setState(() { saved = []; reply = 'Saved local plans cleared.'; }); }
    catch (_) { if (mounted) setState(() => reply = 'The plans could not be cleared. Please try again.'); }
  }
  Future<void> voice() async {
    if (listening) { await speech.stop(); if (mounted) setState(() => listening = false); return; }
    if (!await confirm('Use voice?', 'Your device may send speech to its speech service. Your words appear in the box first. Check them before choosing Add to plan. You can type instead.')) return;
    try {
      final ready = await speech.initialize(onStatus: (_) { if (mounted && !speech.isListening) setState(() => listening = false); }, onError: (_) { if (mounted) setState(() { listening = false; reply = 'Voice is unavailable. You can still type.'; }); });
      if (!ready) throw StateError('Voice unavailable');
      if (mounted) setState(() => listening = true);
      await speech.listen(onResult: (result) { if (mounted) setState(() => input.text = result.recognizedWords); });
    } catch (_) { if (mounted) setState(() { listening = false; reply = 'Voice could not start. You can still type.'; }); }
  }
  Future<void> openSite() async { try { final uri = Uri.parse(canonicalFaradWebsite); if (!await (widget.openWebsite?.call(uri) ?? launchUrl(uri, mode: LaunchMode.externalApplication))) throw StateError('No browser'); } catch (_) { if (mounted) setState(() => reply = 'Open farad.praetechnologies.online in your browser.'); } }
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Your journey plan')),
    body: SafeArea(child: Center(child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 900), child: FocusTraversalGroup(child: ListView(padding: const EdgeInsets.all(20), children: [
      Text('Start with a few words.', style: Theme.of(context).textTheme.headlineMedium), const SizedBox(height: 12),
      const Text('Prepare a ride, delivery or truck journey. This planner works without an account or internet. Farad is not arranging real rides or deliveries in this release. No transport operators or operating regions are verified.'), const SizedBox(height: 12),
      const Text('Use public places, such as a station or market. Leave out home addresses, passwords, card details and private health information.'), const SizedBox(height: 20),
      Semantics(liveRegion: true, child: Text(reply, style: Theme.of(context).textTheme.titleMedium)), const SizedBox(height: 16),
      TextField(controller: input, maxLength: 500, maxLines: 3, minLines: 2, textInputAction: TextInputAction.send, onSubmitted: (_) => send(), decoration: const InputDecoration(labelText: 'Tell Farad your plan', hintText: 'A delivery from Meiran market to Lekki market tomorrow', border: OutlineInputBorder())),
      Wrap(spacing: 12, runSpacing: 8, children: [FilledButton.icon(onPressed: send, icon: const Icon(Icons.arrow_forward), label: const Text('Add to plan')), if (kIsWeb || [TargetPlatform.android, TargetPlatform.iOS, TargetPlatform.macOS].contains(defaultTargetPlatform)) OutlinedButton.icon(onPressed: voice, icon: Icon(listening ? Icons.mic_off : Icons.mic), label: Text(listening ? 'Stop listening' : 'Use voice')), TextButton(onPressed: () => setState(() { plan = const JourneyPlan(); reply = 'Where would you like to start?'; input.clear(); }), child: const Text('New plan'))]), const SizedBox(height: 20),
      Card(child: Padding(padding: const EdgeInsets.all(18), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [Text(plan.kind, style: Theme.of(context).textTheme.titleLarge), const SizedBox(height: 10), Text('From: ${plan.pickup.isEmpty ? 'Add a starting place' : plan.pickup}'), Text('To: ${plan.destination.isEmpty ? 'Add a destination' : plan.destination}'), if (plan.when.isNotEmpty) Text('When: ${plan.when}'), const SizedBox(height: 12), const Text('This is a planning note. It does not provide road directions, a fare or a booking.'), const SizedBox(height: 12), Wrap(spacing: 12, runSpacing: 8, children: [OutlinedButton(onPressed: plan.complete ? save : null, child: const Text('Save on device')), OutlinedButton(onPressed: plan.complete ? () async { if (await confirm('Copy your plan?', 'The public place names will be copied to this device’s clipboard so you can share them yourself. No booking or message is sent.')) { await Clipboard.setData(ClipboardData(text: plan.summary)); if (mounted) setState(() => reply = 'Copied. You can share the plan yourself.'); } } : null, child: const Text('Copy plan'))])]))),
      const SizedBox(height: 20), Text('Saved on this device', style: Theme.of(context).textTheme.titleLarge), const SizedBox(height: 8),
      if (loading) const LinearProgressIndicator() else if (saved.isEmpty) const Text('No local plans saved.'),
      ...saved.asMap().entries.map((entry) => ListTile(contentPadding: EdgeInsets.zero, title: Text('${entry.value.pickup} to ${entry.value.destination}'), subtitle: Text('${entry.value.kind} · Planning only'), trailing: const Icon(Icons.chevron_right), onTap: () => setState(() { plan = entry.value; reply = 'Check this saved plan before using it.'; }))),
      if (saved.isNotEmpty) OutlinedButton(onPressed: clear, child: const Text('Clear local plans')),
      const Divider(height: 32), const Text('Need your Farad account? Open the official website in your browser when you are online. Sign in and complete any verification there. Saved local plans stay on this device; this app does not sign you in, upload your plans or reset your account allowance.'), TextButton(onPressed: openSite, child: const Text('Open Farad online')), const SelectableText('Support: support@praetechnologies.online'), const SizedBox(height: 24),
    ]))))));
}
