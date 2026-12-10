import {distance,validPoint,type Point} from './core.ts';

export type Maneuver={instruction:string;point?:Point;metres?:number};

export function routeClip(line:Point[],turn:Point,radius=34){
 if(line.length<2||!validPoint(turn))return null;
 const xScale=111320*Math.cos(turn[1]*Math.PI/180),yScale=110540;
 const xy=line.map(([x,y])=>[(x-turn[0])*xScale,(turn[1]-y)*yScale] as Point);
 const cum=[0];let nearest=Infinity,at=0;
 for(let i=1;i<xy.length;i++){
  const [ax,ay]=xy[i-1],[bx,by]=xy[i],dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy);
  cum.push(cum[i-1]+len);
  if(len<.01)continue;
  const t=Math.min(1,Math.max(0,-(ax*dx+ay*dy)/(len*len)));
  const d=Math.hypot(ax+t*dx,ay+t*dy);
  if(d<nearest){nearest=d;at=cum[i-1]+t*len;}
 }
 if(nearest>35||cum.at(-1)!<.1)return null;
 const low=Math.max(0,at-radius),high=Math.min(cum.at(-1)!,at+radius);
 function position(m:number):Point{
  const i=cum.findIndex(d=>d>=m);
  if(i<=0)return xy[0];
  const ratio=(m-cum[i-1])/(cum[i]-cum[i-1]||1),p=xy[i-1],q=xy[i];
  return [p[0]+ratio*(q[0]-p[0]),p[1]+ratio*(q[1]-p[1])];
 }
 const before=[position(low),...xy.filter((_,i)=>cum[i]>low&&cum[i]<at),position(at)];
 const after=[position(at),...xy.filter((_,i)=>cum[i]>at&&cum[i]<high),position(high)];
 return {before,after,centre:position(at),hasAfter:high-at>.2,hasBefore:at-low>.2};
}
export function turnPoint(value:unknown):Point|undefined{
 if(typeof value!=='string')return;
 const vals=value.split(',');if(vals.length!==2||vals.some(s=>!s.trim()))return;
 const [lat,lon]=vals.map(Number),point:Point=[lon,lat];
 return validPoint(point)?point:undefined;
}
export function metreText(m:number){
 if(!Number.isFinite(m)||m<0)return '';
 return m>=1000?(m/1000).toFixed(1)+' km':Math.round(m)+' m';
}
export type AvoidPin={point:Point;grade:'minor'|'major';extent?:'path'|'wide'};
export const sectorRadius=(p:AvoidPin)=>p.extent==='wide'?(p.grade==='major'?20:12):(p.grade==='major'?7:5);
export function exclusionRing(pin:AvoidPin):Point[]{
 const [x,y]=pin.point,r=sectorRadius(pin),dx=r/(111320*Math.cos(y*Math.PI/180)),dy=r/110540;
 return [[x-dx,y-dy],[x+dx,y-dy],[x+dx,y+dy],[x-dx,y+dy],[x-dx,y-dy]];
}
export function selectSectors(pins:AvoidPin[],start:Point,end:Point){
 const out:AvoidPin[]=[];
 for(const pin of [...pins].sort((a,b)=>sectorRadius(b)-sectorRadius(a))){
  if(out.length>=6)break;
  const radius=sectorRadius(pin);
  if(distance(pin.point,start)<radius+18||distance(pin.point,end)<radius+18||out.some(p=>distance(pin.point,p.point)<Math.min(radius,sectorRadius(p))))continue;
  out.push(pin);
 }
 return out;
}

// Test the actual marked square, not a 30 m proximity circle that can also touch the opposite path.
export function entersMarkedArea(line:Point[],pin:AvoidPin){
 const ring=exclusionRing(pin),[x0,y0]=ring[0],[x1,y1]=ring[2];
 const inside=([x,y]:Point)=>x>=x0&&x<=x1&&y>=y0&&y<=y1;
 for(let i=0;i<line.length;i++){
  const [x,y]=line[i];if(inside(line[i]))return true;if(i===0)continue;
  const [u,v]=line[i-1],dx=x-u,dy=y-v;
  let lo=0,hi=1;
  for(const [d,a,b] of [[dx,x0-u,x1-u],[dy,y0-v,y1-v]]){
   if(!d){if(a>0||b<0){lo=1;hi=0;break;}continue;}
   lo=Math.max(lo,Math.min(a/d,b/d));hi=Math.min(hi,Math.max(a/d,b/d));
   if(lo>hi)break;
  }
  if(lo<=hi)return true;
 }
 return false;
}
