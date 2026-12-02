'use strict';
// Free allowance is once per account; paid allowance follows UTC calendar months.
// Historical monthly counters are preserved and conservatively carried forward once.
const {createHash}=require('node:crypto');
const plans=require('./plans.json');
const credits=require('./credits.cjs');
const kinds=['aiCommands','driverSearches','dispatches'];
const keyFor=(uid,period)=>createHash('sha256').update(JSON.stringify([uid,period])).digest('hex');
const lifetimeKey=uid=>keyFor(uid,'free-once-v1');
function activePlan(subscription,now){return subscription?.status==='active'&&Number(subscription.expiresAt)>now&&['farad_enterprise','ecosystem_pass'].includes(subscription.planId)?subscription.planId:'free';}
function createUsage({store,clock=Date.now,fail}){
 function amounts(row){const result={};for(const kind of kinds){const n=Number(row?.[kind]||0);if(!Number.isSafeInteger(n)||n<0)fail(503,'USAGE_REVIEW_REQUIRED','We need to check your allowance. Please contact support.');result[kind]=n;}return result;}
 async function prepare(actor){
  if(!actor?.uid)fail(401,'AUTH_REQUIRED','Sign in to continue.');
  const key=lifetimeKey(actor.uid),existing=await store.get('farad_lifetime_usage',key);
  if(existing){if(existing.ownerUid!==actor.uid)fail(503,'USAGE_REVIEW_REQUIRED','We need to check your allowance. Please contact support.');amounts(existing);return;}
  const history=await store.query('farad_monthly_usage','ownerUid',actor.uid,50);
  if(history.length>=50)fail(503,'USAGE_REVIEW_REQUIRED','Your earlier usage needs a support review. Nothing has been reset.');
  const month=new Date(clock()).toISOString().slice(0,7),currentKey=keyFor(actor.uid,month);
  const keys=[...new Set([...history.map(row=>row.id),currentKey])];
  if(keys.some(id=>!id||!/^[a-f0-9]{64}$/.test(id)))fail(503,'USAGE_REVIEW_REQUIRED','Your earlier usage needs a support review. Nothing has been reset.');
  await store.run(async tx=>{
   const saved=await tx.get('farad_lifetime_usage',key);if(saved)return;
   const total={aiCommands:0,driverSearches:0,dispatches:0};let priorMonths=0;
   for(const id of keys){const row=await tx.get('farad_monthly_usage',id);if(!row)continue;if(row.ownerUid!==actor.uid)fail(503,'USAGE_REVIEW_REQUIRED','Your earlier usage needs a support review.');const value=amounts(row);for(const kind of kinds){total[kind]+=value[kind];if(!Number.isSafeInteger(total[kind]))fail(503,'USAGE_REVIEW_REQUIRED','Your earlier usage needs a support review.');}priorMonths++;}
   tx.set('farad_lifetime_usage',key,{ownerUid:actor.uid,...total,version:1,createdAt:clock(),legacyMonthsCarriedForward:priorMonths,legacyPolicy:'Prior monthly usage carried forward without resetting or guessing past plan history.'});
  });
 }
 async function inspect(actor,kind,tx){
  if(!actor?.uid)fail(401,'AUTH_REQUIRED','Sign in to continue.');
  if(kind&&!kinds.includes(kind))fail(400,'INVALID_USAGE','Unsupported usage category.');
  if(!tx)await prepare(actor);
  const now=clock(),month=new Date(now).toISOString().slice(0,7),monthlyKey=keyFor(actor.uid,month),freeKey=lifetimeKey(actor.uid);
  const reader=tx||store,subscription=await reader.get('farad_entitlements',actor.uid),planId=activePlan(subscription,now),limits=plans[planId].limits;
  const lifetime=await reader.get('farad_lifetime_usage',freeKey);if(!lifetime||lifetime.ownerUid!==actor.uid)fail(503,'USAGE_REVIEW_REQUIRED','Your allowance is being checked. Please try again.');
  const monthly=await reader.get('farad_monthly_usage',monthlyKey)||{ownerUid:actor.uid,month,aiCommands:0,driverSearches:0,dispatches:0};
  const row=planId==='free'?lifetime:monthly,usage=amounts(row);
  const creditWallet=credits.wallet(await reader.get('farad_credit_wallets',actor.uid),actor.uid,fail);
  const useCredit=Boolean(kind&&actor.admin!==true&&usage[kind]>=limits[kind]&&creditWallet.balance[kind]>0);
  if(kind&&actor.admin!==true&&usage[kind]>=limits[kind]&&!useCredit)fail(429,planId==='free'?'FREE_LIMIT_REACHED':'MONTHLY_LIMIT_REACHED',planId==='free'?"You've used your one-time free allowance for this. You can review the monthly plans or available extra-use packs to continue.":"You've used this month's allowance for this. It will renew next month. Your account stays open.");
  return {key:planId==='free'?freeKey:monthlyKey,monthlyKey,freeKey,planId,limits,usage,row,monthly,lifetime,subscription,month,kind,creditWallet,useCredit,admin:actor.admin===true};
 }
 function commit(tx,budget){if(!budget.kind||budget.admin)return;if(budget.useCredit){const w=budget.creditWallet,k=budget.kind;tx.set('farad_credit_wallets',w.ownerUid,{...w,balance:{...w.balance,[k]:w.balance[k]-1},spent:{...w.spent,[k]:w.spent[k]+1},updatedAt:clock()});return;}const monthly=amounts(budget.monthly);tx.set('farad_monthly_usage',budget.monthlyKey,{...budget.monthly,[budget.kind]:monthly[budget.kind]+1,updatedAt:clock()});if(budget.planId==='free')tx.set('farad_lifetime_usage',budget.freeKey,{...budget.lifetime,[budget.kind]:budget.usage[budget.kind]+1,updatedAt:clock()});}
 async function consume(actor,kind,tx){if(tx){const budget=await inspect(actor,kind,tx);commit(tx,budget);return {...budget.usage,[kind]:budget.admin||budget.useCredit?budget.usage[kind]:budget.usage[kind]+1};}await prepare(actor);return store.run(async transaction=>consume(actor,kind,transaction));}
 async function summary(actor){const budget=await inspect(actor);return {status:budget.planId==='free'?'inactive':'active',planId:budget.planId,expiresAt:budget.subscription?.expiresAt||null,limits:budget.limits,usage:budget.usage,period:budget.planId==='free'?'one-time':budget.month,requestsReset:budget.planId==='free'?'never':'UTC calendar month',allowanceType:budget.planId==='free'?'one-time':'monthly',driverSubscriptionRequired:false,credits:{balance:budget.creditWallet.balance,purchased:budget.creditWallet.purchased,spent:budget.creditWallet.spent,expiresAt:null},remaining:Object.fromEntries(kinds.map(k=>[k,Math.max(0,budget.limits[k]-budget.usage[k])+budget.creditWallet.balance[k]]))};}
 return {prepare,inspect,commit,consume,summary};
}
module.exports={activePlan,createUsage,keyFor,lifetimeKey};
