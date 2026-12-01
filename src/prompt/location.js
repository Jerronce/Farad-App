// Location is requested only after a button press. No automatic third-party lookup.
export function createLocationTools({geo=globalThis.navigator?.geolocation,clock=Date.now,onChange=()=>{},send=async()=>{}}={}) {
 const state={status:'idle',point:null,message:'May I use your location for the pickup? You can type another address instead.',tripId:null};
 let watch=null,busy=false,lastSent=null,generation=0;
 const notify=message=>{if(message)state.message=message;onChange({...state});};
 function stop(message='Live location sharing is off.') {generation++;if(watch!==null)geo?.clearWatch(watch);watch=null;state.tripId=null;busy=false;lastSent=null;notify(message);}
 function locate(){if(typeof geo?.getCurrentPosition!=='function'){state.status='unavailable';notify('This device cannot share a location. What is your pickup address or nearby landmark?');return;}
  state.status='waiting';const run=++generation;notify('Your browser will ask for location permission. You can say no.');
  geo.getCurrentPosition(position=>{if(run!==generation)return;const {latitude:lat,longitude:lon,accuracy}=position.coords;if(!Number.isFinite(lat)||!Number.isFinite(lon)||!Number.isFinite(accuracy)||accuracy>10000){state.status='unavailable';notify('That location is not clear enough. Please type your pickup address.');return;}state.point={lat,lon,accuracy};state.status='review';notify('I found a point near you. Would you like to use it, or type another pickup?');},
   ()=>{if(run!==generation)return;state.status='denied';notify('That is fine. What is your pickup address or a nearby landmark?');},{enableHighAccuracy:false,timeout:10000,maximumAge:30000});
 }
 function choose(usePoint){generation++;if(usePoint&&state.point){state.status='chosen';notify('Your shared point is selected. You can change the pickup at any time. Please check the pickup details before requesting a driver.');return {...state.point};}state.status='manual';state.point=null;notify('Where should the driver pick you up or collect the delivery? Type an address or nearby landmark.');return null;}
 function start(tripId){if(!geo?.watchPosition){notify('Live location is not supported here. You can still update the trip status.');return false;}stop();state.tripId=tripId;const run=++generation;let failure=false;const id=geo.watchPosition(async position=>{
  if(run!==generation||busy)return;const {latitude:lat,longitude:lon,accuracy}=position.coords;if(!Number.isFinite(lat)||!Number.isFinite(lon)||!Number.isFinite(accuracy)||accuracy<0||accuracy>10000)return;
  const now=clock();if(lastSent!==null&&now-lastSent<15000)return;busy=true;lastSent=now;
  try{await send(tripId,{lat,lon,accuracy});if(run===generation)notify('Your location is being shared with this trip’s participants while this screen is open.');}
  catch{if(run===generation){failure=true;stop('Location sharing stopped because the update could not be saved. You can try again.');}}
  finally{if(run===generation)busy=false;}
 },()=>{if(run===generation){failure=true;stop('Location sharing stopped. Please check the location permission on your device.');}},{enableHighAccuracy:false,maximumAge:10000,timeout:15000});
  if(run===generation&&!failure)watch=id;else geo.clearWatch(id);notify();return !failure;
 }
 return {state,locate,choose,start,stop};
}
export function trackingDescription(sample,now=Date.now()) {if(!sample||!Number.isFinite(Number(sample.at)))return 'The driver has not shared a location yet.';const seconds=Math.max(0,Math.floor((now-Number(sample.at))/1000));return (seconds>60?'The last location is over a minute old. ':'Last location received '+seconds+' seconds ago. ')+'It may stop updating if the driver closes the app or loses connection.';}
