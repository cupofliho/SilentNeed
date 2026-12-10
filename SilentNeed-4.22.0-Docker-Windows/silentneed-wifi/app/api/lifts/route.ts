import {readLifts,type LiftNotice} from '../../../lib/lifts';
let cache:{checkedAt:number;notices:LiftNotice[]}|null=null;
let inflight:Promise<{checkedAt:number;notices:LiftNotice[]}|null>|null=null;
export async function GET(){
 const key=process.env.LTA_DATAMALL_KEY?.trim();
 if(!key)return Response.json({state:'not-configured'});
 if(cache&&Date.now()-cache.checkedAt<300000)return Response.json({state:'available',...cache});
 async function refresh(){
  try{
   const res=await fetch('https://datamall2.mytransport.sg/ltaodataservice/v2/FacilitiesMaintenance',{headers:{AccountKey:key!,Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(8500),redirect:'error'});
   if(!res.ok)return null;
   const notices=readLifts(await res.json());
   if(!notices)return null;
   return {notices,checkedAt:Date.now()};
  }catch{return null}
 }
 if(!inflight)inflight=refresh().finally(()=>{inflight=null});
 const data=await inflight;
 if(!data)return Response.json({state:'unavailable'});
 cache=data;return Response.json({state:'available',...data});
}
