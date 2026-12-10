import {createHash} from 'node:crypto';
import {boardCapacity,visibleBoard} from '../../../lib/community';
import {isFollowUpAction,updateFollowUp} from '../../../lib/follow-up';
import {fail,json,sameOrigin} from '../../../lib/server';
import {communityEnabled,create,list,newReport,save,validId} from '../../../lib/community-store';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store'};
export function GET(req:Request){
 if(process.env.SILENTNEED_HOSTED_DEMO==='1')return Response.json({enabled:true,sandbox:true,reports:[]},{headers});
 if(!communityEnabled(req))return Response.json({enabled:false,reports:[]},{headers});
 try{
  const body=JSON.stringify({enabled:true,reports:visibleBoard(list())});
  const etag='"'+createHash('sha256').update(body).digest('base64url')+'"';
  const responseHeaders={'Cache-Control':'private, no-cache',ETag:etag,'Content-Type':'application/json'};
  if(req.headers.get('if-none-match')===etag)return new Response(null,{status:304,headers:responseHeaders});
  return new Response(body,{headers:responseHeaders});
 }
 catch{return fail('Shared reports are temporarily unavailable.',503);}
}
export async function POST(req:Request){
 if(!communityEnabled(req))return fail('Shared reports are off. Start the Wi-Fi demo on the host computer.',403);
 if(!req.headers.get('origin')||!sameOrigin(req))return fail('Open SilentNeed on the same address before posting.',403);
 let b;try{b=await json(req,445000);}catch{return fail('Could not read the report or its photo is too large.',400);}
 try{
  const reports=list();
  if(b.action==='add'){
   const room=boardCapacity(reports,Date.now());
   if(!room)return fail('The active board has reached its 100-report limit. Old cleared reports must be eligible for archive before another can be added.',409);
   const record=newReport(b);
   if(!record)return fail('Choose a location and add either a photo or a description of at least eight characters.',400);
   create(record.report,record.photo,room);
   return Response.json({report:record.report},{status:201,headers});
  }
  if((b.action!=='active'&&b.action!=='cleared'&&!isFollowUpAction(b.action))||typeof b.id!=='string'||!validId(b.id))return fail('Invalid update.',400);
  const previous=reports.find(r=>r.id===b.id);
  if(!previous||previous.archivedAt)return fail('That shared report no longer exists.',404);
  if(isFollowUpAction(b.action)){
   const updated=updateFollowUp(previous,b,Date.now());
   if('error' in updated)return fail(updated.error,updated.status);
   save(reports.map(r=>r.id===updated.report.id?updated.report:r));
   return Response.json(updated,{headers});
  }
  if(b.expectedChecked!==undefined&&b.expectedChecked!==previous.checked)return fail('Someone updated this report. Wait for it to refresh and check its status before trying again.',409);
  if(b.action!=='active'&&b.action!=='cleared')return fail('Invalid update.',400);
  const checked=Math.max(Date.now(),previous.checked+1);
  const report={...previous,state:b.action,checked,...(b.action==='active'&&previous.state==='cleared'?{reopenedAt:checked}:{})} as const;
  save(reports.map(r=>r.id===report.id?report:r));
  return Response.json({report},{headers});
 }catch{return fail('The host could not save this change.',503);}
}
