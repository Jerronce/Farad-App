// Local synthetic integration with Prae-Backend managed v0.3; never the production API.
const OWNER=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FIXTURE={fixtureOnly:true,kind:'farad-migration-smoke',route:{from:'Synthetic Stop A',to:'Synthetic Stop B'}};
const BASE='/prae-managed-staging/v3/farad';
export function createManagedStagingClient({dev=false,mode='',origin='',fixtureOwner,getAccessToken,fetchImpl=globalThis.fetch}={}){
  if(dev!==true||mode!=='managed-staging'||origin!=='http://127.0.0.1:4173')throw new Error('Managed staging is disabled.');
  if(!OWNER.test(fixtureOwner||'')||typeof getAccessToken!=='function'||typeof fetchImpl!=='function')throw new Error('Configure a dedicated synthetic fixture session first.');
  async function request(path,method,token,body){
    const response=await fetchImpl(BASE+path,{method,headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(10000)});
    if(!response.ok||!response.headers.get('content-type')?.toLowerCase().includes('application/json'))throw Error('Managed staging request failed.');
    return response.json();
  }
  async function identity(){
    const token=await getAccessToken();
    if(typeof token!=='string'||!/^[-_\w]+\.[-_\w]+\.[-_\w]+$/.test(token))throw Error('Synthetic Supabase access token required.');
    const me=await request('/me','GET',token);
    if(me?.product!=='farad'||me.owner!==fixtureOwner||me.assurance!=='aal2')throw Error('Managed staging identity mismatch.');
    return {token,me};
  }
  return Object.freeze({
    async me(){return (await identity()).me;},
    async listFixtures(){
      const {token}=await identity(),result=await request('/documents','GET',token);
      if(!Array.isArray(result)||result.some(row=>row?.payload?.fixtureOnly!==true||row?.payload?.kind!==FIXTURE.kind))throw Error('Unexpected nonfixture staging data.');
      return result;
    },
    async createFixture(){
      const {token}=await identity(),result=await request('/documents','POST',token,{payload:FIXTURE});
      if(!Array.isArray(result)||result.length!==1||!OWNER.test(result[0]?.id||'')||result[0]?.payload?.fixtureOnly!==true||result[0]?.payload?.kind!==FIXTURE.kind)throw Error('Unexpected staging fixture result.');
      return result[0];
    }
  });
}
