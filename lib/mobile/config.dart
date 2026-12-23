import 'package:flutter/foundation.dart';

/// Public application settings only. Provider secrets are never shipped in apps.
class MobileConfig {
  static const apiBase = 'https://ghilioncpsqcaixzppid.supabase.co/functions/v1/farad-production/api/farad';
  static const website = 'https://farad.praetechnologies.online';
  static const support = 'support@praetechnologies.online';
  static const enabledProviders = ['google.com', 'github.com', 'yahoo.com']; // Firebase configuration verified December 22; physical device consent tests remain required.
  static bool get desktopBrowserSignIn => !kIsWeb && [TargetPlatform.windows, TargetPlatform.linux].contains(defaultTargetPlatform);
  static List<String> get availableProviders => desktopBrowserSignIn ? const [] : enabledProviders;
  static const phoneLoginEnabled = false;
  static const liveTransportationEnabled = false;
  // Digital checkout needs receipt-verified store billing. Web Flutterwave plans
  // and existing entitlements are preserved; store builds do not redirect to it.
  static const digitalPurchasesEnabled = false;
  static const storeChannel = String.fromEnvironment('FARAD_STORE_CHANNEL', defaultValue: 'preview');
}
