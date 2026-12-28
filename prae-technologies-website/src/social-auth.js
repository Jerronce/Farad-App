// Provider secrets and Apple's signing key stay in Firebase administration.
import {SOCIAL_PROVIDERS,configuredProviders,createSocialProvider} from '../../src/auth/social-providers.js';
export const companyProviders = configuration => configuredProviders(configuration).map(name=>({name,...SOCIAL_PROVIDERS[name]}));
export const companyProvider = (name,sdk) => createSocialProvider(name,sdk);
export function appleAvailable(config){return config?.enabledProviders?.includes('apple.com')===true;}
export function appleProvider(sdk){const provider=new sdk.OAuthProvider('apple.com');provider.addScope('email');provider.addScope('name');return provider;}
export function providerError(error){
 if(error?.code==='auth/account-exists-with-different-credential')return 'Use your existing sign-in method to keep the same account. Another provider cannot replace it automatically.';
 if(error?.code==='auth/operation-not-allowed')return 'This sign-in option is not available yet. Please use Google or email.';
 return 'Sign-in could not finish. Please try again or use your existing method.';
}
