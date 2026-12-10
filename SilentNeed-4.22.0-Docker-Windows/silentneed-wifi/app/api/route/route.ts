import {validPoint,distance,type Point} from '../../../lib/core';
import {fail,json,sameOrigin} from '../../../lib/server';
import {readValhallaTrips,selectTripOptions} from '../../../lib/trip';
import {MAX_GAP_METRES,validateEndpoints} from '../../../lib/accuracy';
import {exclusionRing,entersMarkedArea,selectSectors,type AvoidPin} from '../../../lib/turn';
import {isTransitMode,readTransitTrips,singaporeClock,type TransitMode} from '../../../lib/transit';
export async function POST(req:Request){
 if(!sameOrigin(req))return fail('Invalid request origin',403);
 let b;try{b=await json(req,12000)}catch{return fail('Invalid route request.',400)}
 if(!validPoint(b.start)||!validPoint(b.end)||distance(b.start,b.end)<10)return fail('Choose two different locations in Singapore.',400);
 if(isTransitMode(b.mode))return transit(b.start,b.end,b.mode);
 if(b.mode!=='estimate'&&b.mode!=='walking')return fail('Invalid travel mode.',400);
 if(b.avoidPins!==undefined&&(b.mode!=='estimate'||!Array.isArray(b.avoidPins)||b.avoidPins.length>100||!b.avoidPins.every(p=>p&&typeof p==='object'&&validPoint(p.point)&&(p.grade==='major'||p.grade==='minor')&&(p.extent===undefined||p.extent==='path'||p.extent==='wide'))))return fail('Invalid obstruction pins.',400);
 return valhalla(b.start,b.end,b.mode,(b.avoidPins??[]) as AvoidPin[]);
}
async function transit(start:Point,end:Point,mode:TransitMode){
 const token=process.env.ONEMAP_TOKEN?.trim();
 if(!token)return fail('Bus and MRT directions use your existing OneMap token. Add ONEMAP_TOKEN in .env and restart. Wheelchair estimates still work without it.',503);
 const url=new URL('https://www.onemap.gov.sg/api/public/routingsvc/route');
 const clock=singaporeClock(new Date());
 url.search=new URLSearchParams({start:start[1]+','+start[0],end:end[1]+','+end[0],routeType:'pt',mode:mode.toUpperCase(),date:clock.date,time:clock.time,maxWalkDistance:'1000',numItineraries:'3'}).toString();
 try{
  const response=await fetch(url,{headers:{Authorization:token},signal:AbortSignal.timeout(16000),cache:'no-store',redirect:'error'});
  const data=await response.json().catch(()=>null);
  if(response.status===401||response.status===403||typeof data?.error==='string'&&/token|auth/i.test(data.error))return fail('OneMap did not accept the token for public transport. Generate a fresh token and restart.',503);
  if(response.status===429)return fail('OneMap’s request limit was reached. Try again shortly.',429);
  if(response.status>=500)return fail('OneMap public transport directions are temporarily unavailable.',502);
  const routes=readTransitTrips(data,mode);
  if(!response.ok||!routes.length)return fail('No public transport option found for these pins right now. Try a nearby station or choose Bus & MRT.',422);
  return Response.json({kind:mode,routes});
 }catch{return fail('Could not reach OneMap public transport. Try again shortly.',503);}
}
async function valhalla(start:Point,end:Point,mode:'walking'|'estimate',pins:AvoidPin[]){
 // Ask for nearby edges on the pin side. The routing engine can still snap to a different
 // edge, so validate the actual returned endpoints independently below.
 const locations=[start,end].map(([lon,lat])=>({lon,lat,radius:18,search_cutoff:MAX_GAP_METRES,preferred_side:'same',street_side_tolerance:4,street_side_max_distance:25}));

 const costing_options=mode==='estimate'?{pedestrian:{type:'wheelchair',step_penalty:43200}}:undefined;
 const deadline=AbortSignal.timeout(16500);
 async function fetchTrips(exclusions:AvoidPin[]){
   const r=await fetch('https://valhalla1.openstreetmap.de/route',{method:'POST',headers:{'Content-Type':'application/json','X-Client-Id':'silentneed-hackathon-demo'},body:JSON.stringify({locations,costing:'pedestrian',units:'kilometers',costing_options,...(mode==='estimate'?{alternates:2}:{}),...(exclusions.length?{exclude_polygons:exclusions.map(exclusionRing)}:{})}),signal:deadline});
   if(r.status===429||r.status>=500)throw new Error('Provider unavailable');
   return r.ok?readValhallaTrips(await r.json()):[];
 }
 try{
   const returned=await fetchTrips([]);
   if(!returned.length)return fail('No mapped route was returned near these pins. Try moving the start or finish pin to an exact entrance or walkway.',422);
   const baseline=validateEndpoints(returned,start,end);
   if(!baseline.length)return fail('The map placed every route endpoint more than '+MAX_GAP_METRES+' m from a selected pin. Try the exact entrance or station exit.',422);
   const relevant=pins.filter(p=>baseline.some(r=>entersMarkedArea(r.line,p)));
   const openAlternative=relevant.length>0&&baseline.some(r=>!pins.some(p=>entersMarkedArea(r.line,p)));
   const exclusions=openAlternative?[]:selectSectors(relevant,start,end);
   let detours:Awaited<ReturnType<typeof fetchTrips>>=[];
   if(exclusions.length)try{detours=validateEndpoints(await fetchTrips(exclusions),start,end)}catch{}
   const routes=selectTripOptions(baseline,detours,pins);
   return Response.json({kind:mode,routes,excluded:exclusions,detour:openAlternative?'existing':exclusions.length?(detours.length?'checked':'unavailable'):relevant.length?'endpoint':'none'});
 }catch{return fail('Could not reach the map-estimate service. Try again later.',503);}
}
