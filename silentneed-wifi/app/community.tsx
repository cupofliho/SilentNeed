'use client';
import {useEffect,useRef,useState} from 'react';
import {categories,validKind} from '../lib/local';
import {isFollowUpAction,updateFollowUp} from '../lib/follow-up';
import {readCaseDraft} from '../lib/report-draft';
import {validPoint} from '../lib/core';
import {checkAge,reportState,stateLabel,type SharedReport} from '../lib/community';
export async function encodePhoto(file:File):Promise<string>{
 if(file.size>15000000||!file.type.startsWith('image/'))throw Error('Use a photo under 15 MB.');
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;
  await img.decode().catch(()=>{throw Error('This phone’s photo format could not be read. Try a JPG or PNG.');});
  const scale=Math.min(1,900/Math.max(img.naturalWidth,img.naturalHeight));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('This browser could not prepare the photo.');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  for(const quality of [.78,.60,.40]){
   const encoded=canvas.toDataURL('image/jpeg',quality).split(',')[1];
   if(encoded&&encoded.length<=440000)return encoded;
  }
  throw Error('Try a smaller photo.');
 }finally{URL.revokeObjectURL(url);}
}
type Practice=SharedReport&{photo:string|null};
const practiceKey='silentneed.judge.practice.v1';
function practiceReports():Practice[]{
 try{const rows=JSON.parse(sessionStorage.getItem(practiceKey)??'[]');return Array.isArray(rows)?rows.filter(r=>r&&validPoint(r.point)&&validKind(r.kind)&&typeof r.id==='string'&&(r.photo===null||typeof r.photo==='string'&&/^[A-Za-z0-9+/]+={0,2}$/.test(r.photo))).slice(0,8):[];}catch{return [];}
}
export function useCommunity(){
 const [reports,setReports]=useState<SharedReport[]>([]),[enabled,setEnabled]=useState(false),[unavailable,setUnavailable]=useState(false),[now,setNow]=useState(Date.now);
 const generation=useRef(0),practice=useRef<Practice[]|null>(null);
 const [sandbox,setSandbox]=useState(false);
 const [syncedAt,setSyncedAt]=useState<number|null>(null);
 useEffect(()=>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  let disposed=false, busy=false, etag='';
  const controller=new AbortController();
  const schedule=()=>{if(!disposed&&practice.current===null)timer=setTimeout(refresh,document.hidden?45000:4000);};
  async function refresh(){
   clearTimeout(timer);if(disposed||busy||practice.current!==null)return;
   busy=true;const request=++generation.current;
   try{
    const r=await fetch('/api/community',{cache:'no-store',headers:etag?{'If-None-Match':etag}:undefined,signal:AbortSignal.any([controller.signal,AbortSignal.timeout(12000)])});
    if(disposed||request!==generation.current)return;
    if(r.status===304){setUnavailable(false);setSyncedAt(Date.now());return;}
    if(!r.ok)throw Error();
    const d=await r.json();
    if(disposed||request!==generation.current)return;
    setEnabled(d.enabled);setUnavailable(false);setSyncedAt(Date.now());etag=r.headers.get('etag')??'';
    if(d.sandbox===true){practice.current=practiceReports();setSandbox(true);setReports(practice.current);return;}
    setReports(d.reports);
   }catch{if(!disposed&&request===generation.current)setUnavailable(true);}
   finally{busy=false;if(!disposed)setNow(Date.now());schedule();}
  }
  const onVisible=()=>{if(!document.hidden)void refresh();};
  document.addEventListener('visibilitychange',onVisible);
  void refresh();
  return()=>{disposed=true;controller.abort();clearTimeout(timer);document.removeEventListener('visibilitychange',onVisible);};
 },[]);
 async function send(payload:Record<string,unknown>){
  if(practice.current!==null){
   const now=Date.now();
   let report:Practice;
   let next:Practice[];
   if(payload.action==='add'){
    if(practice.current.length>=8)throw Error('This judge session can hold up to eight practice reports.');
    if(!validPoint(payload.point)||!validKind(payload.kind)||typeof payload.note!=='string'||(payload.photo!==null&&(typeof payload.photo!=='string'||payload.photo.length>440000))||payload.photo===null&&payload.note.trim().length<8||(payload.grade!=='minor'&&payload.grade!=='major'))throw Error('Check the practice location, photo and impact.');
    const draft=payload.caseDraft==null?null:readCaseDraft(payload.caseDraft);
    if(payload.caseDraft!=null&&!draft)throw Error('Check the proposed case description and next step.');
    report={...(draft?{caseDraft:draft}:{}),id:crypto.randomUUID?.()??String(now),point:payload.point,kind:payload.kind,note:payload.note.trim().slice(0,240),grade:payload.grade,extent:payload.extent==='wide'?'wide':'path',created:now,checked:now,state:'active',hasPhoto:typeof payload.photo==='string',demo:true,photo:typeof payload.photo==='string'?payload.photo:null};
    next=[report,...practice.current];
   }else{
    const existing=practice.current.find(r=>r.id===payload.id);
    if(!existing)throw Error('That practice report is unavailable.');
    if(isFollowUpAction(payload.action)){
     const result=updateFollowUp(existing,payload,now);
     if('error' in result)throw Error(result.error);
     report=result.report;
    }else{
     if(payload.action!=='active'&&payload.action!=='cleared')throw Error('Invalid report action.');
     if(payload.expectedChecked!==undefined&&payload.expectedChecked!==existing.checked)throw Error('This practice report has changed. Review it before trying again.');
     const at=Math.max(now,existing.checked+1);
     report={...existing,state:payload.action,checked:at,...(payload.action==='active'&&existing.state==='cleared'?{reopenedAt:at}:{})};
    }
    next=practice.current.map(r=>r.id===report.id?report:r);
   }
   try{sessionStorage.setItem(practiceKey,JSON.stringify(next));}catch{throw Error('This browser could not save another practice photo. Try a smaller one.');}
   practice.current=next;setReports(next);setNow(now);return report;
  }
  const r=await fetch('/api/community',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(12000)});
  const d=await r.json();
  if(!r.ok)throw Error(d.error??'Could not update the report.');
  const report=d.report as SharedReport;
  generation.current++;
  setReports(old=>old.some(x=>x.id===report.id)?old.map(x=>x.id===report.id?report:x):[report,...old]);
  setNow(Date.now());
  return report;
 }
 return {reports,enabled,unavailable,now,syncedAt,sandbox,photoFor:(id:string)=>practice.current?.find(r=>r.id===id)?.photo??'',send};
}
export function SharedDetail({report,now,update,allowDemo,practicePhoto}:{report:SharedReport;practicePhoto?:string;now:number;update:(state:'active'|'cleared',expectedChecked:number)=>Promise<unknown>;allowDemo:boolean}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[confirm,setConfirm]=useState<number|null>(null);
 const state=reportState(report,now);
 const checked=new Date(report.checked).toLocaleString('en-SG',{timeZone:'Asia/Singapore',dateStyle:'medium',timeStyle:'short'})+' SGT';
 function askClear(){setConfirm(report.checked);setMessage('');}
 async function change(next:'active'|'cleared'){setBusy(true);setMessage('');try{await update(next,next==='cleared'?confirm??report.checked:report.checked);setConfirm(null);setMessage(next==='active'?'Community check recorded.':'Reported cleared. Automatic detours no longer use this report.');}catch(e){setConfirm(null);setMessage(e instanceof Error?e.message:'Update failed.');}finally{setBusy(false);}}
 return <div className="community-detail">
 <div className="report-check" data-state={state}>
  <strong>{stateLabel(report,now)} · {checkAge(report,now)}</strong>
  <span>Last community check: {checked}</span>
  <span>{state==='stale'?'Too old for automatic detours.':state==='cleared'?'Not used for detours. Access is not verified.':'Used for detours when it matches your avoidance setting.'}</span>
 </div>
 {practicePhoto?<img loading="lazy" src={'data:image/jpeg;base64,'+practicePhoto} alt={'Reported '+categories[report.kind].toLowerCase()}/>:report.hasPhoto&&<a href={'/api/community/'+report.id+'/photo'} target="_blank" rel="noreferrer"><img loading="lazy" src={'/api/community/'+report.id+'/photo'} alt={'Reported '+categories[report.kind].toLowerCase()}/></a>}
 <p>{report.demo?'Practice only. Not a real obstruction.':report.hasPhoto?'Community observation. Photo may be older than the last check.':'Notes only. Not independently verified.'}</p>
 {(!report.demo||allowDemo)&&(confirm!==null?<div className="clear-confirm">
  <p>Only confirm if you checked the exact location and saw the barrier was gone.</p>
  <div className="location-actions"><button type="button" className="subtle" disabled={busy} onClick={()=>setConfirm(null)}>Cancel</button><button type="button" className="subtle" disabled={busy||state==='cleared'} onClick={()=>void change('cleared')}>Confirm reported clear</button></div>
 </div>:<div className="location-actions"><button type="button" className="subtle" disabled={busy} onClick={()=>void change('active')}>{state==='cleared'?'Report blocked again':'I checked: still blocked'}</button>{state!=='cleared'&&<button type="button" className="subtle" disabled={busy} onClick={askClear}>Mark cleared</button>}</div>)}
 <p role="status">{message}</p></div>;
}
