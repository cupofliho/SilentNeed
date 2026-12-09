import {validPoint,type Point} from './core.ts';
import {decodeShape,type LocalReport} from './local.ts';
import {nearbyReports,type RouteMatch,type Trip} from './trip.ts';
import {entersMarkedArea,type AvoidPin} from './turn.ts';

export type TransitMode='transit'|'bus'|'rail';
export type TransitLeg={mode:'walk'|'bus'|'rail';from:string;to:string;service:string;headsign:string;
 fromPoint:Point|null;toPoint:Point|null;seconds:number;metres:number;line:Point[]};
export type TransitPlan={legs:TransitLeg[];walkMetres:number;transfers:number;walkGeometryMissing:boolean};
export const isTransitMode=(mode:unknown):mode is TransitMode=>mode==='transit'||mode==='bus'||mode==='rail';
const record=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
const text=(value:unknown)=>typeof value==='string'?value.trim().slice(0,130):'';
const n=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>=0?value:0;
const point=(stop:Record<string,unknown>):Point|null=>{const p=[stop.lon,stop.lat];return validPoint(p)?p:null;};

export function singaporeClock(dt:Date){
 const fields=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Singapore',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(dt).map(p=>[p.type,p.value]));
 return {date:fields.day+'-'+fields.month+'-'+fields.year,time:fields.hour+':'+fields.minute+':'+fields.second};
}
export function readTransitTrips(value:unknown,requested:TransitMode):Trip[]{
 const input=record(record(value).plan).itineraries;
 if(!Array.isArray(input))return [];
 const out:Trip[]=[];
 const signatures=new Set<string>();
 for(const raw of input.slice(0,12)){
  const row=record(raw);
  if(!Array.isArray(row.legs)||!row.legs.length||row.legs.length>24)continue;
  const legs:TransitLeg[]=[];
  let invalid=false;
  for(const rawLeg of row.legs){
   const leg=record(rawLeg),rawMode=text(leg.mode).toUpperCase();
   const mode=rawMode==='WALK'?'walk':rawMode==='BUS'?'bus':['RAIL','SUBWAY','TRAM','LIGHT_RAIL','LRT','MRT'].includes(rawMode)?'rail':null;
   if(!mode||requested==='bus'&&mode==='rail'||requested==='rail'&&mode==='bus'){invalid=true;break;}
   const from=record(leg.from),to=record(leg.to),shape=record(leg.legGeometry);
   let line:Point[]=[];
   if(typeof shape.points==='string')try{
    const decoded=decodeShape(shape.points,5);
    if(decoded.length>1&&decoded.length<=12000&&decoded.every(validPoint))line=decoded;
   }catch{}
   legs.push({mode,line,from:text(from.name)||'Starting point',to:text(to.name)||'Next stop',fromPoint:point(from),toPoint:point(to),
    service:text(leg.routeShortName)||text(leg.route)||text(leg.routeLongName),headsign:text(leg.headsign),seconds:n(leg.duration),metres:n(leg.distance)});
  }
  const rides=legs.filter(leg=>leg.mode!=='walk');
  const seconds=n(row.duration)||legs.reduce((sum,l)=>sum+l.seconds,0);
  if(invalid||!rides.length||seconds<=0||seconds>86400)continue;
  const transit:TransitPlan={legs,walkMetres:n(row.walkDistance)||legs.filter(l=>l.mode==='walk').reduce((sum,l)=>sum+l.metres,0),
   transfers:Math.max(0,rides.length-1),walkGeometryMissing:legs.some(l=>l.mode==='walk'&&!l.line.length&&l.metres>0)};
  const signature=rides.map(l=>[l.mode,l.service,l.from,l.to].join('|')).join(';')+'#'+Math.round(seconds/60);
  if(signatures.has(signature))continue;signatures.add(signature);
  const line=legs.flatMap(l=>l.line.length?l.line:[l.fromPoint,l.toPoint].filter(validPoint));
  if(line.length>40000)continue;
  out.push({line,seconds,metres:legs.reduce((sum,l)=>sum+l.metres,0),steps:[],transit});
 }
 return out.sort((a,b)=>a.seconds-b.seconds).slice(0,3);
}

export function tripNearbyReports(trip:Trip,reports:LocalReport[]):RouteMatch[]{
 if(!trip.transit)return nearbyReports(trip.line,reports);
 const byId=new Map<string,RouteMatch>();
 for(const leg of trip.transit.legs)if(leg.mode==='walk'){
  for(const match of nearbyReports(leg.line,reports)){
   if((byId.get(match.report.id)?.away??Infinity)>match.away)byId.set(match.report.id,match);
  }
 }
 return [...byId.values()];
}
export function tripHitsReport(trip:Trip,pin:AvoidPin){
 return trip.transit?trip.transit.legs.some(l=>l.mode==='walk'&&entersMarkedArea(l.line,pin)):entersMarkedArea(trip.line,pin);
}
