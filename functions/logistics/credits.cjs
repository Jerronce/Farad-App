'use strict';
// Farad service allowances, not Groq tokens, money, fares or subscription access.
const packs=require('./credit-packs.json');
const kinds=['aiCommands','driverSearches','dispatches'];
const empty=()=>Object.fromEntries(kinds.map(k=>[k,0]));
function wallet(row,uid,fail){
 if(!row)return {ownerUid:uid,version:1,balance:empty(),purchased:empty(),spent:empty()};
 if(row.ownerUid!==uid||row.version!==1)fail(503,'CREDITS_REVIEW_REQUIRED','Your extra-use balance needs a support review.');
 for(const group of ['balance','purchased','spent'])for(const k of kinds){const n=row[group]?.[k];if(!Number.isSafeInteger(n)||n<0||n>1000000)fail(503,'CREDITS_REVIEW_REQUIRED','Your extra-use balance needs a support review.');}
 for(const k of kinds)if(row.balance[k]+row.spent[k]!==row.purchased[k])fail(503,'CREDITS_REVIEW_REQUIRED','Your extra-use balance needs a support review.');
 return row;
}
function snapshot(packId,fail){
 const p=Object.hasOwn(packs,packId)?packs[packId]:null;
 if(!p)fail(400,'INVALID_CREDIT_PACK','Choose an available extra-use pack.');
 return {packId,version:p.version,name:p.name,amountCents:p.priceUsd*100,credits:{...p.credits}};
}
function grant(tx,row,uid,purchase,now,fail){
 const w=wallet(row,uid,fail),next=structuredClone(w);
 if(!purchase||purchase.version!==1||!purchase.credits)fail(503,'CREDITS_REVIEW_REQUIRED','Your verified payment needs a support review. Do not pay again.');
 for(const k of kinds){const n=purchase.credits[k];if(!Number.isSafeInteger(n)||n<=0||n>1000000||next.purchased[k]+n>1000000)fail(503,'CREDITS_REVIEW_REQUIRED','Your verified payment needs a support review. Do not pay again.');next.balance[k]+=n;next.purchased[k]+=n;}
 tx.set('farad_credit_wallets',uid,{...next,updatedAt:now});
}
module.exports={packs,kinds,wallet,snapshot,grant};
