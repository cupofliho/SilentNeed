import {distance,type Point} from './core.ts';
export type Place={name:string;point:Point;station?:string; detail?:string};
export function normalPlace(value:string){return value.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
export function postalCode(value:string){return value.normalize('NFKC').trim().match(/^(?:s(?:ingapore)?\s*\(?\s*)?(\d{6})\s*\)?$/i)?.[1]??null;}
export function placeRank(value:string,places:Place[],cap=8){
 const q=normalPlace(value),postal=postalCode(value);if(!q)return [];
 const parts=q.split(' ');
 const score=(p:Place)=>{
  const n=normalPlace(p.name);if(postal)return n.split(' ').includes(postal)?(n===postal?0:1):Infinity;
  if(n===q)return 0;
  if(n.startsWith(q+' '))return 1;
  if(p.station&&normalPlace(p.station)===q)return 2;
  if(n.includes(q))return 3;
  if(parts.every(w=>n.split(' ').some(t=>t.startsWith(w))))return 4;
  return Infinity;
 };
 return places.map((p,i)=>({p,i,score:score(p)})).filter(v=>Number.isFinite(v.score)).sort((a,b)=>a.score-b.score||a.i-b.i).slice(0,cap).map(v=>v.p);
}
export const placeId=(p:Place)=>normalPlace(p.name)+'|'+p.point.map(n=>n.toFixed(6)).join(',');
export function labelEntrances(places:Place[]){
 const groups=new Map<string,Place[]>();
 for(const p of places){
  const key=normalPlace(p.name),group=groups.get(key)??[];
  if(!group.some(other=>distance(other.point,p.point)<12))group.push(p);
  groups.set(key,group);
 }
 return [...groups.values()].flatMap(group=>group.map((p,i)=>group.length>1?
  {...p,detail:'Mapped pin '+(i+1)+' of '+group.length+' · '+p.point[1].toFixed(5)+', '+p.point[0].toFixed(5)}:p));
}
export function combinePlaces(query:string,local:Place[],remote:Place[],cap=8){
 const seen=new Set<string>();
 const postal=postalCode(query);
 const out=[...placeRank(query,local,cap*3),...remote].filter(p=>{
  const name=normalPlace(p.name);
  // Only offer exact six-digit matches for a postcode input; don't silently choose a similar block.
  if(postal&&!name.split(' ').includes(postal))return false;
  const id=postal?name:placeId(p);
  if(seen.has(id))return false;
  seen.add(id);return true;
 });
 return out.slice(0,cap);
}
