import {randomUUID} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync,renameSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {validPoint} from './core';
import {validKind} from './local';
import {readCaseDraft} from './report-draft';
import type {SharedReport} from './community';

const root=()=>join(process.cwd(),'.silentneed-data');
const path=()=>join(root(),'community.json');
export const validId=(id:string)=>/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id);
export const photoPath=(id:string)=>join(root(),id+'.jpg');
export function list():SharedReport[]{
 try{return JSON.parse(readFileSync(path(),'utf8')) as SharedReport[];}
 catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return [];throw e;}
}
export function save(reports:SharedReport[]){
 mkdirSync(root(),{recursive:true,mode:0o700});
 const tmp=join(root(),randomUUID()+'.tmp');
 try{writeFileSync(tmp,JSON.stringify(reports),{mode:0o600});renameSync(tmp,path());}
 finally{try{unlinkSync(tmp);}catch{}}
}
export function newReport(b:Record<string,unknown>,now=Date.now()):{report:SharedReport;photo:Buffer|null}|null{
 if(!validPoint(b.point)||!validKind(b.kind)||typeof b.note!=='string'||b.note.length>240||
 (b.grade!=='major'&&b.grade!=='minor')||(b.extent!=='path'&&b.extent!=='wide')||
 (b.demo!==true&&b.demo!==false))return null;
 const draft=b.caseDraft==null?null:readCaseDraft(b.caseDraft);
 if(b.caseDraft!=null&&!draft)return null;
 let photo:Buffer|null=null;
 if(b.photo!==null&&b.photo!==undefined){
  if(typeof b.photo!=='string'||b.photo.length>440000||!/^[A-Za-z0-9+/]+={0,2}$/.test(b.photo)||b.photo.length%4!==0)return null;
  photo=Buffer.from(b.photo,'base64');
  if(photo.length<8||photo[0]!==255||photo[1]!==216||photo[2]!==255||photo.at(-2)!==255||photo.at(-1)!==217)return null;
 }else if(b.note.trim().length<8)return null;
 return {photo,report:{id:randomUUID(),point:b.point,kind:b.kind,note:b.note.trim(),grade:b.grade,extent:b.extent,created:now,checked:now,state:'active',hasPhoto:!!photo,demo:b.demo,...(draft?{caseDraft:draft}:{})}};
}
export function create(report:SharedReport,photo:Buffer|null,reports:SharedReport[]){
 mkdirSync(root(),{recursive:true,mode:0o700});
 const path=photoPath(report.id);
 if(photo)writeFileSync(path,photo,{mode:0o600,flag:'wx'});
 try{save([report,...reports]);}catch(e){if(photo)try{unlinkSync(path);}catch{}throw e;}
}
export function communityEnabled(req:Request){
 if(process.env.SILENTNEED_HOSTED_DEMO==='1'||process.env.SILENTNEED_LAN!=='1')return false;
 // Keep the demo API off public hostnames, forwarded requests, and public-address hosts.
 if(req.headers.has('forwarded'))return false;
 try{
  const host=new URL('http://'+req.headers.get('host')).hostname;
  if(host==='localhost'||host==='127.0.0.1'||host==='[::1]')return true;
  if(!/^\d+\.\d+\.\d+\.\d+$/.test(host))return false;
  const [a,b]=host.split('.').map(Number);
  return a===10||(a===172&&b>=16&&b<=31)||(a===192&&b===168);
 }catch{return false;}
}
