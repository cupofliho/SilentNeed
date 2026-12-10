import {readFileSync} from 'node:fs';
import {communityEnabled,list,photoPath,validId} from '../../../../../lib/community-store';
export const dynamic='force-dynamic';
export async function GET(req:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 if(!communityEnabled(req)||!validId(id))return new Response(null,{status:404});
 try{
  if(!list().some(r=>r.id===id&&r.hasPhoto&&!r.archivedAt))return new Response(null,{status:404});
  return new Response(new Uint8Array(readFileSync(photoPath(id))),{headers:{'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store','Content-Security-Policy':"default-src 'none'; sandbox"}});
 }catch{return new Response(null,{status:404});}
}
