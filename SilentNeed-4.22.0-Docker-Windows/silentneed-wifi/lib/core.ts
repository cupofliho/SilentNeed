export type Point=[number,number]; // longitude, latitude
export type Profile='wheelchair'|'elderly'|'vision';
export type Report={id:string;lon:number;lat:number;kind:string;status:string;note:string;updated_at:string};
export const kinds=['stairs','obstruction','steep','missing_rail','missing_tactile','missing_rest'] as const;
export function validPoint(p:unknown):p is Point{return Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=103.55&&p[0]<=104.1&&p[1]>=1.15&&p[1]<=1.5;}
export function distance(a:Point,b:Point){const x=(a[0]-b[0])*111320*Math.cos((a[1]+b[1])*Math.PI/360),y=(a[1]-b[1])*110540;return Math.hypot(x,y);}
export function nearLine(p:Point,line:Point[],radius=25){return line.some((a,i)=>{const b=line[i+1];if(!b)return distance(p,a)<=radius;const x=b[0]-a[0],y=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)));return distance(p,[a[0]+t*x,a[1]+t*y])<=radius;});}
export function assess(line:Point[],reports:Report[],profile:Profile){const relevant=reports.filter(r=>r.status==='verified'&&nearLine([r.lon,r.lat],line));const critical=relevant.filter(r=>r.kind==='obstruction'||profile==='wheelchair'&&['stairs','steep'].includes(r.kind));return {warnings:relevant,critical:critical.length,penalty:relevant.length*120+critical.length*10000};}
export function summary(reports:Report[]){const verified=reports.filter(r=>r.status==='verified');return {verified:verified.length,pending:reports.filter(r=>r.status==='pending').length,resolved:reports.filter(r=>r.status==='resolved').length,grade:'Not rated',reason:'Representative audited infrastructure denominator unavailable'};}
