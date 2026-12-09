import {fail,json,sameOrigin} from '../../../lib/server';
import {readOneMapPlaces} from '../../../lib/trip';
import {postalCode} from '../../../lib/places';
export async function POST(req:Request){
 if(!sameOrigin(req))return fail('Invalid request origin.',403);
 let body;try{body=await json(req,1024)}catch{return fail('Invalid search.',400)}
 if(typeof body.query!=='string'||body.query.trim().length<3||body.query.length>140)return fail('Enter a place name or address (at least 3 characters).',400);
 const key=process.env.ONEMAP_TOKEN?.trim();
 if(!key)return fail('Full addresses and postal codes need your OneMap token. MRT and LRT exits below work without it.',503);
 const url=new URL('https://www.onemap.gov.sg/api/common/elastic/search');
 url.searchParams.set('searchVal',postalCode(body.query)??body.query.trim());url.searchParams.set('returnGeom','Y');url.searchParams.set('getAddrDetails','Y');url.searchParams.set('pageNum','1');
 try{
   const r=await fetch(url,{headers:{Authorization:key},signal:AbortSignal.timeout(9000),cache:'no-store',redirect:'error'});
   const data=await r.json().catch(()=>null);
   if(r.status===401||r.status===403||typeof data?.error==='string'&&/token|auth/i.test(data.error))return fail('OneMap rejected the token. Generate a fresh token and restart.',503);
   if(r.status===429)return fail('Search limit reached. Try a map pin or coordinates.',429);
   if(!r.ok||!data)return fail('Address search is unavailable right now. Try a map pin.',502);
   return Response.json({places:readOneMapPlaces(data)});
 }catch{return fail('Address search is unavailable right now. Try a map pin.',502)}
}
