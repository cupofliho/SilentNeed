'use client';
import {useState} from 'react';
import type {SharedReport} from '../lib/community';
import type {RouteMatch,Trip} from '../lib/trip';
import {textTripBrief,venueBrief,venueReference} from '../lib/access-tools';
import {Icon} from './symbols';

function downloadText(filename:string,text:string){
 const href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
 const link=document.createElement('a');
 link.href=href;link.download=filename;document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(href),1500);
}
export function VenueHandoff({report,area,now}:{report:SharedReport;area:string;now:number}){
 const [withNote,setWithNote]=useState(false);
 const brief=venueBrief(report,area,now,withNote);
 return <details className="access-tool">
   <summary><Icon name="pin"/> Prepare a report for venue staff</summary>
   <p><b>{venueReference(report.id)}</b> · Not sent. Share this with the venue’s facilities team and ask them to reply with the reference after inspection.</p>
   {report.note&&<label className="access-tool-check"><input type="checkbox" checked={withNote} onChange={e=>setWithNote(e.target.checked)}/> Include reporter notes</label>}
   <textarea aria-label="Venue report preview" readOnly value={brief} rows={7}/>
   <button type="button" className="subtle" onClick={()=>downloadText(venueReference(report.id)+'-venue-report.txt',brief)}>Download venue report</button>
  </details>;
}
export function TripText({trip,from,to,warnings}:{trip:Trip;from:string;to:string;warnings:RouteMatch[]}){
 const brief=textTripBrief(trip,from,to,warnings);
 return <details className="access-tool trip-text">
   <summary><Icon name="route"/> Text-only trip brief</summary>
   <p>Read the trip and reported barriers without using the map.</p>
   <pre aria-label="Text-only trip directions">{brief}</pre>
   <button type="button" className="subtle" onClick={()=>downloadText('silentneed-trip-brief.txt',brief)}>Download trip brief</button>
  </details>;
}
