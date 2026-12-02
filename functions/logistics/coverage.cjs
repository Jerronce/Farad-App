'use strict';
const {country,codes}=require('./countries.cjs');
function normalizeAreas(raw,driverCountry){
  const code=country(driverCountry);
  if(!codes.includes(code)||!Array.isArray(raw)||!raw.length||raw.length>20)return null;
  const result=[];
  for(const area of raw){
    if(!area||typeof area!=='object'||Array.isArray(area))return null;
    const city=typeof area.city==='string'?area.city.trim():'';
    if(!city||city.length>120||country(area.country||code)!==code||!Number.isFinite(area.lat)||Math.abs(area.lat)>90||!Number.isFinite(area.lon)||Math.abs(area.lon)>180||!Number.isFinite(area.radiusKm)||area.radiusKm<1||area.radiusKm>100)return null;
    result.push({country:code,city,lat:area.lat,lon:area.lon,radiusKm:area.radiusKm});
  }
  return result;
}
function distanceKm(a,b){
  const r=n=>n*Math.PI/180;
  const h=Math.sin(r(b.lat-a.lat)/2)**2+Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(r(b.lon-a.lon)/2)**2;
  return 6371*2*Math.atan2(Math.sqrt(Math.min(1,h)),Math.sqrt(Math.max(0,1-h)));
}
function coversRoute(driver,route,requestCountry){
  const code=country(requestCountry),areas=normalizeAreas(driver?.verification?.serviceAreas,code);
  if(!areas||!route)return false;
  return [route.pickup,route.destination].every(point=>point&&country(point.country)===code&&Number.isFinite(point.lat)&&Math.abs(point.lat)<=90&&Number.isFinite(point.lon)&&Math.abs(point.lon)<=180&&areas.some(area=>distanceKm(area,point)<=area.radiusKm));
}
module.exports={normalizeAreas,coversRoute};
