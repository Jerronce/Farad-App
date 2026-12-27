// This is the intended PUBLIC publishable key of the verified staging project.
// Never add a service-role, legacy token, database credential, or provider secret.
export const PREVIEW_ORIGIN='https://migration-preview.prae-farad-ai.pages.dev';
export const PREVIEW_CALLBACK=PREVIEW_ORIGIN+'/migration-preview';
export const STAGING_API='https://prae-backend-staging.onrender.com';
export const STAGING_AUTH='https://ghilioncpsqcaixzppid.supabase.co';
// Existing Google client callback was saved by the owner; target provider config
// and nonce enforcement were verified server-side. This is still staging only.
export const VERIFIED_PROVIDERS=Object.freeze(['google','github','custom:yahoo']);
export const PUBLIC_AUTH_KEY="sb_publishable_-sLLJgpCEfSQm4WernhnQQ_WOO_v7hF";
export function previewAuthAllowed(origin,path){return origin===PREVIEW_ORIGIN&&['/migration-preview','/migration-preview.html'].includes(path);}
