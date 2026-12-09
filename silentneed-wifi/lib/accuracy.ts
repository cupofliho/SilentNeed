import {distance,validPoint,type Point} from './core.ts';
import type {Trip} from './trip.ts';

// A small mismatch is shown, not silently treated as the same entrance.
export const WARN_GAP_METRES=8;
export const MAX_GAP_METRES=35;
export const MAX_GPS_UNCERTAINTY=25;
export type Gap={requested:Point;mapped:Point;metres:number};
export function endpointGaps(route:Trip,start:Point,end:Point):[Gap,Gap]|null{
 const first=route.line[0],last=route.line.at(-1);
 if(!validPoint(first)||!validPoint(last)||route.line.length<2)return null;
 return [{requested:start,mapped:first,metres:distance(start,first)},{requested:end,mapped:last,metres:distance(end,last)}];
}
export function validateEndpoints(trips:Trip[],start:Point,end:Point){
 return trips.filter(route=>{const gaps=endpointGaps(route,start,end);return !!gaps&&gaps.every(g=>g.metres<=MAX_GAP_METRES);});
}
export function closeEndpointCount(route:Trip,start:Point,end:Point){
 const gaps=endpointGaps(route,start,end);
 return gaps?gaps.filter(g=>g.metres<WARN_GAP_METRES).length:0;
}
export function gpsReading(coords:{longitude:number;latitude:number;accuracy:number}){
 const point:Point=[coords.longitude,coords.latitude];
 if(!validPoint(point)||!Number.isFinite(coords.accuracy)||coords.accuracy<=0)return null;
 const metres=Math.ceil(coords.accuracy);
 return {point,metres,precise:metres<=MAX_GPS_UNCERTAINTY};
}

export function chooseCloseRoute(trips:Trip[],start:Point,end:Point,usable:(route:Trip)=>boolean){
 const slots=trips.flatMap((r,i)=>usable(r)?[{i,close:closeEndpointCount(r,start,end),seconds:r.seconds}]:[]);
 slots.sort((a,b)=>b.close-a.close||a.seconds-b.seconds);
 return slots[0]?.i??-1;
}
