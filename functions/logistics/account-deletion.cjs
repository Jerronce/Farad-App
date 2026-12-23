'use strict';
const {Fault, actorOf} = require('./core.cjs');
// Request intake only. It never deletes the shared Firebase identity, invoices,
// subscriptions or another product's records. Fulfilment is a separate audited
// operation; a pending request must never be described as completed erasure.
function createAccountDeletion({store, now = Date.now}) {
  const table = 'farad_deletion_requests';
  function result(row) {
    return {scope:'farad',status:row.status,requestedAt:row.requestedAt,
      completed:false,sharedSignInPreserved:true,
      message:'Your Farad deletion request is recorded for review. Deletion is not complete. Other Prae accounts, shared sign-in and existing payment records have not been removed.'};
  }
  return {
    async request(actor, body, verifiedAuthTime) {
      actorOf(actor);
      if (!Number.isSafeInteger(verifiedAuthTime) || verifiedAuthTime * 1000 > now() + 30000 || now() - verifiedAuthTime * 1000 > 300000) {
        throw new Fault(401,'RECENT_LOGIN_REQUIRED','Sign out and sign in again before requesting account deletion.');
      }
      if (!body || Object.keys(body).sort().join(',') !== 'confirmation,scope' || body.scope !== 'farad' || body.confirmation !== 'DELETE FARAD') {
        throw new Fault(400,'DELETION_CONFIRMATION_REQUIRED','Confirm deletion of your own Farad account.');
      }
      return store.run(async tx => {
        const old = await tx.get(table, actor.uid);
        if (old) return result(old);
        const row = {uid:actor.uid,scope:'farad',status:'pending_review',requestedAt:new Date(now()).toISOString(),consentVersion:1};
        tx.set(table,actor.uid,row);
        return result(row);
      });
    },
    async status(actor) {
      actorOf(actor);
      const row = await store.get(table,actor.uid);
      return row ? result(row) : {scope:'farad',status:'not_requested',completed:false};
    }
  };
}
module.exports={createAccountDeletion};
