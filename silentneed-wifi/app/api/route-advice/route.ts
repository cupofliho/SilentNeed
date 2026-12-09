import {fail,json,sameOrigin} from '../../../lib/server';
import {adviceInput,readAdvice} from '../../../lib/advice';
let last=0;
export async function POST(req:Request){
 if(!sameOrigin(req))return fail('Invalid request origin.',403);
 const key=process.env.GEMINI_API_KEY?.trim();
 if(!key)return fail('Gemini is optional. Add GEMINI_API_KEY to use the comparison; the route labels already work without it.',503);
 let body;try{body=await json(req,1400)}catch{return fail('Invalid comparison.',400)}
 const list=adviceInput(body.options);if(!list)return fail('At least two routes must avoid the marked area before they can be compared.',400);
 if(Date.now()-last<2500)return fail('Please wait a few seconds before comparing again.',429);last=Date.now();
 try{
  const url='https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';
  const prompt='Compare only the listed numbered routes, which have already been filtered geometrically to avoid a reported area. Prefer fewer nearby reports when the time cost is small (around two minutes or less); otherwise consider the shorter option. Counts are not a guarantee of safe access. Never create a route, crossing, navigation instruction, or safety claim. Return only JSON {route:number,reason:"quicker"|"fewer"} with the actual route id. Pick a matching reason. Options: '+JSON.stringify(list);
  const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{responseMimeType:'application/json',maxOutputTokens:160}}),signal:AbortSignal.timeout(12000),redirect:'error'});
  if(!res.ok)return fail('AI comparison is unavailable. You can still use the route labels and ETAs.',502);
  const data=await res.json();
  const candidate=JSON.parse(data.candidates?.[0]?.content?.parts?.filter((p:{thought?:boolean})=>!p.thought).map((p:{text?:string})=>p.text??'').join('')??'{}');
  const advice=readAdvice(candidate,list);
  if(!advice)return fail('Gemini did not return a usable comparison. The route labels remain available.',502);
  return Response.json(advice);
 }catch{return fail('AI comparison is unavailable. Use the route labels and ETAs.',502);}
}
