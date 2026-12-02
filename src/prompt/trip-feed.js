// Each listener is constrained to the signed-in participant by the Firestore rules.
export function watchParticipantTrips({db,helpers,uid,onRows,onError=()=>{}}) {
 const {collection,query,where,limit,onSnapshot}=helpers;
 let active=true;const maps=[new Map(),new Map()],ready=[false,false],stops=[];
 for(const [index,field]of ['riderUid','driverUid'].entries()) {
  const stop=onSnapshot(query(collection(db,'trips'),where(field,'==',uid),limit(30)),snapshot=>{
   if(!active)return;maps[index]=new Map(snapshot.docs.map(doc=>[doc.id,{...doc.data(),id:doc.id}]));ready[index]=true;
   if(ready.every(Boolean))onRows([...new Map([...maps[0],...maps[1]]).values()].sort((a,b)=>Number(b.createdAt)-Number(a.createdAt)));
  },()=>{if(active)onError('Live updates are unavailable. Use Refresh status to check the trip.');});
  stops.push(stop);
 }
 return ()=>{active=false;for(const stop of stops)stop();};
}
