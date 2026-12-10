'use client';
import {useState,type FormEvent} from 'react';
import type {SharedReport} from '../lib/community';
import {followUpLabel,latestInspection} from '../lib/follow-up';
import {Icon} from './symbols';

export default function CaseFollowUp({report,update,offline}:{report:SharedReport;update:(payload:Record<string,unknown>)=>Promise<unknown>;offline:boolean}){
 const [team,setTeam]=useState(''),[note,setNote]=useState(''),[outcome,setOutcome]=useState(''),[seen,setSeen]=useState(false);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const existing=report.followUp;
 const inspection=existing?.inspection;
 const current=latestInspection(report);
 async function send(payload:Record<string,unknown>,ok:string){
  setBusy(true);setMessage('');
  try{
   await update({...payload,id:report.id,expectedChecked:report.checked,expectedVersion:existing?.version??0});
   setMessage(ok);if(payload.action==='inspect-follow-up'){setNote('');setOutcome('');setSeen(false);}
  }catch(e){setMessage(e instanceof Error?e.message:'Could not update the case.');}finally{setBusy(false);}
 }
 function claim(e:FormEvent){e.preventDefault();void send({action:'claim-follow-up',team},'Follow-up picked up. Route warnings are unchanged.');}
 function inspect(e:FormEvent){e.preventDefault();void send({action:'inspect-follow-up',outcome,note,confirmed:seen},outcome==='cleared'?'Inspection saved. This report no longer triggers detours.':'Inspection saved. The obstruction stays active.');}
 const time=(at:number)=>new Date(at).toLocaleString('en-SG',{timeZone:'Asia/Singapore',dateStyle:'medium',timeStyle:'short'})+' SGT';
 return <details className="access-tool follow-up">
  <summary><Icon name="layers"/> Case follow-up</summary>
  <p><b>{followUpLabel(report)}</b></p>
  <p>{report.demo?'Practice only. No real team has been contacted.':'Shared on this Wi-Fi. Team labels are self-reported, not verified venue accounts. No notification is sent.'}</p>
  {inspection&&<div className="report-check" data-state={current?'active':'stale'}><strong>{current?'Latest inspection':'Earlier inspection · status updated later'}</strong>
   <span>{inspection.outcome==='cleared'?'Barrier reported gone':'Barrier reported still present'} · {inspection.team} · {time(inspection.at)}</span><p>{inspection.note}</p></div>}
  {offline&&<p role="status">Wi-Fi host offline. Follow-up changes are disabled.</p>}
  {!existing?.team&&report.state==='active'&&<form onSubmit={claim}>
   <label>Team or group label<input value={team} onChange={e=>setTeam(e.target.value)} maxLength={48} required placeholder="e.g. Campus facilities" disabled={busy||offline}/></label>
   <button className="subtle" disabled={busy||offline}>Pick up case</button>
  </form>}
  {existing?.team&&<>
   <form onSubmit={inspect}>
    <label>Inspection outcome<select value={outcome} onChange={e=>setOutcome(e.target.value)} required disabled={busy||offline}><option value="">Select what you saw</option><option value="blocked">Still blocked</option><option value="cleared">Barrier gone</option></select></label>
    <label>What did you find?<textarea value={note} onChange={e=>setNote(e.target.value)} maxLength={200} minLength={8} required rows={2} disabled={busy||offline}/></label>
    <label className="access-tool-check"><input type="checkbox" checked={seen} onChange={e=>setSeen(e.target.checked)} disabled={busy||offline}/> I checked the exact location on site</label>
    <button className="subtle" disabled={busy||offline||!seen||!outcome||note.trim().length<8}>Save inspection</button>
   </form>
   <button type="button" className="subtle" disabled={busy||offline} onClick={()=>void send({action:'release-follow-up'},'Follow-up released. Existing inspection and route status are unchanged.')}>Release follow-up</button>
  </>}
  <p role="status">{message}</p>
 </details>;
}
