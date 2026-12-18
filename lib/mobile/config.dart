/// Public application settings only. Provider secrets are never shipped in apps.
class MobileConfig {
  static const apiBase = 'https://ghilioncpsqcaixzppid.supabase.co/functions/v1/farad-production/api/farad';
  static const website = 'https://farad.praetechnologies.online';
  static const support = 'support@praetechnologies.online';
  static const enabledProviders = ['google.com', 'github.com']; // Firebase provider configuration rechecked 2026-12-18; device callback tests remain required.
  static const phoneLoginEnabled = false;
  // Digital checkout needs receipt-verified store billing. Web Flutterwave plans
  // and existing entitlements are preserved; store builds do not redirect to it.
  static const digitalPurchasesEnabled = false;
  static const storeChannel = String.fromEnvironment('FARAD_STORE_CHANNEL', defaultValue: 'preview');
}
