'use strict';
const {Fault}=require('../functions/logistics/core.cjs');
function guardNewBookings(service, env, fixtureMode=false) {
  if(!fixtureMode && !(env.FARAD_REAL_DISPATCH_ENABLED==='true' && env.FARAD_OPERATIONAL_REVIEW_CONFIRMED==='true')) {
    service.book=async()=>{throw new Fault(503,'REAL_DISPATCH_DISABLED','Farad currently provides journey planning. No real ride or delivery has been arranged.');};
  }
  return service;
}
module.exports={guardNewBookings};
