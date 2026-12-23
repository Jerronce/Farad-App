import 'dart:async';
import 'dart:convert';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'config.dart';
import 'contracts.dart';

class AppPreferences extends ChangeNotifier {
  ThemeMode theme = ThemeMode.system;
  bool sounds = false;
  bool spacious = false;
  Future<void> load() async {
    try {
    final saved = await SharedPreferences.getInstance();
    theme = ThemeMode.values.firstWhere((v) => v.name == saved.getString('farad_theme'), orElse: () => ThemeMode.system);
    sounds = saved.getBool('farad_sounds') ?? false;
    spacious = saved.getBool('farad_spacious') ?? false;
    notifyListeners();
    } catch (_) {
      // Preferences must never prevent the app from opening on limited storage.
      theme = ThemeMode.system; sounds = false; spacious = false; notifyListeners();
    }
  }
  Future<void> save({ThemeMode? appearance, bool? sound, bool? largeControls}) async {
    theme = appearance ?? theme; sounds = sound ?? sounds; spacious = largeControls ?? spacious;
    notifyListeners();
    try {
      final saved = await SharedPreferences.getInstance();
      await saved.setString('farad_theme', theme.name);
      await saved.setBool('farad_sounds', sounds);
      await saved.setBool('farad_spacious', spacious);
    } catch (_) { /* Keep the selected appearance usable if storage is full. */ }
  }
}

class AccountService {
  final FirebaseAuth auth;
  final FirebaseFirestore db;
  Future<void>? _googleInitialization;
  AccountService({FirebaseAuth? auth, FirebaseFirestore? db})
      : auth = auth ?? FirebaseAuth.instance, db = db ?? FirebaseFirestore.instance;
  Future<Map<String, dynamic>?> profile(String uid, String role) async {
    if (auth.currentUser?.uid != uid) throw const FaradFailure('Sign in again to open your account.');
    for (final table in role == 'driver' ? ['drivers'] : ['users', 'drivers']) {
      final record = await db.collection(table).doc(uid).get().timeout(const Duration(seconds: 15));
      if (record.exists) return {...record.data()!, 'collection': table, 'role': table == 'drivers' ? 'driver' : 'user'};
    }
    return null;
  }
  Future<void> ensureProfile(User user, {required String role, required bool signup, String name = ''}) async {
    final table = role == 'driver' ? 'drivers' : 'users';
    final ref = db.collection(table).doc(user.uid);
    // Existing records are never replaced: preserving UIDs preserves entitlements.
    if ((await ref.get()).exists) return;
    if (!signup) {
      await auth.signOut();
      throw FaradFailure(role == 'driver' ? 'Create a driver account first. Your customer account does not grant driver access.' : 'Create your Farad account first, then sign in.');
    }
    if (user.email == null || user.email!.isEmpty) {
      await auth.signOut();
      throw const FaradFailure('This sign-in did not share an email. Please use your existing sign-in method.');
    }
    final base = <String, dynamic>{'uid': user.uid, 'role': role, 'fullName': name.isNotEmpty ? name : user.displayName ?? '', 'email': user.email, 'emailLower': user.email!.toLowerCase(), 'phone': '', 'createdAt': FieldValue.serverTimestamp(), 'updatedAt': FieldValue.serverTimestamp()};
    if (role == 'driver') {
      base.addAll({'status': 'pending_profile', 'verification': {'state': 'not_started', 'approved': false}, 'pricing': {'currency': 'USD', 'baseFeeUsd': 0, 'perKmUsd': 0}, 'contact': {'phone': '', 'countryCode': '', 'country': ''}});
    } else {
      base.addAll({'subscription_status': 'inactive', 'premium_access': {'farad': false, 'praehire': false}});
    }
    // Transaction also protects against a retry overwriting an existing record.
    await db.runTransaction((tx) async { if (!(await tx.get(ref)).exists) tx.set(ref, base); });
  }
  Future<void> email(String email, String password, {required String role, bool signup = false, String name = ''}) async {
    final result = signup ? await auth.createUserWithEmailAndPassword(email: email.trim(), password: password) : await auth.signInWithEmailAndPassword(email: email.trim(), password: password);
    final user = result.user!;
    await ensureProfile(user, role: role, signup: signup, name: name.trim());
    if (signup) { await user.updateDisplayName(name.trim()); await user.sendEmailVerification(); }
  }
  Future<void> social(String provider, {required String role, bool signup = false, bool link = false}) async {
    if (MobileConfig.desktopBrowserSignIn) throw const FaradFailure('Use email here, or open Farad in your browser for other ways to sign in.');
    if (!MobileConfig.enabledProviders.contains(provider)) throw const FaradFailure('This sign-in option is not ready. Please use Google or email.');
    final linkingUid = link ? auth.currentUser?.uid : null;
    if (link && linkingUid == null) throw const FaradFailure('Sign in before connecting another method.');
    UserCredential result;
    if (provider == 'google.com' && !kIsWeb) {
      _googleInitialization ??= (() async {
        final config = jsonDecode(await rootBundle.loadString('lib/mobile/public-auth.json')) as Map;
        await GoogleSignIn.instance.initialize(serverClientId: config['googleWebClientId'] as String,
            clientId: [TargetPlatform.iOS, TargetPlatform.macOS].contains(defaultTargetPlatform) ? config['googleIosClientId'] as String? : null);
      })();
      await _googleInitialization;
      final google = await GoogleSignIn.instance.authenticate();
      final token = google.authentication.idToken;
      if (token == null) throw const FaradFailure('Google sign-in could not finish. Please use email.');
      final credential = GoogleAuthProvider.credential(idToken: token);
      if (link && auth.currentUser?.uid != linkingUid) throw const FaradFailure('Your account changed. Please sign in again.');
      result = link ? await auth.currentUser!.linkWithCredential(credential) : await auth.signInWithCredential(credential);
    } else {
      if (provider == 'facebook.com') throw const FaradFailure('Facebook sign-in is not available yet. Please use Google or email.');
      final AuthProvider oauth = provider == 'google.com' ? GoogleAuthProvider() : OAuthProvider(provider);
      if (provider == 'apple.com') { (oauth as OAuthProvider).addScope('email'); oauth.addScope('name'); }
      if (oauth is OAuthProvider) {
        for (final scope in const {'github.com': ['user:email'], 'microsoft.com': ['email'], 'oidc.linkedin': ['profile', 'email'], 'oidc.adobe': ['profile', 'email']}[provider] ?? <String>[]) { oauth.addScope(scope); }
      }
      if (link) {
        if (auth.currentUser == null) throw const FaradFailure('Sign in before connecting another method.');
        result = kIsWeb ? await auth.currentUser!.linkWithPopup(oauth) : await auth.currentUser!.linkWithProvider(oauth);
      } else {
        result = kIsWeb ? await auth.signInWithPopup(oauth) : await auth.signInWithProvider(oauth);
      }
    }
    if (!link) await ensureProfile(result.user!, role: role, signup: signup);
    if (link && result.user?.uid != linkingUid) throw const FaradFailure('Your account changed. Please sign in again.');
  }
  Future<void> savePhone(String value, String role) async {
    final user = auth.currentUser;
    if (user == null) throw const FaradFailure('Sign in again.');
    final record = await profile(user.uid, role);
    if (record == null) throw const FaradFailure('Your account could not be loaded.');
    final phone = value.trim().isEmpty ? '' : internationalPhone(value);
    await db.collection(record['collection'] as String).doc(user.uid).update({'phone': phone, 'updatedAt': FieldValue.serverTimestamp()});
  }
  Future<String> saveDetails(String name, String email, String role) async {
    final person = auth.currentUser; if (person == null) throw const FaradFailure('Sign in again.');
    final uid = person.uid, record = await profile(person.uid, role), fullName = name.trim();
    if (record == null || fullName.isEmpty || fullName.length > 70) throw const FaradFailure('Please enter your name.');
    await person.updateDisplayName(fullName);
    if (auth.currentUser?.uid != uid) throw const FaradFailure('Your account changed. Sign in again.');
    await db.collection(record['collection'] as String).doc(uid).update({'fullName': fullName, 'updatedAt': FieldValue.serverTimestamp()});
    if (email.trim().isNotEmpty && email.trim() != person.email) { await person.verifyBeforeUpdateEmail(email.trim()); return 'Check your new email to confirm the change. Your trips and plan stay with you.'; }
    return 'Your name has been saved.';
  }
  Future<void> reset(String email) async {
    try { await auth.sendPasswordResetEmail(email: email.trim()); }
    on FirebaseAuthException catch (e) { if (e.code != 'user-not-found') rethrow; }
  }
}

String friendlyError(Object error) {
  if (error is FaradFailure) return error.message;
  if (error is FirebaseAuthException) {
    if (error.code == 'account-exists-with-different-credential') return 'Use your existing sign-in method. Connect another method from Settings after signing in.';
    if (error.code == 'requires-recent-login') return 'Sign in again before changing this detail.';
    if (error.code == 'network-request-failed') return 'Check your internet connection and try again.';
    if (error.code == 'email-already-in-use') return 'This email already has an account. Choose Sign in or Forgot password.';
    if (['invalid-credential', 'wrong-password', 'user-not-found'].contains(error.code)) return 'Check your sign-in details or use Forgot password.';
  }
  return 'That did not finish. Please try again. Check Trips before sending the same request again.';
}

class FaradApi {
  final Future<String> Function() getToken;
  final http.Client client;
  final bool Function() _sessionCurrent;
  FaradApi._(this.getToken, this.client, this._sessionCurrent);
  factory FaradApi({Future<String> Function()? token, http.Client? client, bool Function()? sessionCurrent}) {
    if (token != null) return FaradApi._(token, client ?? http.Client(), sessionCurrent ?? () => true);
    final auth = FirebaseAuth.instance, uid = FirebaseAuth.instance.currentUser?.uid ?? '';
    return FaradApi._(bindSessionToken(uid: uid, currentUid: () => auth.currentUser?.uid,
        issue: () async => (await auth.currentUser?.getIdToken()) ?? ''), client ?? http.Client(),
        () => uid.isNotEmpty && auth.currentUser?.uid == uid);
  }
  bool get sessionValid => _sessionCurrent();
  void _checkSession() { if (!sessionValid) throw const FaradFailure('Your account changed. Please sign in again.'); }
  Future<Map<String, dynamic>> request(String route, [Map<String, dynamic>? body]) async {
    final token = await getToken();
    _checkSession();
    if (token.isEmpty) throw const FaradFailure('Sign in to continue.');
    final allowed = ['/intent', '/quotes', '/bookings', '/subscription', '/drivers/profile', '/drivers/availability', '/drivers/public-profile', '/account/deletion'];
    if (!allowed.contains(route) && !RegExp(r'^/bookings/[\w-]{1,128}(/(accept|reject|cancel|en_route|arrived|in_transit|completed|tracking))?$').hasMatch(route)) throw const FaradFailure('That action is not available in this app.');
    final request = http.Request(body == null ? 'GET' : 'POST', Uri.parse(MobileConfig.apiBase + route));
    request.headers.addAll({'Authorization': 'Bearer $token', 'Content-Type': 'application/json'});
    if (body != null) { request.body = jsonEncode(body); if (utf8.encode(request.body).length > 16384) throw const FaradFailure('Please send a shorter request.'); }
    try {
      final response = await http.Response.fromStream(await client.send(request).timeout(const Duration(seconds: 25))).timeout(const Duration(seconds: 25));
      _checkSession();
      if (!response.headers['content-type'].toString().contains('application/json') || response.bodyBytes.length > 262144) throw const FaradFailure('Farad could not read the reply. Please try again.');
      final decoded = jsonDecode(response.body);
      if (decoded is! Map<String, dynamic>) throw const FaradFailure('Farad could not read the reply.');
      if (response.statusCode < 200 || response.statusCode >= 300 || decoded['ok'] != true) {
        // Never display arbitrary provider JSON/errors, IDs, tokens or stack traces.
        final code = decoded['error'] is Map ? decoded['error']['code'] : null;
        const messages = {'RECENT_LOGIN_REQUIRED': 'Sign out and sign in again before requesting account deletion.', 'DELETION_CONFIRMATION_REQUIRED': 'Please review the deletion confirmation.', 'AUTH_REQUIRED': 'Please sign in again to continue.', 'FREE_LIMIT_REACHED': 'You have used the free messages or requests for this feature. They do not renew. Your account and trips are still here.', 'MONTHLY_LIMIT_REACHED': 'You have reached this month’s limit for this feature. Your trips are still here.', 'REAL_DISPATCH_DISABLED': 'Real trips are not available yet. No request has been sent.', 'DRIVER_NOT_VERIFIED': 'Your driver profile needs approval before you can receive requests.', 'PUBLIC_LANDMARK_REQUIRED': 'Please use public places, such as a market or station, for both ends of the trip.', 'ORIGIN_NOT_ALLOWED': 'This app connection is not ready yet.'};
        throw FaradFailure(messages[code] ?? 'Farad could not complete that request. Please try again or contact support.');
      }
      if ((route == '/intent' && (decoded['intent'] is! Map || decoded['missing'] is! List)) ||
          (route == '/quotes' && decoded['quotes'] is! List) ||
          (route == '/subscription' && (decoded['planId'] is! String || decoded['usage'] is! Map || decoded['limits'] is! Map)) ||
          (route == '/bookings' && (body == null ? decoded['bookings'] is! List : decoded['id'] is! String || decoded['status'] is! String)) ||
          (route == '/drivers/availability' && decoded['available'] is! bool) ||
          (route == '/drivers/profile' && decoded['state'] != 'pending_review')) {
        throw const FaradFailure('Farad could not confirm that reply. Check your trips before trying again.');
      }
      if (route == '/account/deletion' && (decoded['scope'] != 'farad' || decoded['completed'] != false || decoded['status'] is! String)) throw const FaradFailure('Farad could not confirm the deletion request. Please contact support.');
      return decoded;
    } on TimeoutException { throw const FaradFailure('The connection took too long. Check Trips before repeating a request.'); }
    on FormatException { throw const FaradFailure('Farad could not read the reply. Please try again.'); }
  }
  void close() => client.close();
}

Future<String> Function() bindSessionToken({required String uid, required String? Function() currentUid, required Future<String> Function() issue}) => () async {
  if (uid.isEmpty || currentUid() != uid) throw const FaradFailure('Your account changed. Please sign in again.');
  final token = await issue();
  if (currentUid() != uid) throw const FaradFailure('Your account changed. Please sign in again.');
  return token;
};
