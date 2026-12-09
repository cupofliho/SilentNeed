import {validPoint, type Point} from './core.ts';
export const categories={obstruction:'Blocked path',stairs:'Stairs / high kerb',steep:'Steep slope',missing_rail:'Missing handrail',missing_tactile:'Tactile paving issue',missing_rest:'No resting place',lift:'Lift out of service',crossing:'Crossing access issue',signage:'Missing or unclear signs',other:'Other'} as const;
export type Kind=keyof typeof categories;
export type LocalReport={id:string;point:Point;kind:Kind;note:string;grade:'minor'|'major';extent?:'path'|'wide';created:number};
export const validKind=(k:unknown):k is Kind=>typeof k==='string'&&Object.hasOwn(categories,k);
export const storageKey='silentneed.obstructions.v1';
export function loadReports(value:string|null):LocalReport[]{
  try{const parsed:unknown=JSON.parse(value??'[]');if(!Array.isArray(parsed))return [];
    return parsed.filter((r):r is LocalReport=>!!r&&typeof r==='object'&&typeof r.id==='string'&&validPoint(r.point)&&validKind(r.kind)&&typeof r.note==='string'&&r.note.length<=240&&['minor','major'].includes(r.grade)&&(r.extent===undefined||r.extent==='path'||r.extent==='wide')&&Number.isFinite(r.created)&&r.created>0&&r.created<=8640000000000000).slice(0,300);
  }catch{return []}
}
export function score(reports:LocalReport[]):number|null{
  return reports.length?Math.min(100,reports.reduce((sum,r)=>sum+(r.grade==='major'?20:8),0)):null;
}
export function decodeShape(shape:string,precision:5|6=6):Point[]{
  if(typeof shape!=='string'||shape.length>150000)throw new Error('Bad route shape');
  let i=0,lat=0,lon=0;const out:Point[]=[];const scale=10**precision;
  function next(){let n=0,shift=0,c:number;do{if(i>=shape.length||shift>30)throw new Error('Bad route shape');c=shape.charCodeAt(i++)-63;if(c<0||c>63)throw new Error('Bad route shape');n|=(c&31)<<shift;shift+=5;}while(c>=32);return n&1?~(n>>1):n>>1;}
  while(i<shape.length){lat+=next();lon+=next();out.push([lon/scale,lat/scale]);}
  return out;
}
type Ring=number[][];type Polygon=Ring[];
export type Area={name:string;point:Point;polygons:Polygon[]};
function inRing([x,y]:Point,ring:Ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xi,yi]=ring[i], [xj,yj]=ring[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside;}return inside;}
export function inArea(point:Point,area:Area){return area.polygons.some(([outer,...holes])=>inRing(point,outer)&&!holes.some(ring=>inRing(point,ring)));}
export function areaName(point:Point,areas:Area[]){return areas.find(a=>inArea(point,a))?.name??'Outside mapped areas';}
