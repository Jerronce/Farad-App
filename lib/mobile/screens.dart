import 'dart:async';
import 'dart:convert';
import 'dart:math';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:speech_to_text/speech_to_text.dart';
import 'package:url_launcher/url_launcher.dart';
import 'config.dart';
import 'contracts.dart';
import 'location.dart';
import 'services.dart';
import 'driver_highlights.dart';
import '../journey/screen.dart';

class AccountGate extends StatefulWidget {
  final AppPreferences preferences;
  const AccountGate({super.key, required this.preferences});
  @override
  State<AccountGate> createState() => _AccountGateState();
}
class _AccountGateState extends State<AccountGate> {
  final account = AccountService();
  String role = 'user';
  // Firebase auth can emit before registration has saved its profile. The login
  // screen finishes that step before replacing itself with the workspace.
  bool ready = false;
  bool restoring = true;
  @override
  void initState() { super.initState(); restore(); }
  Future<void> restore() async {
    try { final user = account.auth.currentUser; if (user != null) { final p = await account.profile(user.uid, role); if (p != null) { role = p['role'] == 'driver' ? 'driver' : 'user'; ready = true; } } }
    catch (_) { /* Show login rather than guessing account permissions. */ }
    if (mounted) setState(() => restoring = false);
  }
  @override
  Widget build(BuildContext context) {
    if (restoring) return const Scaffold(body: Center(child: CircularProgressIndicator()));
    if (!ready) return LoginScreen(account: account, preferences: widget.preferences, onSignedIn: (value) => setState(() { role = value; ready = true; }));
    return Workspace(key: ValueKey('${account.auth.currentUser?.uid}:$role'), account: account, preferences: widget.preferences, role: role,
        onSignOut: () async { await account.auth.signOut(); if (mounted) setState(() => ready = false); });
  }
}

class JourneyArtwork extends StatelessWidget {
  final double height;
  final bool driver;
  const JourneyArtwork({super.key, this.height = 200, this.driver = false});
  @override
  Widget build(BuildContext context) => ClipRRect(borderRadius: BorderRadius.circular(26), child: Image.asset(driver ? 'assets/mobile/driver-welcome.jpg' : 'assets/mobile/journey.jpg', height: height, width: double.infinity, fit: BoxFit.cover,
      semanticLabel: driver ? 'Illustration of a driver beside a car. This is not a real Farad driver.' : 'Illustration of a car and a delivery van. Trips depend on approved drivers nearby.', errorBuilder: (_, __, ___) => SizedBox(height: height, child: const Center(child: Icon(Icons.route_rounded, size: 80)))));
}

class LoginScreen extends StatefulWidget {
  final AccountService account;
  final AppPreferences preferences;
  final ValueChanged<String> onSignedIn;
  const LoginScreen({super.key, required this.account, required this.preferences, required this.onSignedIn});
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}
class _LoginScreenState extends State<LoginScreen> {
  final form = GlobalKey<FormState>();
  final email = TextEditingController(), password = TextEditingController(), name = TextEditingController();
  bool driver = false, signup = false, reveal = false, busy = false;
  String? notice;
  String get role => driver ? 'driver' : 'user';
  @override
  void dispose() { email.dispose(); password.dispose(); name.dispose(); super.dispose(); }
  Future<void> run(Future<void> Function() action) async {
    if (busy) return; setState(() { busy = true; notice = null; });
    try { await action(); if (mounted) widget.onSignedIn(role); }
    catch (error) { if (mounted) setState(() => notice = friendlyError(error)); }
    finally { if (mounted) setState(() => busy = false); }
  }
  Future<void> resetPassword() async {
    final input = TextEditingController(text: email.text);
    final result = await showDialog<String>(context: context, builder: (context) => AlertDialog(title: const Text('Forgot your password?'),
      content: TextField(controller: input, keyboardType: TextInputType.emailAddress, autofillHints: const [AutofillHints.email], decoration: const InputDecoration(labelText: 'The email you used to join')),
      actions: [TextButton(onPressed: () => Navigator.pop(context), child: const Text('Back')), FilledButton(onPressed: () => Navigator.pop(context, input.text.trim()), child: const Text('Send reset link'))]));
    input.dispose(); if (result == null || result.isEmpty) return;
    try { await widget.account.reset(result); if (mounted) setState(() => notice = 'If this email has an account, we will send a reset link. Check your inbox and spam folder.'); }
    catch (_) { if (mounted) setState(() => notice = 'We could not send the request just now. Please try again.'); }
  }
  void phoneLogin() => showDialog<void>(context: context, builder: (context) => AlertDialog(title: const Text('Phone login'), content: const Text('Phone login is for existing customers and drivers only. Add your number in website Settings first. Phone login is not available yet. Please use Google or email for now.'), actions: [TextButton(onPressed: () => Navigator.pop(context), child: const Text('Back to sign in'))]));
  @override
  Widget build(BuildContext context) => Scaffold(body: SafeArea(child: Center(child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 1000), child: SingleChildScrollView(padding: const EdgeInsets.all(24), child: LayoutBuilder(builder: (context, size) {
    final intro = Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(children: [Image.asset('assets/icon/logo.png', width: 44, height: 44, semanticLabel: 'Farad'), const SizedBox(width: 10), Text('Farad', style: Theme.of(context).textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w800))]),
      const SizedBox(height: 26), Text('A few words.\nA better way there.', style: Theme.of(context).textTheme.headlineLarge?.copyWith(fontWeight: FontWeight.w800, height: 1.15)),
      const SizedBox(height: 14), const Text('Tell Farad where you want to go or what you need to move. You stay in control, one step at a time.'), const SizedBox(height: 12),
      Align(alignment: Alignment.centerLeft, child: PopupMenuButton<ThemeMode>(tooltip: 'Choose appearance', initialValue: widget.preferences.theme, onSelected: (value) => widget.preferences.save(appearance: value), itemBuilder: (_) => const [PopupMenuItem(value: ThemeMode.system, child: Text('Follow device')), PopupMenuItem(value: ThemeMode.light, child: Text('Light')), PopupMenuItem(value: ThemeMode.dark, child: Text('Dark'))], child: const Padding(padding: EdgeInsets.symmetric(vertical: 12), child: Row(mainAxisSize: MainAxisSize.min, children: [Icon(Icons.brightness_auto_outlined), SizedBox(width: 8), Flexible(child: Text('Light, dark or device'))])))),
      const SizedBox(height: 12), JourneyArtwork(driver: driver, height: size.maxWidth < 600 ? 160 : 220),
      if (driver) const Padding(padding: EdgeInsets.only(top: 6), child: Text('Illustration only. Not a real Farad driver.')),
      const SizedBox(height: 12), const Text('Plan a journey using public place names. This release does not arrange real rides or deliveries. No transport operators or operating regions are verified.'),
      const SizedBox(height: 12), OutlinedButton.icon(onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const JourneyPlanner())), icon: const Icon(Icons.edit_location_alt_outlined), label: const Text('Plan without signing in')),
    ]);
    final fields = Form(key: form, child: AutofillGroup(child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Wrap(spacing: 12, runSpacing: 12, children: [ChoiceChip(label: const Text('Customer'), selected: !driver, onSelected: busy ? null : (_) => setState(() => driver = false)), ChoiceChip(label: const Text('Driver'), selected: driver, onSelected: busy ? null : (_) => setState(() => driver = true))]),
      const SizedBox(height: 22), Text(signup ? 'Let’s get you started' : 'Welcome back', style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.bold)), const SizedBox(height: 8), Text(driver ? 'Joining as a driver is free. We need to check your details before you can receive trip requests.' : 'Sign in to see your trips and continue where you left off.'), const SizedBox(height: 20),
      if (MobileConfig.availableProviders.contains('google.com')) OutlinedButton.icon(onPressed: busy ? null : () => run(() => widget.account.social('google.com', role: role, signup: signup)), icon: const Icon(Icons.account_circle_outlined), label: const Text('Continue with Google')),
      if (MobileConfig.availableProviders.contains('apple.com')) Padding(padding: const EdgeInsets.only(top: 10), child: OutlinedButton.icon(onPressed: busy ? null : () => run(() => widget.account.social('apple.com', role: role, signup: signup)), icon: const Icon(Icons.apple), label: const Text('Continue with Apple'))),
      ...MobileConfig.availableProviders.where((provider) => !['google.com', 'apple.com'].contains(provider)).map((provider) => Padding(padding: const EdgeInsets.only(top: 10), child: OutlinedButton(onPressed: busy ? null : () => run(() => widget.account.social(provider, role: role, signup: signup)), child: Text('Continue with ${{'microsoft.com': 'Microsoft', 'github.com': 'GitHub', 'twitter.com': 'X', 'yahoo.com': 'Yahoo', 'facebook.com': 'Facebook', 'oidc.linkedin': 'LinkedIn'}[provider] ?? provider}')))),
      if (MobileConfig.desktopBrowserSignIn) OutlinedButton.icon(onPressed: () => launchUrl(Uri.parse(MobileConfig.website), mode: LaunchMode.externalApplication), icon: const Icon(Icons.open_in_browser), label: const Text('Open the Farad website')),
      const SizedBox(height: 16), const Center(child: Text('or use your email')), const SizedBox(height: 16),
      if (signup) Padding(padding: const EdgeInsets.only(bottom: 12), child: TextFormField(controller: name, decoration: const InputDecoration(labelText: 'Your name'), autofillHints: const [AutofillHints.name], validator: (v) => (v ?? '').trim().isEmpty ? 'Enter your name.' : null)),
      TextFormField(controller: email, keyboardType: TextInputType.emailAddress, autofillHints: const [AutofillHints.email], decoration: const InputDecoration(labelText: 'Email'), validator: (v) => (v ?? '').contains('@') ? null : 'Enter your email.'), const SizedBox(height: 12),
      TextFormField(controller: password, obscureText: !reveal, autofillHints: [signup ? AutofillHints.newPassword : AutofillHints.password], decoration: InputDecoration(labelText: 'Password', suffixIcon: IconButton(tooltip: reveal ? 'Hide password' : 'Show password', onPressed: () => setState(() => reveal = !reveal), icon: Icon(reveal ? Icons.visibility_off_outlined : Icons.visibility_outlined))), validator: (v) => (v ?? '').length >= (signup ? 8 : 6) ? null : 'Enter ${signup ? 'at least 8 characters' : 'your password'}.', onFieldSubmitted: (_) { if (!busy && form.currentState!.validate()) run(() => widget.account.email(email.text, password.text, role: role, signup: signup, name: name.text)); }),
      const SizedBox(height: 18), FilledButton(onPressed: busy ? null : () { if (form.currentState!.validate()) run(() => widget.account.email(email.text, password.text, role: role, signup: signup, name: name.text)); }, child: Text(busy ? 'One moment…' : signup ? 'Create account' : 'Sign in')),
      if (notice != null) Padding(padding: const EdgeInsets.symmetric(vertical: 12), child: Semantics(liveRegion: true, child: Text(notice!))),
      Wrap(alignment: WrapAlignment.center, children: [TextButton(onPressed: busy ? null : () => setState(() { signup = !signup; notice = null; }), child: Text(signup ? 'I already have an account' : 'Create an account')), TextButton(onPressed: busy ? null : resetPassword, child: const Text('Forgot password?')), if (!signup && MobileConfig.phoneLoginEnabled) TextButton(onPressed: phoneLogin, child: const Text('Phone login'))]),
      const Text('No phone number is needed to create an account. You can add one later in Settings.'), TextButton(onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const DriverHighlightsPage())), child: const Text('Meet the drivers')),
    ])));
    return size.maxWidth >= 800 ? Row(crossAxisAlignment: CrossAxisAlignment.start, children: [Expanded(child: intro), const SizedBox(width: 48), Expanded(child: fields)]) : Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [intro, const SizedBox(height: 30), fields]);
  }))))));
}

class Workspace extends StatefulWidget {
  final AccountService account;
  final AppPreferences preferences;
  final String role;
  final FaradApi? api;
  final Future<void> Function() onSignOut;
  const Workspace({super.key, required this.account, required this.preferences, required this.role, required this.onSignOut, this.api});
  @override
  State<Workspace> createState() => _WorkspaceState();
}
class _WorkspaceState extends State<Workspace> with WidgetsBindingObserver {
  late final FaradApi api;
  final prompt = TextEditingController(), phone = TextEditingController(), profileName = TextEditingController(), profileEmail = TextEditingController(), speech = SpeechToText();
  final lines = <ChatLine>[];
  List<Map<String, dynamic>> trips = [], quotes = [];
  Map<String, dynamic> intent = {}, account = {};
  Allowance? allowance;
  String answerTo = '', status = '';
  bool busy = false, landmarks = false, listening = false;
  bool aiConsent = false;
  bool roleVerified = false;
  int selected = 0;
  late final TripLocation location;
  String? sharingTrip;
  final driverDraft = <String, dynamic>{};
  int onboardingStep = -1;
  final bookingAttempts = <String, String>{};
  late final Future<Map<String, dynamic>> plans;
  StreamSubscription<User?>? session;
  bool sessionEnded = false;
  static const driverQuestions = [
    ['fullName', 'What name should appear on your driver profile?'],
    ['phone', 'What contact phone number should customers use? Include + and your country code.'],
    ['country', 'Which country will you drive in?'],
    ['serviceCities', 'Which cities would you like to drive in?'],
    ['vehicleType', 'Is your vehicle a car, SUV or truck?'],
    ['brandModel', 'What car or truck do you drive? For example, Toyota Corolla.'],
    ['modelYear', 'What year was it made?'],
    ['baseFeeUsd', 'How much do you charge to start a trip, in US dollars?'],
    ['perKmUsd', 'How much do you charge for each kilometre, in US dollars?'],
  ];
  bool get driver => widget.role == 'driver';
  @override
  void initState() {
    super.initState(); WidgetsBinding.instance.addObserver(this); api = widget.api ?? FaradApi(); location = TripLocation(api);
    final initialUid = widget.account.auth.currentUser?.uid;
    session = widget.account.auth.authStateChanges().listen((current) {
      if (!mounted || sessionEnded || current?.uid == initialUid) return;
      setState(() { sessionEnded = true; lines.clear(); trips.clear(); quotes.clear(); }); location.stop(); speech.cancel();
      widget.onSignOut();
    });
    plans = rootBundle.loadString('functions/logistics/plans.json').then((value) => Map<String, dynamic>.from(jsonDecode(value) as Map)); lines.add(ChatLine(driver ? 'Hi. I can help you set up your vehicle, check assigned trips or change your availability. What would you like to do?' : 'Hi. Where would you like to go, or what do you need to move? We can work through the details together.')); refresh();
  }
  @override
  void dispose() { WidgetsBinding.instance.removeObserver(this); session?.cancel(); location.stop(); speech.cancel(); api.close(); prompt.dispose(); phone.dispose(); profileName.dispose(); profileEmail.dispose(); super.dispose(); }
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) { if (state != AppLifecycleState.resumed) { speech.cancel(); location.stop(); if (mounted) setState(() { listening = false; sharingTrip = null; }); } }
  Future<void> refresh() async {
    try {
      final uid = widget.account.auth.currentUser?.uid;
      if (uid == null) throw const FaradFailure('Sign in again.');
      final profile = await widget.account.profile(uid, widget.role);
      if (profile == null || (driver && profile['role'] != 'driver')) throw const FaradFailure('Sign in with a driver account to use this screen. A customer account cannot receive trip requests.');
      final result = await api.request('/subscription');
      final records = await api.request('/bookings');
      if (!mounted || sessionEnded || !api.sessionValid) return;
      setState(() { account = profile; roleVerified = true; phone.text = account['phone'] as String? ?? ''; profileName.text = account['fullName'] as String? ?? widget.account.auth.currentUser?.displayName ?? ''; profileEmail.text = widget.account.auth.currentUser?.email ?? ''; allowance = Allowance(result); trips = _rows(records['bookings']); status = ''; });
      if (sharingTrip != null && !trips.any((trip) => trip['id'] == sharingTrip && ['confirmed', 'en_route', 'arrived', 'in_transit'].contains(trip['status']))) { await location.stop(); if (mounted) setState(() => sharingTrip = null); }
    } catch (e) { if (mounted) setState(() => status = friendlyError(e)); }
  }
  List<Map<String, dynamic>> _rows(dynamic value) => value is List ? value.whereType<Map>().map((v) => Map<String, dynamic>.from(v)).toList() : [];
  Future<void> safe(Future<void> Function() action) async {
    if (busy || !mounted || sessionEnded || !roleVerified) return; setState(() { busy = true; status = ''; });
    try { await action(); if (widget.preferences.sounds) await SystemSound.play(SystemSoundType.click); }
    catch (e) { if (mounted) setState(() => status = friendlyError(e)); }
    finally { if (mounted) setState(() => busy = false); }
  }
  void say(String text) { if (mounted && !sessionEnded && api.sessionValid) setState(() => lines.add(ChatLine(plainReply(text)))); }
  Future<bool> confirm(String title, String message) async => await showDialog<bool>(context: context, builder: (context) => AlertDialog(title: Text(title), content: Text(message), actions: [TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Go back')), FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Confirm'))])) ?? false;
  Future<void> send() async {
    final text = prompt.text.trim(); if (text.isEmpty || text.length > 2000 || busy) return;
    final needsAi = !driver && !RegExp(r'\b(track|status|my trips|assigned|jobs)\b').hasMatch(text.toLowerCase());
    if (needsAi && !aiConsent) {
      if (!await confirm('Before we plan your trip', 'Farad sends your message and place names to a computer service that helps understand what you need. It is not a person. Do not share passwords, card details or private health information. You can go back and still use Trips and Settings.')) return;
      if (!mounted || sessionEnded) return;
      aiConsent = true;
    }
    prompt.clear(); setState(() => lines.add(ChatLine(text, fromUser: true)));
    await safe(() async {
      final lower = text.toLowerCase();
      if (driver && onboardingStep >= 0) { await driverAnswer(text); return; }
      if (RegExp(r'\b(track|status|my trips|assigned|jobs)\b').hasMatch(lower)) { await refresh(); setState(() => selected = 1); say(trips.isEmpty ? 'You have no trips to show right now.' : 'Your trips are in Trips. Open the one you want to review.'); return; }
      if (driver) {
        if (RegExp(r'\b(available|offline|unavailable)\b').hasMatch(lower)) {
          final available = !RegExp(r'\b(offline|unavailable|not available)\b').hasMatch(lower);
          if (await confirm(available ? 'Receive new requests?' : 'Stop receiving new requests?', 'Your existing trips will stay unchanged.')) { await api.request('/drivers/availability', {'available': available}); say(available ? 'You are now available for new requests.' : 'You are unavailable for new requests.'); await refresh(); }
          return;
        }
        if (RegExp(r'\b(accept|reject|cancel|start|arrived|complete)\b').hasMatch(lower)) { await refresh(); setState(() => selected = 1); say('Choose the assigned trip in Trips. I’ll show the details before you confirm a change.'); return; }
        if (RegExp(r'\b(profile|vehicle|register|setup)\b').hasMatch(lower)) { driverDraft.clear(); onboardingStep = 0; say('Let’s prepare your vehicle profile. You can type cancel at any time. ${driverQuestions.first[1]}'); return; }
        say('I can show assigned trips, help with vehicle setup or change your availability. Try “show my trips” or “make me available”.'); return;
      }
      final result = await api.request('/intent', {'message': text, 'previous': intent, if (answerTo.isNotEmpty) 'answerTo': answerTo});
      if (result['intent'] is! Map) throw const FaradFailure('Farad could not read the proposed trip. Nothing has been booked.');
      intent = Map<String, dynamic>.from(result['intent'] as Map);
      final missing = _rows(result['missing']); answerTo = missing.isEmpty ? '' : missing.first['field'] as String? ?? '';
      quotes = []; landmarks = false;
      say(missing.isEmpty ? 'Here’s what I understood. Check the details below. When you’re ready, I can look for available drivers. Nothing has been booked.' : missing.first['question'] as String? ?? 'What else should I know about the trip?');
      final resultAllowance = await api.request('/subscription'); if (mounted) setState(() => allowance = Allowance(resultAllowance));
    });
  }
  Future<void> driverAnswer(String text) async {
    if (text.toLowerCase().trim() == 'cancel') { onboardingStep = -1; driverDraft.clear(); say('That’s fine. Your saved profile is unchanged.'); return; }
    final key = driverQuestions[onboardingStep][0]; dynamic value = text.trim();
    if (key == 'phone') value = internationalPhone(text);
    if (key == 'country') {
      final data = jsonDecode(await rootBundle.loadString('functions/logistics/countries.json')) as Map;
      final aliases = data['aliases'] as Map; value = aliases[text.toLowerCase().trim()] ?? text.toUpperCase().trim();
      if (!(data['codes'] as List).contains(value)) { say('Which country is that? Please enter its full name.'); return; }
    }
    if (key == 'vehicleType') { value = text.toLowerCase().trim(); if (!['car', 'suv', 'truck'].contains(value)) { say('Is that a car, SUV or truck?'); return; } }
    if (key == 'modelYear') { value = int.tryParse(text); if (value == null || value < 2020 || value > DateTime.now().year + 1) { say('Please enter a model year from 2020 to ${DateTime.now().year + 1}.'); return; } }
    if (['baseFeeUsd', 'perKmUsd'].contains(key)) { value = double.tryParse(text.replaceAll(RegExp(r'[$,]'), '').trim()); if (value == null || value <= 0 || value > 1000000) { say('Enter an amount greater than zero, in US dollars.'); return; } }
    if (value is String && (value.isEmpty || value.length > 300)) { say('Please keep that detail between 1 and 300 characters.'); return; }
    driverDraft[key] = value; onboardingStep++;
    if (onboardingStep < driverQuestions.length) { say(driverQuestions[onboardingStep][1]); return; }
    onboardingStep = -1;
    final approved = await confirm('Send your vehicle profile for review?', '${driverDraft['fullName']} · ${driverDraft['brandModel']} (${driverDraft['modelYear']}) · ${driverDraft['vehicleType']} in ${driverDraft['serviceCities']}, ${driverDraft['country']}. Your starting fare: USD ${driverDraft['baseFeeUsd']}, plus USD ${driverDraft['perKmUsd']} per kilometre. We need to check who you are, your driving licence, your vehicle and where you can work. You cannot receive trip requests until we approve your details.');
    if (!approved) { say('Nothing was sent. Your saved profile is unchanged.'); return; }
    await api.request('/drivers/profile', {...driverDraft, 'countryCode': '', 'vehicleImagePath': ''}); driverDraft.clear(); say('Your vehicle profile has been sent for review. You are not available for trip requests until it is approved.'); await refresh();
  }
  Future<void> findDrivers() => safe(() async {
    if (!landmarks) throw const FaradFailure('Please use public places, such as a market or station, for both ends of the trip.');
    final result = await api.request('/quotes', {'intent': {...intent, 'publicLandmarksConfirmed': true}});
    quotes = _rows(result['quotes']); say(quotes.isEmpty ? 'There are no verified available drivers for this request right now. No booking was made.' : 'These are the available estimates. Choose one to review before sending a request.');
  });
  Future<void> book(Map<String, dynamic> quote) async {
    if (!MobileConfig.liveTransportationEnabled) {
      setState(() => status = 'Farad currently helps you plan. Real rides and deliveries are not available. No request was sent.');
      return;
    }
    final amount = (quote['amountCents'] as num?)?.toDouble();
    if (amount == null || quote['currency'] != 'USD') { setState(() => status = 'This estimate could not be read. Please search again.'); return; }
    if (!await confirm('Send this trip request?', '${intent['pickup']} to ${intent['destination']}. Estimated USD ${(amount / 100).toStringAsFixed(2)}. A request becomes confirmed only when the assigned driver accepts.')) return;
    // Reuse the same idempotency key after a lost response. A retry cannot fund
    // or create a second request for the same reviewed estimate.
    final key = bookingAttempts.putIfAbsent(quote['quoteId'] as String, () => base64UrlEncode(List<int>.generate(24, (_) => Random.secure().nextInt(256))).replaceAll('=', ''));
    await safe(() async { final result = await api.request('/bookings', {'quoteId': quote['quoteId'], 'approvalToken': quote['approvalToken'], 'idempotencyKey': key, 'approved': true});
      say(bookingReply(result['status'] as String)); quotes = []; await refresh(); setState(() => selected = 1); });
  }
  Future<void> shareLocation(Map<String, dynamic> trip) async {
    final id = trip['id'] as String;
    if (sharingTrip == id) { await location.stop(); if (mounted) setState(() { sharingTrip = null; status = 'Location sharing is off.'; }); return; }
    if (!await confirm('Share your location for this trip?', 'Only the customer and driver on this trip can see your location. Sharing stops when you leave or close Farad, or choose Stop. Your phone will ask if you want to allow it.')) return;
    await safe(() async { await location.start(id, (message) { if (mounted) setState(() { status = message; if (!location.active) sharingTrip = null; }); }); if (mounted) setState(() => sharingTrip = location.active ? id : null); });
  }
  Future<void> changeTrip(Map<String, dynamic> trip, String action) async {
    if (!await confirm('Update this trip?', '${tripActionLabel(action)}? The other person on this trip will see the update.')) return;
    await safe(() async { await api.request(bookingPath(trip['id'] as String, action), {}); await refresh(); });
  }
  Future<void> useVoice() async {
    if (listening) { await speech.stop(); if (mounted) setState(() => listening = false); return; }
    final available = await speech.initialize(onStatus: (value) { if (mounted && value != 'listening') setState(() => listening = false); }, onError: (_) { if (mounted) setState(() { listening = false; status = 'Voice could not start. You can still type.'; }); });
    if (!available) { if (mounted) setState(() => status = 'Voice is unavailable on this device. You can still type.'); return; }
    if (mounted) setState(() => listening = true);
    await speech.listen(onResult: (result) { if (mounted) setState(() { prompt.text = result.recognizedWords; prompt.selection = TextSelection.collapsed(offset: prompt.text.length); }); });
    // Voice fills the draft only. It never sends, accepts a trip or buys anything.
  }
  Widget section(String title, Widget child) => Card(elevation: 0, margin: const EdgeInsets.only(bottom: 16), child: Padding(padding: const EdgeInsets.all(20), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [Text(title, style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold)), const SizedBox(height: 14), child])));
  Widget conversation() => ListView(padding: const EdgeInsets.all(20), children: [
    const JourneyArtwork(height: 160), const SizedBox(height: 20), Text(driver ? 'Your day. Your next move.' : 'Where shall we go?', style: Theme.of(context).textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w800)), const SizedBox(height: 8), const Text('Tell Farad in your own words. You review every important action.'), const SizedBox(height: 20),
    ...lines.map((line) => Align(alignment: line.fromUser ? Alignment.centerRight : Alignment.centerLeft, child: Container(constraints: const BoxConstraints(maxWidth: 620), margin: const EdgeInsets.only(bottom: 12), padding: const EdgeInsets.all(18), decoration: BoxDecoration(color: line.fromUser ? Theme.of(context).colorScheme.primaryContainer : Theme.of(context).colorScheme.surface, borderRadius: BorderRadius.circular(20)), child: Semantics(liveRegion: !line.fromUser, child: Text(line.text, style: const TextStyle(height: 1.55)))))),
    if (!driver && intent.isNotEmpty) section('Your trip, as I understood it', Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      ...['pickup', 'destination', 'departureDate', 'departureWindow', 'vehicleType', 'cargo', 'country', 'timeZone'].where((key) => intent[key] != null && intent[key].toString().isNotEmpty).map((key) => Padding(padding: const EdgeInsets.only(bottom: 8), child: Text('${{'pickup': 'From', 'destination': 'To', 'departureDate': 'Date', 'departureWindow': 'Time', 'vehicleType': 'Vehicle', 'cargo': 'What you are moving', 'country': 'Country', 'timeZone': 'Local time zone'}[key] ?? 'Trip detail'}: ${intent[key]}'))),
      if (answerTo.isEmpty) ...[CheckboxListTile(contentPadding: EdgeInsets.zero, value: landmarks, onChanged: busy ? null : (v) => setState(() => landmarks = v ?? false), title: const Text('Both places are open to the public'), subtitle: const Text('Use places such as a market, station or school. Their names are sent to our map service to find them on a map. Do not enter a private home address or your exact location.')), FilledButton(onPressed: busy || !landmarks ? null : findDrivers, child: const Text('Find available drivers'))],
    ])),
    ...quotes.map((q) => section('Driver estimate', Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [Text('${(q['driver'] as Map?)?['fullName'] ?? 'Available driver'}'), Text(q['amountCents'] is num ? 'Estimated USD ${((q['amountCents'] as num) / 100).toStringAsFixed(2)}' : 'Estimate unavailable'), const Text('The distance is only a rough guide. The actual road trip may be longer. No booking has been made.'), OutlinedButton(onPressed: busy ? null : () => book(q), child: const Text('Review this request'))]))),
    Wrap(spacing: 8, runSpacing: 8, children: (driver ? ['Show my trips', 'Make me available', 'Help with my vehicle profile'] : ['I need a ride', 'I want to send a parcel', 'Show my trips']).map((text) => ActionChip(label: Text(text), onPressed: () { prompt.text = text; })).toList()),
    const SizedBox(height: 20), TextField(controller: prompt, minLines: 2, maxLines: 5, maxLength: 2000, decoration: InputDecoration(labelText: driver ? 'What would you like to do?' : 'Tell Farad what you need', hintText: driver ? 'Show my assigned trips…' : 'I need a ride from… to…')), const SizedBox(height: 8),
    Wrap(alignment: WrapAlignment.spaceBetween, spacing: 12, runSpacing: 12, children: [OutlinedButton.icon(onPressed: busy ? null : useVoice, icon: Icon(listening ? Icons.mic_off : Icons.mic_none), label: Text(listening ? 'Stop listening' : 'Use voice')), FilledButton.icon(onPressed: busy ? null : send, icon: const Icon(Icons.arrow_upward_rounded), label: Text(busy ? 'One moment…' : 'Send'))]),
    const SizedBox(height: 12), const Text('A computer service helps Farad understand messages. Do not share passwords, card details or private health information. If you use voice, your phone may send what you say to its speech service. Your words appear in the box first. Check them before you tap Send.'),
  ]);
  Widget tripList() => RefreshIndicator(onRefresh: refresh, child: ListView(padding: const EdgeInsets.all(20), physics: const AlwaysScrollableScrollPhysics(), children: [Text(driver ? 'Assigned trips' : 'Your trips', style: Theme.of(context).textTheme.headlineMedium), const SizedBox(height: 16), OutlinedButton.icon(onPressed: busy ? null : refresh, icon: const Icon(Icons.refresh), label: const Text('Refresh trips')), if (trips.isEmpty) section('Nothing here yet', const Text('Trip requests will appear here. A request is not confirmed until the assigned driver accepts.')),
    ...trips.map((trip) { final status = trip['status'] as String? ?? 'unknown'; final data = trip['intent'] is Map ? trip['intent'] as Map : <String, dynamic>{};
      final actions = driver ? (status == 'awaiting_driver_response' ? ['accept', 'reject'] : status == 'confirmed' ? ['en_route'] : status == 'en_route' ? ['arrived'] : status == 'arrived' ? ['in_transit'] : status == 'in_transit' ? ['completed'] : <String>[]) : (['awaiting_driver_response', 'confirmed'].contains(status) ? ['cancel'] : <String>[]);
      return section(tripStatusLabel(status), Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [Text('${data['pickup'] ?? 'Pickup'} → ${data['destination'] ?? 'Destination'}'), if (trip['simulationOnly'] == true) const Text('Practice trip only. No travel or payment is due.'), Text('Trip reference: ${trip['id'] ?? 'Unavailable'}'), if (trip['tracking'] is Map) Text(trackingLabel(trip['tracking'] as Map)), if (driver && ['confirmed', 'en_route', 'arrived', 'in_transit'].contains(status)) OutlinedButton(onPressed: busy ? null : () => shareLocation(trip), child: Text(sharingTrip == trip['id'] ? 'Stop sharing location' : 'Share trip location')), Wrap(spacing: 8, children: actions.map((action) => OutlinedButton(onPressed: busy ? null : () => changeTrip(trip, action), child: Text(tripActionLabel(action)))).toList())])); }),
  ]));
  Future<void> requestDeletion() => safe(() async {
    if (!await confirm('Request Farad account deletion?', 'This sends a request to delete your Farad account and its personal information. It is reviewed before deletion. It does not erase your shared sign-in, other Prae accounts or payment records. Sign out and sign in again first if asked. No deletion is complete when you send this request.')) return;
    await widget.account.auth.currentUser?.getIdToken(true);
    final receipt = await api.request('/account/deletion', {'scope': 'farad', 'confirmation': 'DELETE FARAD'});
    if (mounted) setState(() => status = receipt['status'] == 'pending_review' ? 'Your Farad deletion request is saved for review. Deletion is not complete. Contact support for updates.' : 'Your request status is available. Contact support for details.');
  });
  Widget settings() => ListView(padding: const EdgeInsets.all(20), children: [
    const Text('Journey planning only. No live rides or deliveries are available in this release.'), const SizedBox(height: 12), Text('Your space', style: Theme.of(context).textTheme.headlineMedium), const SizedBox(height: 16),
    section('Appearance', Column(children: [DropdownButtonFormField<ThemeMode>(initialValue: widget.preferences.theme, decoration: const InputDecoration(labelText: 'Theme'), items: ThemeMode.values.map((v) => DropdownMenuItem(value: v, child: Text(v.name == 'system' ? 'Follow device' : v.name == 'dark' ? 'Dark' : 'Light'))).toList(), onChanged: (v) { if (v != null) widget.preferences.save(appearance: v); }), SwitchListTile(contentPadding: EdgeInsets.zero, title: const Text('Gentle sounds'), subtitle: const Text('Off by default. Respects your device volume.'), value: widget.preferences.sounds, onChanged: (v) => widget.preferences.save(sound: v)), SwitchListTile(contentPadding: EdgeInsets.zero, title: const Text('Larger buttons'), subtitle: const Text('More room to tap or select things.'), value: widget.preferences.spacious, onChanged: (v) => widget.preferences.save(largeControls: v))])),
    section('Your details', Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [TextField(controller: profileName, maxLength: 70, decoration: const InputDecoration(labelText: 'Your name')), TextField(controller: profileEmail, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Your email')), const Text('We will ask you to verify a new email. Your trips and plan stay with you.'), OutlinedButton(onPressed: busy ? null : () => safe(() async { final message = await widget.account.saveDetails(profileName.text, profileEmail.text, widget.role); if (mounted) setState(() => status = message); }), child: const Text('Save account details'))])),
    OutlinedButton(onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const DriverHighlightsPage())), child: const Text('Meet the drivers')),
    if (driver) section('Driver highlights', Column(children: [const Text('You can choose to show your name, Google profile picture and completed-trip count publicly. Practice trips never count.'), OutlinedButton(onPressed: busy ? null : () => safe(() async { final enabled = (account['publicProfile'] as Map?)?['enabled'] != true; if (!await confirm(enabled ? 'Share your driver highlights?' : 'Hide your driver highlights?', enabled ? 'Your name, Google profile picture if available and completed-trip count will be public. You can turn this off here.' : 'Your highlights will no longer appear on the public list.')) return; await api.request('/drivers/public-profile', {'enabled': enabled, 'showPhoto': enabled}); await refresh(); }), child: Text((account['publicProfile'] as Map?)?['enabled'] == true ? 'Hide my highlights' : 'Share my highlights'))])),
    section('Contact number', Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [TextField(controller: phone, keyboardType: TextInputType.phone, autofillHints: const [AutofillHints.telephoneNumber], decoration: const InputDecoration(labelText: 'Phone with country code', hintText: '+234…')), const SizedBox(height: 12), const Text('Optional. This is a contact number only. You cannot use it to sign in yet.'), OutlinedButton(onPressed: busy ? null : () => safe(() async { await widget.account.savePhone(phone.text, widget.role); if (mounted) setState(() => status = 'Contact number saved. Your account and plan are unchanged.'); }), child: const Text('Save contact number'))])),
    section('Sign-in methods', Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      const Text('Add another way to sign in to the same account. Your trips and plan will stay with you. More options will appear when they are ready.'),
      ...MobileConfig.availableProviders.map((provider) => OutlinedButton(onPressed: busy || (widget.account.auth.currentUser?.providerData.any((entry) => entry.providerId == provider) ?? true) ? null : () => safe(() async { await widget.account.social(provider, role: widget.role, link: true); if (mounted) setState(() => status = 'Sign-in method connected to your existing account.'); }), child: Text('Connect ${provider == 'google.com' ? 'Google' : provider == 'apple.com' ? 'Apple' : provider}'))),
    ])),
    section('Your plan', Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [Text(allowance == null ? 'Your balance could not be loaded.' : '${allowance!.planId == 'free' ? 'Free starter use' : allowance!.planId == 'ecosystem_pass' ? 'Prae Ecosystem Pass' : 'Farad Premium'} · ${planStatusLabel(allowance!.status)}'), if (allowance != null) ...{'aiCommands': 'Messages', 'driverSearches': 'Driver searches', 'dispatches': 'Trip requests'}.entries.map((e) => Text('${e.value} remaining: ${allowance!.left(e.key)?.toString() ?? 'Unavailable'}')), const SizedBox(height: 12), const Text('Your plan and any extra messages or requests stay with you. Free use is given once and does not renew. Paid plan limits renew each month. Plan purchases are not available in this app. Trip fares are paid separately.')])),
    if (widget.account.auth.currentUser?.emailVerified != true) OutlinedButton(onPressed: () => safe(() async { await widget.account.auth.currentUser?.sendEmailVerification(); if (mounted) setState(() => status = 'Check your email to verify your account.'); }), child: const Text('Send verification email')),
    if (!driver) section('Existing monthly plans', FutureBuilder<Map<String, dynamic>>(future: plans, builder: (context, snapshot) {
      if (!snapshot.hasData) return const Text('Plan details are unavailable. Your existing subscription is unchanged.');
      return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        ...['farad_enterprise', 'ecosystem_pass'].map((key) { final plan = snapshot.data![key] as Map; return Padding(padding: const EdgeInsets.only(bottom: 10), child: Text('${key == 'ecosystem_pass' ? 'Prae Ecosystem Pass' : 'Farad Premium'} · USD ${plan['priceUsd']} per month')); }),
        const Text('If you already have one of these plans, you can use it here. Plan purchases are not available in this app.'),
      ]);
    })),
    section('A little more space', Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [const Text('With a compatible VR headset, you can open Farad in a view around you. You still use your own account and check requests before sending them. This feature still needs testing on a headset.'), OutlinedButton(onPressed: () => launchUrl(Uri.parse('${MobileConfig.website}/?xr=1#home'), mode: LaunchMode.externalApplication), child: const Text('Open headset view'))])),
    section('Privacy and help', Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [const Text('Do not share card details, passwords or identity documents in chat. You choose whether to use your location or voice. Location sharing stops when you leave or close Farad. The headset view opens separately in your browser.'), TextButton(onPressed: () => launchUrl(Uri.parse('${MobileConfig.website}/#policies'), mode: LaunchMode.externalApplication), child: const Text('Privacy policy')), TextButton(onPressed: () => launchUrl(Uri.parse('${MobileConfig.website}/#policies'), mode: LaunchMode.externalApplication), child: const Text('Terms')), TextButton(onPressed: () => launchUrl(Uri(scheme: 'mailto', path: MobileConfig.support, queryParameters: {'subject': 'Farad account support'})), child: const Text('Contact support'))])),
    section('Account deletion', Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [const Text('Ask us to delete your Farad account and personal information. We review the request and explain any records that must be kept. Other Prae accounts and shared sign-in are not erased here.'), OutlinedButton(onPressed: busy ? null : requestDeletion, child: const Text('Request Farad account deletion')), TextButton(onPressed: () => launchUrl(Uri.parse(MobileConfig.website).resolve('/account-deletion.html'), mode: LaunchMode.externalApplication), child: const Text('How deletion works'))])),
    OutlinedButton(onPressed: () async { if (await confirm('Sign out?', 'Your trips, plan and account will stay saved.')) { await location.stop(); await speech.cancel(); await widget.onSignOut(); } }, child: const Text('Sign out')),
  ]);
  @override
  Widget build(BuildContext context) {
    if (sessionEnded) return const Scaffold(body: Center(child: Text('Your account changed. Please sign in again.')));
    if (!roleVerified) return Scaffold(body: SafeArea(child: Center(child: Padding(padding: const EdgeInsets.all(24), child: Column(mainAxisSize: MainAxisSize.min, children: [Text(status.isEmpty ? 'Checking your account…' : status), TextButton(onPressed: refresh, child: const Text('Try again')), TextButton(onPressed: widget.onSignOut, child: const Text('Back to sign in'))])))));
    final pages = [conversation, tripList, settings];
    return Scaffold(appBar: AppBar(title: Row(children: [Image.asset('assets/icon/logo.png', height: 34, semanticLabel: 'Farad'), const SizedBox(width: 10), Expanded(child: Text(driver ? 'Farad · Driver' : 'Farad', overflow: TextOverflow.ellipsis))]), actions: [IconButton(tooltip: 'Refresh account', onPressed: busy ? null : refresh, icon: const Icon(Icons.refresh))]),
      body: SafeArea(child: Column(children: [if (status.isNotEmpty) MaterialBanner(content: Semantics(liveRegion: true, child: Text(status)), actions: [TextButton(onPressed: () => setState(() => status = ''), child: const Text('Dismiss'))]), Expanded(child: LayoutBuilder(builder: (context, size) => Row(children: [if (size.maxWidth >= 840) NavigationRail(selectedIndex: selected, onDestinationSelected: (v) { speech.stop(); setState(() { selected = v; listening = false; }); }, labelType: NavigationRailLabelType.all, destinations: const [NavigationRailDestination(icon: Icon(Icons.chat_bubble_outline), label: Text('Talk')), NavigationRailDestination(icon: Icon(Icons.route), label: Text('Trips')), NavigationRailDestination(icon: Icon(Icons.tune), label: Text('Settings'))]), Expanded(child: Center(child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 850), child: pages[selected]()))) ])))])),
      bottomNavigationBar: MediaQuery.sizeOf(context).width < 840 ? NavigationBar(selectedIndex: selected, onDestinationSelected: (v) { speech.stop(); setState(() { selected = v; listening = false; }); }, destinations: const [NavigationDestination(icon: Icon(Icons.chat_bubble_outline), label: 'Talk'), NavigationDestination(icon: Icon(Icons.route), label: 'Trips'), NavigationDestination(icon: Icon(Icons.tune), label: 'Settings')]) : null);
  }
}
