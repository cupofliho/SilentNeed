import {validPoint,type Point} from './core.ts';
import {CHECK_WINDOW,reportState,type SharedReport} from './community.ts';
import {tripHitsReport} from './transit.ts';
import type {RouteMatch,Trip} from './trip.ts';

export const PIN_CHECKS_KEY='silentneed.pin-checks.v1';
export type OnSiteResult='step-free-seen'|'barrier-seen';
export type PinCheck={point:Point;result:OnSiteResult;at:number};
const MAX_CHECKS=80;
export function checklistPinId(point:Point){return point.map(n=>n.toFixed(6)).join(',');}
export function readPinChecks(raw:string|null):PinCheck[]{
 try{
  const list:unknown=JSON.parse(raw??'[]');
  if(!Array.isArray(list))return [];
  return list.filter((r):r is PinCheck=>r&&validPoint(r.point)&&(r.result==='step-free-seen'||r.result==='barrier-seen')&&Number.isFinite(r.at)&&r.at>0&&r.at<=8640000000000000).slice(0,MAX_CHECKS);
 }catch{return [];}
}
export function pinCheckAt(checks:PinCheck[],point:Point,now:number){
 const item=checks.find(r=>checklistPinId(r.point)===checklistPinId(point));
 if(!item||item.at>now+60000)return null;
 return {...item,stale:now-item.at>=CHECK_WINDOW};
}
export function recordPinCheck(checks:PinCheck[],point:Point,result:OnSiteResult|null,now:number):PinCheck[]{
 const remaining=checks.filter(r=>checklistPinId(r.point)!==checklistPinId(point));
 return (result?[{point,result,at:now},...remaining]:remaining).slice(0,MAX_CHECKS);
}
const keyKinds=new Set(['crossing','stairs','steep','lift','obstruction']);
export function checklistEvidence(route:Trip,nearby:RouteMatch[],old:RouteMatch[],shared:SharedReport[],now:number){
 const byId=new Map(shared.map(r=>[r.id,r]));
 const hits=[...nearby,...old].filter(x=>keyKinds.has(x.report.kind));
 const unique=new Map(hits.map(x=>[x.report.id,x]));
 return [...unique.values()].flatMap(hit=>{
  const record=byId.get(hit.report.id);
  const state=record?reportState(record,now):null;
  if(state==='cleared')return [];
  return [{hit,record,state,onPath:tripHitsReport(route,hit.report)}];
 }).sort((a,b)=>Number(b.onPath)-Number(a.onPath)||Number(a.state==='stale')-Number(b.state==='stale')||a.hit.along-b.hit.along);
}
