'use client';
import {useState} from 'react';
import {CHECK_WINDOW,type SharedReport} from '../lib/community';
import {WARN_GAP_METRES,type Gap} from '../lib/accuracy';
import {type Point} from '../lib/core';
import {categories} from '../lib/local';
import {checklistEvidence,pinCheckAt,type OnSiteResult,type PinCheck} from '../lib/checklist';
import type {RouteMatch,Trip} from '../lib/trip';
import {Icon} from './symbols';

type Pin={name:string;detail?:string;point:Point};
type Props={route:Trip;from:Pin;to:Pin;gaps:[Gap,Gap]|null;nearby:RouteMatch[];old:RouteMatch[];shared:SharedReport[];checks:PinCheck[];now:number;
 onFocus:(point:Point)=>void;onReport:(id:string,point:Point)=>void;onAdjust:(which:'from'|'to',point:Point)=>void;onSave:(point:Point,outcome:OnSiteResult|null)=>boolean};
const time=(value:number)=>new Date(value).toLocaleString('en-SG',{timeZone:'Asia/Singapore',dateStyle:'medium',timeStyle:'short'})+' SGT';

function PinRow({pin,label,gap,which,checks,now,onFocus,onAdjust,onSave}:{pin:Pin;label:string;gap:Gap|undefined;which:'from'|'to'}&Pick<Props,'checks'|'now'|'onFocus'|'onAdjust'|'onSave'>){
 const [message,setMessage]=useState('');
 const check=pinCheckAt(checks,pin.point,now);
 const gapMetres=gap&&gap.metres>=WARN_GAP_METRES?Math.round(gap.metres):null;
 function save(result:OnSiteResult|null){
  setMessage(onSave(pin.point,result)?result?'Saved only in this browser.':'On-site note removed.':'This browser couldn’t save the note.');
 }
 return <li className="access-list-item">
  <div className="access-list-title"><b>{label}</b><span className="check-badge" data-tone={check?.result==='barrier-seen'||check?.stale?'warn':check?'local':'neutral'}>{check?check.stale?'Needs recheck':'Your on-site check':'Unknown access'}</span></div>
  <p>{pin.name}{pin.detail?' · '+pin.detail:''}</p>
  {check?<p><b>{check.result==='barrier-seen'?'Barrier seen':'Step-free entry seen'}</b> · {time(check.at)}. {check.stale?'Older than 48 hours. Check again.':'Your observation, not venue verification.'}</p>:<p className="small">Check for a usable ramp, lift or kerb at this pin.</p>}
  {gapMetres!==null&&<p className="route-risk">Mapped path stops {gapMetres} m from this pin.</p>}
  <div className="check-actions"><button type="button" className="subtle" aria-label={'Show '+label.toLowerCase()+' pin'} onClick={()=>onFocus(pin.point)}>Show pin</button>
    {gapMetres!==null||check?.result==='barrier-seen'?<button type="button" className="subtle" onClick={()=>onAdjust(which,pin.point)}>Adjust {which==='from'?'start':'destination'}</button>:null}
  </div>
  <details className="entry-note"><summary>{check?'Update '+label.toLowerCase()+' note':'I checked this pin on site'}</summary>
   <p className="small">Only record what you saw at this exact pin. This does not change routing or post to Wi-Fi.</p>
   <div className="check-actions">
    <button type="button" className="subtle" onClick={()=>save('step-free-seen')}>Step-free entry seen</button>
    <button type="button" className="subtle" onClick={()=>save('barrier-seen')}>Barrier seen</button>
    {check&&<button type="button" className="subtle" onClick={()=>save(null)}>Remove note</button>}
   </div>
   <p className="small" role="status">{message}</p>
  </details>
 </li>;
}

export default function RouteChecklist({route,from,to,gaps,nearby,old,shared,checks,now,onFocus,onReport,onAdjust,onSave}:Props){
 const items=checklistEvidence(route,nearby,old,shared,now);
 const seen=items.slice(0,4);
 const rail=route.transit?.legs.filter(leg=>leg.mode==='rail')??[];
 return <details className="route-checklist" id="route-checklist">
  <summary><Icon name="shield"/><span>Access checklist</span><small>Entrances &amp; crossings</small></summary>
  <p className="small">A route estimate is not proof of step-free access. Only the evidence shown below is known.</p>
  <ol className="access-list" aria-label="Route access points">
   <PinRow key={'from:'+from.point.join(',')} pin={from} label="Start entrance" which="from" gap={gaps?.[0]} {...{checks,now,onFocus,onAdjust,onSave}}/>
   <li className="access-list-item">
     <div className="access-list-title"><b>Crossings &amp; kerbs</b><span className="check-badge">Unknown access</span></div>
     <p>{route.transit?.walkGeometryMissing?'Part of the walking connection isn’t mapped. Crossing location, kerb ramps and access are not verified.':'The route doesn’t confirm which crossings have usable kerb ramps. Don’t assume the opposite pavement is accessible.'}</p>
   </li>
   {rail.length>0&&<li className="access-list-item"><div className="access-list-title"><b>Station lifts</b><span className="check-badge">Unknown access</span></div>
    <p>Confirm the lift at the exact entrance or transfer. A station notice doesn’t establish that your lift is operating.</p></li>}
   {seen.map(({hit,record,state,onPath})=>{
    const r=hit.report;
    const older=state==='stale'||(!record&&now-r.created>=CHECK_WINDOW);
    return <li key={r.id} className="access-list-item">
     <div className="access-list-title"><b>{categories[r.kind]}</b><span className="check-badge" data-tone="warn">{record?.demo?'Practice report':older?'Needs recheck':record?'Community-reported':'Private report'}</span></div>
     <p>{r.grade==='major'?'Major':'Minor'} · {onPath?'Intersects mapped path':'Near mapped path; side unconfirmed'}.</p>
     <p className="small">{record?'Last community check: ':'Reported: '}{time(record?.checked??r.created)}{older?' · Older observation':''}</p>
     <button type="button" className="subtle" onClick={()=>onReport(r.id,r.point)}>{record?.hasPhoto?'View report & photo':'View report'}</button>
    </li>;
   })}
   <PinRow key={'to:'+to.point.join(',')} pin={to} label="Destination entrance" which="to" gap={gaps?.[1]} {...{checks,now,onFocus,onAdjust,onSave}}/>
  </ol>
  {items.length>seen.length&&<p className="small">{items.length-seen.length} more report{items.length-seen.length===1?'':'s'} in Trip details.</p>}
 </details>;
}
