import {normalPlace,type Place} from './places.ts';
import {nearLine,type Point} from './core.ts';
export type LiftNotice={station:string;code:string;liftId:string;description:string};
export function readLifts(data:unknown):LiftNotice[]|null{
 if(!data||typeof data!=='object'||!('value' in data)||!Array.isArray(data.value))return null;
 const out:LiftNotice[]=[];const seen=new Set<string>();
 for(const r of data.value.slice(0,300)){
  if(!r||typeof r!=='object'||typeof r.StationName!=='string'||typeof r.StationCode!=='string')continue;
  const station=r.StationName.trim(),code=r.StationCode.trim();if(!station||!code)continue;
  const description=typeof r.LiftDesc==='string'?r.LiftDesc.trim().slice(0,240):'';
  const liftId=typeof r.LiftID==='string'?r.LiftID.trim().slice(0,48):'';
  const k=code+'|'+liftId+'|'+description;if(seen.has(k))continue;seen.add(k);
  out.push({station:station.slice(0,100),code:code.slice(0,24),description,liftId});
 }
 return data.value.length&&!out.length?null:out;
}
const stationKey=(name:string)=>normalPlace(name).replace(/\b(?:mrt|lrt|station)\b/g,'').trim().replace(/\s+/g,' ');
export function liftNoticesNear(line:Point[],notices:LiftNotice[],exits:Place[]){
 const near=new Set(exits.filter(e=>e.station&&nearLine(e.point,line,80)).map(e=>stationKey(e.station!)));
 return notices.filter(n=>near.has(stationKey(n.station)));
}
