'use client';
import {useMemo,useState,useId} from 'react';
import {metreText,routeClip,type Maneuver} from '../lib/turn';
import type {Point} from '../lib/core';
import {Icon} from './symbols';
import type {Trip} from '../lib/trip';
function Diagram({line,turn}:{line:Point[];turn:Maneuver}){
 const uid=useId().replace(/:/g,'-');
 const w=useMemo(()=>turn.point?routeClip(line,turn.point):null,[line,turn.point]);
 if(!w)return <div className="diagram-missing">Map preview unavailable for this instruction.</div>;
 const all=[...w.before,...w.after];
 const left=Math.min(...all.map(p=>p[0])),right=Math.max(...all.map(p=>p[0])),top=Math.min(...all.map(p=>p[1])),bottom=Math.max(...all.map(p=>p[1]));
 const scale=Math.min(226/Math.max(right-left,5),88/Math.max(bottom-top,5),3.3);
 const xy=([x,y]:Point)=>[135+(x-(left+right)/2)*scale,64+(y-(top+bottom)/2)*scale];
 const pts=(path:Point[])=>path.map(p=>xy(p).map(n=>n.toFixed(2)).join(',')).join(' ');
 const [cx,cy]=xy(w.centre);
 return <figure className="turn-figure"><svg viewBox="0 0 270 128" role="img" aria-label={'North-up route diagram: '+turn.instruction}>
  <defs><marker id={uid} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto-start-reverse"><path d="M0 0L6 3L0 6Z" fill="#4823bd"/></marker></defs>
  <path d="M25 0V128M70 0V128M115 0V128M160 0V128M205 0V128M250 0V128M0 35H270M0 80H270M0 120H270" stroke="#dce7ee" strokeWidth="1"/>
  <text x="16" y="15" fill="#30445b" fontSize="11" fontWeight="bold">N ↑</text>
  {w.hasBefore&&<polyline points={pts(w.before)} stroke="#486079" strokeWidth="5" strokeDasharray="5 5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>}
  {w.hasAfter&&<polyline points={pts(w.after)} stroke="#4823bd" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" markerEnd={'url(#'+uid+')'}/>}
  <circle cx={cx} cy={cy} r="5.2" fill="#fff" stroke="#23174c" strokeWidth="2.5"/>
 </svg><figcaption>Route sketch, not a street photo. Dashes show the approach.</figcaption></figure>;
}

export default function TurnGuide({trip,onTurn}:{trip:Trip;onTurn:(p:Point|null)=>void}){
 const steps=useMemo<Maneuver[]>(()=>trip.maneuvers?.length?trip.maneuvers:trip.steps.map(instruction=>({instruction})),[trip]);
 const [index,setIndex]=useState(0);
 const step=steps[index];
 if(!step)return null;
 function move(i:number){setIndex(i);onTurn(steps[i].point??null);}
 return <details className="turn-guide" onToggle={e=>{if(!e.currentTarget.open)onTurn(null);}}>
  <summary><Icon name="turn"/> Turn-by-turn previews ({steps.length})</summary>
  <div className="turn-card">
    <div className="turn-top"><span className="eyebrow">STEP {index+1} OF {steps.length}</span>{step.metres!==undefined&&step.metres>0&&<span>{metreText(step.metres)}</span>}</div>
    <p className="turn-text" aria-live="polite">{step.instruction}</p>
    <Diagram line={trip.line} turn={step}/>
    <div className="turn-actions">
      <button type="button" className="subtle" disabled={index===0} onClick={()=>move(index-1)}>Previous</button>
      {step.point&&<button type="button" className="subtle" onClick={()=>onTurn(step.point!)}>Show on map</button>}
      <button type="button" className="primary" disabled={index===steps.length-1} onClick={()=>move(index+1)}>Next</button>
    </div>
    <label className="sr" htmlFor="turn-picker">Jump to step</label><select id="turn-picker" value={index} onChange={e=>move(Number(e.target.value))}>{steps.map((m,i)=><option key={i} value={i}>{i+1}. {m.instruction}</option>)}</select>
  </div>
 </details>;
}
