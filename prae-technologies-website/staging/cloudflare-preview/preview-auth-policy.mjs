// Preview-only official Supabase OAuth and TOTP entry. No production auth or data adapter.
export const ORIGIN='https://migration-preview.prae-autonomous-systems.pages.dev';
export const CALLBACK=ORIGIN+'/migration-preview';
export const SB='https://ghilioncpsqcaixzppid.supabase.co';
export const API='https://prae-backend-staging.onrender.com';
const MODE='reviewed-cloudflare-preview';
const providers=new Set(['google','github','custom:yahoo']);
const FLOW=/^[A-Za-z0-9_-]{8,64}$/;
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const JWT=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const TAB='prae-company-preview-auth-tab-v2', PENDING='prae-company-preview-oauth-v2';
const TTL=10*60*1000;
const fail=code=>Object.assign(new Error(code),{code});
const tokenOK=t=>typeof t==='string'&&t.length<=4096&&JWT.test(t);
const verifiedPath=p=>p==='/migration-preview'||p==='/migration-preview.html';

export function createPreviewStorage(tabStorage,randomId,now=()=>Date.now()){
    // The only persistent-in-tab items are non-token correlation ID and bounded
    // SDK PKCE verifier/flow slot metadata. Session and user records stay in RAM.
    let tab=tabStorage.getItem(TAB);
    if(!UUID.test(tab??'')){tab=randomId();if(!UUID.test(tab))throw fail('STORAGE_UNAVAILABLE');tabStorage.setItem(TAB,tab);}
    const key='company-preview-'+tab,mem=new Map();
    const pkce=k=>k===key+'-code-verifier'||k===key+'-flows-code-verifier'||
        (k.startsWith(key+'-flow-')&&k.endsWith('-code-verifier')&&FLOW.test(k.slice((key+'-flow-').length,-'-code-verifier'.length)));
    const safeValue=(k,v)=>{
        if(typeof v!=='string'||v.length>2048)return false;
        try{
            const value=JSON.parse(v);
            return k===key+'-flows-code-verifier'?Array.isArray(value)&&value.length<=8&&value.every(x=>typeof x==='string'&&FLOW.test(x)):
                typeof value==='string'&&/^[A-Za-z0-9._~-]{43,128}$/.test(value);
        }catch{return false;}
    };
    const storage={
        getItem(k){
            if(!pkce(k))return mem.get(k)??null;
            try{const s=JSON.parse(tabStorage.getItem(k)??'null');if(!s||s.exp<=now()||s.exp>now()+TTL||!safeValue(k,s.value)){tabStorage.removeItem(k);return null;}return s.value;}catch{return null;}
        },
        setItem(k,v){
            if(pkce(k)){if(!safeValue(k,v))throw fail('PKCE_STORAGE_INVALID');tabStorage.setItem(k,JSON.stringify({exp:now()+TTL,value:v}));}
            else if(k===key||k===key+'-user')mem.set(k,v);
        },
        removeItem(k){if(pkce(k))tabStorage.removeItem(k);else mem.delete(k);}
    };
    function clearVerifier(){
        for(let i=tabStorage.length-1;i>=0;i--){const k=tabStorage.key(i);if(typeof k==='string'&&pkce(k))tabStorage.removeItem(k);}
        tabStorage.removeItem(PENDING);
    }
    return {key,storage,clearVerifier,clearAll(){clearVerifier();mem.clear();}};
}

export function createPreviewAuth({config,location,history,tabStorage,randomId,createClient,now=()=>Date.now()}){
    if(config?.mode!==MODE||config.origin!==ORIGIN||config.callback!==CALLBACK||config.supabase!==SB||config.api!==API||
       typeof config.publishableKey!=='string'||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publishableKey)||
       !Array.isArray(config.providers)||config.providers.length!==3||!config.providers.every(p=>providers.has(p))||
       new Set(config.providers).size!==3||location?.origin!==ORIGIN||!(location.pathname==='/'||verifiedPath(location.pathname))||
       typeof history?.replaceState!=='function'||typeof createClient!=='function')throw fail('PREVIEW_DISABLED');
    const ephemeral=createPreviewStorage(tabStorage,randomId,now);
    const sdk=createClient(SB,config.publishableKey,{auth:{
        storage:ephemeral.storage,storageKey:ephemeral.key,persistSession:true,autoRefreshToken:false,
        detectSessionInUrl:false,flowType:'pkce',debug:false,experimental:{appendPkceFlowIdToRedirects:false}
    }});
    let busy=false,factors=new Set(),closed=false;
    const guarded=async fn=>{if(closed||busy)throw fail('PREVIEW_BUSY');busy=true;try{return await fn();}finally{busy=false;}};
    async function start(provider){
        return guarded(async()=>{
            if(!providers.has(provider)||!config.providers.includes(provider))throw fail('PROVIDER_UNAVAILABLE');
            ephemeral.clearVerifier();
            const result=await sdk.auth.signInWithOAuth({provider,options:{redirectTo:CALLBACK,skipBrowserRedirect:true,
                ...(provider==='custom:yahoo'?{scopes:'openid email'}:{})}});
            if(result?.error||!FLOW.test(result?.data?.flowId??''))throw fail('OAUTH_UNAVAILABLE');
            let url;try{url=new URL(result.data.url);}catch{throw fail('OAUTH_UNAVAILABLE');}
            if(url.origin!==SB||url.pathname!=='/auth/v1/authorize'||url.username||url.password||url.hash||
               url.searchParams.get('provider')!==provider||url.searchParams.get('redirect_to')!==CALLBACK||
               url.searchParams.get('code_challenge_method')?.toLowerCase()!=='s256'||
               !/^[A-Za-z0-9_-]{43}$/.test(url.searchParams.get('code_challenge')??''))throw fail('OAUTH_UNAVAILABLE');
            // Exact allowlist remains query-free; the SDK's flowId is carried
            // in this tab only rather than appended to the redirect URL.
            tabStorage.setItem(PENDING,JSON.stringify({flowId:result.data.flowId,provider,exp:now()+TTL}));
            location.assign(url.href);
        });
    }
    async function complete(){
        return guarded(async()=>{
            const url=new URL(location.href);
            if(url.origin!==ORIGIN||!verifiedPath(url.pathname))throw fail('PREVIEW_DISABLED');
            if(!url.search&&!url.hash)return false;
            // Scrub callback data before any exchange, logging or rendering.
            history.replaceState(null,'','/migration-preview');
            let pending;
            try{pending=JSON.parse(tabStorage.getItem(PENDING)??'null');}catch{}
            tabStorage.removeItem(PENDING);
            try{
                const code=url.searchParams.get('code');
                if(url.hash||url.searchParams.has('error')||url.searchParams.getAll('code').length!==1||
                   [...url.searchParams.keys()].some(k=>k!=='code')||
                   !/^[A-Za-z0-9_-]{8,512}$/.test(code??'')||!pending||
                   !providers.has(pending.provider)||!FLOW.test(pending.flowId??'')||
                   !Number.isFinite(pending.exp)||pending.exp<=now()||pending.exp>now()+TTL)
                    throw fail('CALLBACK_UNAVAILABLE');
                const result=await sdk.auth.exchangeCodeForSession(code,{flowId:pending.flowId});
                if(result?.error||!result?.data?.session||!tokenOK(result.data.session.access_token))throw fail('CALLBACK_UNAVAILABLE');
                return true;
            }finally{ephemeral.clearVerifier();}
        });
    }
    async function inspect(){
        const a=await sdk.auth.getSession(),token=a?.data?.session?.access_token;
        if(a?.error||!tokenOK(token))return {signedIn:false,aal:null};
        const claims=await sdk.auth.getClaims(token);
        const c=claims?.data?.claims;
        if(claims?.error||!UUID.test(c?.sub??'')||!UUID.test(c?.session_id??'')||c.iss!==SB+'/auth/v1'||
           c.role!=='authenticated'||c.is_anonymous!==false||!(c.aud==='authenticated'||Array.isArray(c.aud)&&c.aud.length===1&&c.aud[0]==='authenticated')||
           !Number.isFinite(c.exp)||c.exp*1000<=now()||!['aal1','aal2'].includes(c.aal))throw fail('SESSION_UNAVAILABLE');
        const user=await sdk.auth.getUser(token),aal=await sdk.auth.mfa.getAuthenticatorAssuranceLevel(token),current=await sdk.auth.getSession();
        if(user?.error||user?.data?.user?.id!==c.sub||aal?.error||aal?.data?.currentLevel!==c.aal||
           current?.data?.session?.access_token!==token)throw fail('SESSION_UNAVAILABLE');
        return {signedIn:true,aal:c.aal,uid:c.sub};
    }
    async function listFactors(){
        return guarded(async()=>{
            const status=await inspect();if(!status.signedIn)throw fail('SIGN_IN_REQUIRED');
            const result=await sdk.auth.mfa.listFactors();if(result?.error)throw fail('MFA_UNAVAILABLE');
            factors=new Set((result?.data?.totp??[]).filter(f=>f.status==='verified'&&UUID.test(f.id??'')).map(f=>f.id));
            return [...factors];
        });
    }
    async function verifyFactor(id,code){
        return guarded(async()=>{
            if(!factors.has(id)||!/^\d{6}$/.test(code))throw fail('MFA_UNAVAILABLE');
            const before=await inspect();if(!before.signedIn)throw fail('SIGN_IN_REQUIRED');
            const result=await sdk.auth.mfa.challengeAndVerify({factorId:id,code});
            const after=await inspect();if(result?.error||!after.signedIn||after.aal!=='aal2')throw fail('MFA_UNAVAILABLE');
            return {ready:true};
        });
    }
    async function signOut(){
        return guarded(async()=>{
            try{await sdk.auth.signOut({scope:'local'});}finally{ephemeral.clearAll();factors.clear();}
        });
    }
    return {sdk,start,complete,inspect,listFactors,verifyFactor,signOut,dispose(){closed=true;ephemeral.clearAll();factors.clear();}};
}
