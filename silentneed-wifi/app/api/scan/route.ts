import {fail,json,sameOrigin} from '../../../lib/server';
import {reportDraftPrompt} from '../../../lib/impact';
import {draftSchema,readReportDraft} from '../../../lib/report-draft';

export const dynamic='force-dynamic';
let last=0;
export function GET(){
 return Response.json({configured:!!process.env.GEMINI_API_KEY?.trim()},{headers:{'Cache-Control':'no-store'}});
}
export async function POST(req:Request){
 if(!sameOrigin(req))return fail('Invalid request origin.',403);
 const key=process.env.GEMINI_API_KEY?.trim();
 if(!key)return fail('Gemini is not set up. You can choose the impact manually.',503);
 let b;try{b=await json(req,445000);}catch{return fail('Could not read the photo. Choose a different image.',400);}
 if(typeof b.data!=='string'||b.data.length>440000||b.data.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(b.data)||
    typeof b.notes!=='string'||b.notes.length>240)return fail('Use a supported photo and notes of up to 240 characters.',400);
 const photo=Buffer.from(b.data,'base64');
 if(photo.length<8||photo[0]!==255||photo[1]!==216||photo[2]!==255||photo.at(-2)!==255||photo.at(-1)!==217)return fail('Could not read the prepared photo.',400);
 if(Date.now()-last<2500)return fail('Wait a few seconds before trying Gemini again.',429);last=Date.now();
 try{
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',{
   method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},
   body:JSON.stringify({contents:[{parts:[{text:reportDraftPrompt(b.notes.trim())},{inline_data:{mime_type:'image/jpeg',data:b.data}}]}],
    generationConfig:{responseMimeType:'application/json',responseSchema:draftSchema}}),
   signal:AbortSignal.any([req.signal,AbortSignal.timeout(20000)]),cache:'no-store',redirect:'error'
  });
  if(!response.ok)return fail(response.status===429?'Gemini is busy or the quota was reached. Choose the impact manually or try later.':'Gemini could not analyze this report. Choose the impact manually.',502);
  const j=await response.json();
  const raw=j.candidates?.[0]?.content?.parts?.map((part:{text?:string})=>part.text??'').join('')??'';
  const advice=readReportDraft(JSON.parse(raw));
  if(!advice)return fail('Gemini did not return a usable assessment. Choose the impact manually.',502);
  return Response.json(advice,{headers:{'Cache-Control':'no-store'}});
 }catch{return fail('Analysis did not complete. You can still choose the impact manually.',502);}
}
