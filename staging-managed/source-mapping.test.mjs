import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewedOwnershipRules,auditParticipantLinks,SOURCE_COMMIT,SOURCE_PROJECT} from './source-mapping.mjs';
const prefix='projects/'+SOURCE_PROJECT+'/databases/(default)/documents/';
const account=id=>({localId:id});
const linked=(id,n)=>({sourceProject:SOURCE_PROJECT,scope:'farad',sourceUid:id,targetUid:String(n).repeat(8)+'-'+String(n).repeat(4)+'-4'+String(n).repeat(3)+'-8'+String(n).repeat(3)+'-'+String(n).repeat(12),verified:true});
const trip=(id,a,b)=>({name:prefix+'trips/'+id,fields:{riderUid:{stringValue:a},driverUid:{stringValue:b}}});
const notify=id=>({name:prefix+'trips/'+id+'/notifications/n1',fields:{}});
const input=()=>({accounts:[account('legacy-a'),account('legacy-b')],verifiedLinks:[linked('legacy-a',1),linked('legacy-b',2)],documents:[notify('t1'),trip('t1','legacy-a','legacy-b'),trip('t2','legacy-a','unknown'),notify('t2'),notify('orphan'),{name:prefix+'users/legacy-a',fields:{}}]});
test('source-backed ownership rules are unique and all financial internals stay service-only',()=>{
 const rules=reviewedOwnershipRules();assert.equal(new Set(rules.map(r=>JSON.stringify(r.collections))).size,rules.length);assert.ok(rules.every(r=>r.sourceCommit===SOURCE_COMMIT));
 for(const r of rules.filter(r=>r.kind==='user'))assert.deepEqual(r.ownerSelectors,[{kind:'path',documentIndex:0},{kind:'field',fieldPath:[r.collections[0]==='subscriptions'?'userId':'uid']}]);
 for(const names of [['trips'],['trips','notifications'],['farad_payment_transactions'],['farad_credit_wallets'],['farad_entitlements']])assert.equal(rules.find(r=>JSON.stringify(r.collections)===JSON.stringify(names)).kind,'service');
});
test('both legacy participants must link; notifications inherit the verified parent only',()=>{
 const out=auditParticipantLinks(input());assert.deepEqual([out.linkedTrip,out.unverifiedTrip,out.linkedNotification,out.unverifiedNotification,out.ignoredRows],[1,1,1,2,1]);assert.equal(out.productionImportAllowed,false);assert.ok(!JSON.stringify(out).includes('legacy-'));
});
test('missing verified target link fails closed for both trips and notifications',()=>{
 const i=input();i.verifiedLinks.pop();const out=auditParticipantLinks(i);assert.equal(out.linkedTrip,0);assert.equal(out.linkedNotification,0);
});
test('duplicate source, conflicting target, cross-project, and unverified links rejected',()=>{
 let i=input();i.documents.push(i.documents[0]);assert.throws(()=>auditParticipantLinks(i),/DUPLICATE/);
 i=input();i.verifiedLinks[1].targetUid=i.verifiedLinks[0].targetUid;assert.throws(()=>auditParticipantLinks(i),/INVALID_VERIFIED_LINK/);
 i=input();i.verifiedLinks[0].sourceProject='praehire-ai';assert.throws(()=>auditParticipantLinks(i),/INVALID_VERIFIED_LINK/);
 i=input();i.verifiedLinks[0].verified=false;assert.throws(()=>auditParticipantLinks(i),/INVALID_VERIFIED_LINK/);
 i=input();i.documents[0].name='projects/other/databases/(default)/documents/trips/x';assert.throws(()=>auditParticipantLinks(i),/FOREIGN_SOURCE/);
});
