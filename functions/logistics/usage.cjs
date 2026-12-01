'use strict';
// One persisted monthly counter per Firebase customer, shared across plan changes.
const {createHash}=require('node:crypto');
const plans=require('./plans.json');
const kinds=['aiCommands','driverSearches','dispatches'];
const keyFor=(uid,month)=>createHash('sha256').update(JSON.stringify([uid,month])).digest('hex');
function activePlan(subscription,now){return subscription?.status==='active'&&Number(subscription.expiresAt)>now&&['farad_enterprise','ecosystem_pass'].includes(subscription.planId)?subscription.planId:'free';}
function createUsage({store,clock=Date.now,fail}){
 async function inspect(actor,kind,tx){
  if(!actor?.uid)fail(401,'AUTH_REQUIRED','Sign in to continue.');
  if(kind&&!kinds.includes(kind))fail(400,'INVALID_USAGE','Unsupported usage category.');
  const now=clock(),month=new Date(now).toISOString().slice(0,7),key=keyFor(actor.uid,month);
  const reader=tx||store,subscription=await reader.get('farad_entitlements',actor.uid);
  const planId=activePlan(subscription,now),limit=plans[planId].limits;
  const row=await reader.get('farad_monthly_usage',key)||{ownerUid:actor.uid,month,aiCommands:0,driverSearches:0,dispatches:0};
  if(kind&&actor.admin!==true&&Number(row[kind]||0)>=limit[kind])fail(429,'MONTHLY_LIMIT_REACHED','Your monthly '+({aiCommands:'AI command',driverSearches:'driver search',dispatches:'dispatch'}[kind])+' limit is reached. Your account stays open. Wait until next month or choose an optional monthly upgrade.');
  return {key,planId,limits:limit,usage:{aiCommands:Number(row.aiCommands||0),driverSearches:Number(row.driverSearches||0),dispatches:Number(row.dispatches||0)},row,subscription,month,kind,admin:actor.admin===true};
 }
 function commit(tx,budget){if(!budget.kind||budget.admin)return;tx.set('farad_monthly_usage',budget.key,{...budget.row,[budget.kind]:Number(budget.row[budget.kind]||0)+1,updatedAt:clock()});}
 async function consume(actor,kind,tx){if(tx){const budget=await inspect(actor,kind,tx);commit(tx,budget);return {...budget.usage,[kind]:budget.admin?budget.usage[kind]:budget.usage[kind]+1};}return store.run(async transaction=>consume(actor,kind,transaction));}
 async function summary(actor){const budget=await inspect(actor);return {status:budget.planId==='free'?'inactive':'active',planId:budget.planId,expiresAt:budget.subscription?.expiresAt||null,limits:budget.limits,usage:budget.usage,period:budget.month,requestsReset:'UTC calendar month',driverSubscriptionRequired:false};}
 return {inspect,commit,consume,summary};
}
module.exports={activePlan,createUsage,keyFor};
