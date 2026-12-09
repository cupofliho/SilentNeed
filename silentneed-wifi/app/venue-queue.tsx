'use client';
import {useMemo,useState} from 'react';
import {categories,type Area,type LocalReport} from '../lib/local';
import {stateLabel,type SharedReport} from '../lib/community';
import {venueQueue,type QueueFilter} from '../lib/venue-queue';
import {followUpLabel} from '../lib/follow-up';
import {venueReference} from '../lib/access-tools';
import {Icon} from './symbols';
export default function VenueQueue({reports,areas,now,practice,offline,onOpen,onDetail}:{reports:SharedReport[];areas:Area[];now:number;practice:boolean;offline:boolean;onOpen:()=>void;onDetail:(r:LocalReport)=>void}){
 const [filter,setFilter]=useState<QueueFilter>('active'),[area,setArea]=useState('');
 const rows=useMemo(()=>venueQueue(reports,now,areas,area,filter,practice),[reports,now,areas,area,filter,practice]);
 const [all,setAll]=useState(false);
 return <details className="access-tool venue-queue" onToggle={e=>{if(e.currentTarget.open)onOpen();}}>
  <summary><Icon name="layers"/> {practice?'Practice venue fix list':'Venue fix list'}</summary>
  <p>{practice?'Staged cases. Nothing is sent to a venue.':'Wi-Fi community reports only. Major first, then oldest. A local team can pick up a case; nothing is sent externally.'}</p>
  {offline&&<p role="status">Wi-Fi host offline. This list may be out of date.</p>}
  <div className="venue-filters">
   <label>Case status<select value={filter} onChange={e=>{setAll(false);setFilter(e.target.value as QueueFilter);}}><option value="active">Reported active</option><option value="stale">Needs recheck</option><option value="cleared">Reported cleared</option></select></label>
   <label>Planning area<select value={area} onChange={e=>{setAll(false);setArea(e.target.value);}}><option value="">All areas</option>{areas.map(a=><option key={a.name} value={a.name}>{a.name}</option>)}</select></label>
  </div>
  {rows.length===0?<p>No matching cases.</p>:<ul aria-label="Prioritised venue cases">{rows.slice(0,all?rows.length:8).map(({report,area})=><li key={report.id}>
   <button type="button" className="subtle" onClick={()=>onDetail(report)}>
    <b>{report.grade==='major'?'Major':'Minor'} · {categories[report.kind]}</b>
    <span>{venueReference(report.id)} · {area}</span><span>{stateLabel(report,now)} · {followUpLabel(report)}</span>
   </button>
  </li>)}</ul>}
  {rows.length>8&&<button type="button" className="subtle" onClick={()=>setAll(!all)}>{all?'Show fewer cases':'Show all '+rows.length+' cases'}</button>}
 </details>;
}
