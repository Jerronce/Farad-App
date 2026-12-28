// Provider credentials belong in Firebase/provider administration, never here.
export const SOCIAL_PROVIDERS = Object.freeze({
  google: { id: 'google.com', label: 'Google', sdk: 'GoogleAuthProvider', scopes: [] },
  apple: { id: 'apple.com', label: 'Apple', scopes: ['email', 'name'] },
  microsoft: { id: 'microsoft.com', label: 'Microsoft', scopes: ['email'] },
  github: { id: 'github.com', label: 'GitHub', sdk: 'GithubAuthProvider', scopes: ['user:email'] },
  yahoo: { id: 'yahoo.com', label: 'Yahoo', scopes: [] },
  facebook: { id: 'facebook.com', label: 'Facebook', sdk: 'FacebookAuthProvider', scopes: ['email'] },
  twitter: { id: 'twitter.com', label: 'X', sdk: 'TwitterAuthProvider', scopes: [] },
  linkedin: { id: 'oidc.linkedin', label: 'LinkedIn', scopes: ['profile', 'email'] },
  adobe: { id: 'oidc.adobe', label: 'Adobe / Behance', scopes: ['profile', 'email'] },
});

export function providerDetails(name) {
  if (!Object.hasOwn(SOCIAL_PROVIDERS, name)) throw new Error('Choose a supported sign-in method.');
  return SOCIAL_PROVIDERS[name];
}

export function createSocialProvider(name, sdk) {
  const entry = providerDetails(name);
  const provider = entry.sdk ? new sdk[entry.sdk]() : new sdk.OAuthProvider(entry.id);
  for (const scope of entry.scopes) provider.addScope(scope);
  if (name === 'google') provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

export function configuredProviders(configuration) {
  // This controls presentation only. Firebase still authorizes each provider.
  const enabled = configuration?.enabledProviders;
  return Object.keys(SOCIAL_PROVIDERS).filter(name =>
    Array.isArray(enabled) ? enabled.includes(SOCIAL_PROVIDERS[name].id) : name === 'google');
}

export function internationalPhone(value) {
  const phone = String(value || '').trim().replace(/[\s().-]/g, '');
  if (!/^\+[1-9]\d{6,14}$/.test(phone)) throw new Error('Include your country code, for example +2348012345678.');
  return phone;
}

export function socialAuthMessage(error) {
  if (error?.code === 'auth/account-exists-with-different-credential') return 'Sign in using your existing method first. Link another sign-in method from Settings to keep the same account and plan.';
  if (error?.code === 'auth/operation-not-allowed') return 'This sign-in option is not available yet. Please choose another method.';
  if (error?.code === 'auth/popup-closed-by-user' || error?.code === 'auth/cancelled-popup-request') return 'Sign-in was closed. You can try again.';
  if (error?.code === 'auth/unauthorized-domain') return 'This sign-in option is not ready on this address. Please use another method.';
  return 'Sign-in could not finish. Please try again or use your existing sign-in method.';
}
