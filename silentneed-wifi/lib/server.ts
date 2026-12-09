export const fail=(error:string,status:number)=>Response.json({error},{status});
export async function json(req:Request,max=4200000):Promise<Record<string,unknown>>{
  const reader=req.body?.getReader();
  if(!reader) throw new Error('Missing request body');
  const decoder=new TextDecoder(); let size=0, raw='';
  while(true){const {value,done}=await reader.read();if(done)break;
    size+=value.byteLength;if(size>max){void reader.cancel();throw new Error('Body too large');}
    raw+=decoder.decode(value,{stream:true});
  }
  const parsed=JSON.parse(raw+decoder.decode());
  if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new Error('Invalid JSON');
  return parsed;
}
export function sameOrigin(req:Request){
  const origin=req.headers.get('origin'),host=req.headers.get('host');
  if(!origin)return req.headers.get('sec-fetch-site')!=='cross-site';
  try{return new URL(origin).host===host && req.headers.get('sec-fetch-site')!=='cross-site';}catch{return false;}
}
