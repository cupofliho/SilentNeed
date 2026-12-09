import {distance,nearLine,validPoint,type Point} from './core.ts';
import {decodeShape,type LocalReport} from './local.ts';
import {turnPoint,entersMarkedArea,type Maneuver,type AvoidPin} from './turn.ts';
import type {TransitMode,TransitPlan} from './transit.ts';
export type Trip={transit?:TransitPlan;line:Point[];steps:string[];maneuvers?:Maneuver[];metres:number;seconds:number};
export type RouteMode='estimate'|'walking'|TransitMode;
export type RouteMatch={report:LocalReport;away:number;along:number};
export const ROUTE_CORRIDOR_METRES=30;
export function nearbyReports(line:Point[],reports:LocalReport[],radius=ROUTE_CORRIDOR_METRES):RouteMatch[]{
 if(line.length<2||reports.length===0)return [];
 const segments:{a:Point;b:Point;dx:number;dy:number;xScale:number;length:number;offset:number}[]=[];let offset=0;
 for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i],xScale=111320*Math.cos((a[1]+b[1])*Math.PI/360),dx=(b[0]-a[0])*xScale,dy=(b[1]-a[1])*110540,length=Math.hypot(dx,dy);
   if(length<0.01)continue;segments.push({a,b,dx,dy,xScale,length,offset});offset+=length;
 }
 const found:RouteMatch[]=[];
 for(const report of reports){
   let nearest=Number.POSITIVE_INFINITY, along=0;
   for(const s of segments){
     const x=(report.point[0]-s.a[0])*s.xScale,y=(report.point[1]-s.a[1])*110540;
     if(x<Math.min(0,s.dx)-radius||x>Math.max(0,s.dx)+radius||y<Math.min(0,s.dy)-radius||y>Math.max(0,s.dy)+radius)continue;
     const t=Math.min(1,Math.max(0,(x*s.dx+y*s.dy)/(s.length*s.length)));
     const away=Math.hypot(x-t*s.dx,y-t*s.dy);
     if(away<nearest){nearest=away;along=s.offset+t*s.length;}
   }
   if(nearest<=radius)found.push({report,away:nearest,along});
 }
 return found.sort((a,b)=>a.along-b.along);
}
export function selectExclusions(points:Point[],start:Point,end:Point) {
 const included:Point[]=[];
 for(const p of points){
   if(included.length>=6)break;
   if(distance(p,start)<35||distance(p,end)<35||included.some(q=>distance(p,q)<28))continue;
   included.push(p);
 }
 return included;
}
function record(value:unknown):Record<string,unknown>{
 return value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
}
export function readBfaTrip(value:unknown):Trip|null{
 const data=record(value),summary=record(data.route_summary);
 if((data.status!==0&&data.status!=='0')||typeof data.route_geometry!=='string')return null;
 const metres=summary.total_distance,seconds=summary.total_time;
 if(typeof metres!=='number'||typeof seconds!=='number'||!Number.isFinite(metres)||!Number.isFinite(seconds)||metres<=0||seconds<=0)return null;
 try{
  const line=decodeShape(data.route_geometry,5);
  if(line.length<2||line.length>24000||!line.every(validPoint))return null;
  const maneuvers:Maneuver[]=(Array.isArray(data.route_instructions)?data.route_instructions:[]).flatMap(row=>{
   if(!Array.isArray(row)||typeof row[9]!=='string')return [];
   const m:Maneuver={instruction:row[9].slice(0,300),point:turnPoint(row[3])};
   if(typeof row[2]==='number'&&Number.isFinite(row[2])&&row[2]>=0)m.metres=row[2];
   return [m];
  }).slice(0,150);
  return {line,metres,seconds,steps:maneuvers.map(m=>m.instruction),maneuvers};
 }catch{return null;}
}
export function readValhallaTrips(value:unknown):Trip[]{
 const top=record(value);
 const sources=[top.trip,...(Array.isArray(top.alternates)?top.alternates.slice(0,2).map(value=>record(value).trip):[])];
 return sources.flatMap(raw=>{
  const trip=record(raw),summary=record(trip.summary),legs=Array.isArray(trip.legs)?trip.legs:[];
  const km=summary.length,seconds=summary.time;
  if(typeof km!=='number'||typeof seconds!=='number'||!Number.isFinite(km)||!Number.isFinite(seconds)||km<=0||seconds<=0)return [];
  try{
   const line:Point[]=[],maneuvers:Maneuver[]=[];
   for(const rawLeg of legs){
    const leg=record(rawLeg),shape=decodeShape(leg.shape as string);
    line.push(...shape);
    for(const step of Array.isArray(leg.maneuvers)?leg.maneuvers:[]){
     const m=record(step),idx=m.begin_shape_index;
     if(maneuvers.length>=150||typeof m.instruction!=='string')continue;
     const point=typeof idx==='number'&&Number.isInteger(idx)&&idx>=0&&validPoint(shape[idx])?shape[idx]:undefined;
     const metres=typeof m.length==='number'&&Number.isFinite(m.length)&&m.length>=0?m.length*1000:undefined;
     maneuvers.push({instruction:m.instruction.slice(0,300),point,metres});
    }
   }
   return line.length>=2&&line.length<=24000&&line.every(validPoint)?[{line,steps:maneuvers.map(m=>m.instruction),maneuvers,metres:km*1000,seconds}]:[];
  }catch{return [];}
 });
}
export function readOneMapPlaces(value:unknown):{name:string;point:Point}[]{
 const input=record(value).results;
 if(!Array.isArray(input))return [];
 const out:{name:string;point:Point}[]=[];
 for(const row of input.slice(0,15)){
   const r=record(row),lon=r.LONGITUDE,lat=r.LATITUDE,label=r.ADDRESS;
   if(typeof lon!=='string'||!lon.trim()||typeof lat!=='string'||!lat.trim()||typeof label!=='string'||!label.trim())continue;
   const name=label.trim().slice(0,180),point:Point=[Number(lon),Number(lat)];
   if(validPoint(point)&&!out.some(p=>p.name===name))out.push({name,point});
   if(out.length===6)break;
 }
 return out;
}

export function sameTrip(a:Trip,b:Trip){
 if(Math.abs(a.metres-b.metres)>35)return false;
 const sample=(line:Point[])=>line.filter((_,i)=>i===0||i===line.length-1||i%Math.max(1,Math.floor(line.length/16))===0);
 return sample(a.line).every(p=>nearLine(p,b.line,8))&&sample(b.line).every(p=>nearLine(p,a.line,8));
}
export function selectTripOptions(baseline:Trip[],detours:Trip[],pins:(Point|AvoidPin)[]){
 const flags=(route:Trip)=>pins.map(pin=>Array.isArray(pin)?nearLine(pin,route.line,30):entersMarkedArea(route.line,pin));
 const ranked:{route:Trip;flags:boolean[];major:number;hits:number}[]=[];
 for(const route of [...detours,...baseline]){
   const f=flags(route),hits=f.filter(Boolean).length,major=f.filter((hit,i)=>{const pin=pins[i];return hit&&(Array.isArray(pin)||pin.grade==='major')}).length;
   if(!ranked.some(x=>sameTrip(route,x.route)&&f.every((value,i)=>x.flags[i]===value)))ranked.push({route,flags:f,major,hits});
 }
 ranked.sort((a,b)=>Number(!!a.hits)-Number(!!b.hits)||a.major-b.major||a.hits-b.hits||a.route.seconds-b.route.seconds);
 return ranked.slice(0,3).map(v=>v.route);
}
