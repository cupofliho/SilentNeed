import type {SharedReport} from './community.ts';
import {facilityActions,readCaseDraft} from './report-draft.ts';
import {followUpLabel,latestInspection} from './follow-up.ts';
import {stateLabel} from './community.ts';
import {categories,type Kind,type LocalReport} from './local.ts';
import type {RouteMatch,Trip} from './trip.ts';

export type AccessFilter='all'|'mobility'|'vision';
const relevant:Record<Exclude<AccessFilter,'all'>,readonly Kind[]>={
 mobility:['obstruction','stairs','steep','missing_rail','missing_rest','lift','crossing','other'],
 vision:['obstruction','stairs','missing_rail','missing_tactile','crossing','signage','other']
};
export function filterAccess<T extends LocalReport>(reports:T[],filter:AccessFilter){
 return filter==='all'?reports:reports.filter(r=>relevant[filter].includes(r.kind));
}

const sgTime=(value:number)=>new Date(value).toLocaleString('en-SG',{timeZone:'Asia/Singapore',dateStyle:'medium',timeStyle:'short'})+' SGT';
export function venueReference(id:string){return "SN-"+(id.replace(/[^a-z0-9]/gi,"").slice(0,12).toUpperCase()||"REPORT");}
export function venueBrief(report:SharedReport,area:string,now:number,includeNote=false){
 const draft=readCaseDraft(report.caseDraft);
 const inspection=latestInspection(report);
 const [lon,lat]=report.point.map(x=>x.toFixed(6));
 const check=report.kind==='lift'?'Check which lift and accessible entrance are affected, and confirm an alternative if available.':
 report.kind==='missing_tactile'||report.kind==='signage'?'Inspect the wayfinding at the marked point and confirm an alternative if needed.':
 'Inspect the marked path and confirm whether it is passable or whether there is a suitable alternative.';
 return [
  'SilentNeed · accessibility report for venue or estate staff',
  report.demo?'PRACTICE ONLY. Not a real incident.':'Community report. Not independently verified.',
  '',
  'Report reference: '+venueReference(report.id),
  'Handoff status: export only; no external message sent by SilentNeed.',
  'Wi-Fi case follow-up: '+followUpLabel(report)+' (self-reported).',
  ...(inspection?['Latest recorded inspection: '+sgTime(inspection.at)+' · '+(inspection.outcome==='blocked'?'barrier reported present':'barrier reported gone')]:[]),
  'Barrier: '+categories[report.kind],
  'Reported impact: '+(report.grade==='major'?'Major (may stop passage)':'Minor (harder to pass)'),
  'Current status: '+stateLabel(report,now),
  'Planning area: '+area,
  ...(draft?['Reviewed report description: '+draft.summary]:[]),
  'Pin (latitude, longitude): '+lat+', '+lon,
  'Map: https://www.google.com/maps/search/?api=1&query='+lat+','+lon,
  'First reported: '+sgTime(report.created),
  'Last community check: '+sgTime(report.checked),
  ...(includeNote&&report.note?['Reporter notes (unverified): '+report.note]:[]),
  '',
  'Suggested next step: '+(draft?facilityActions[draft.action]:check),
  'For manual handoff only. No organisation or OneService submission has been made.',
  'After inspection: reply with the report reference, what changed, and any usable alternative. Ask the reporter to update SilentNeed after an on-site check.',
  'No photo or local report board link is attached. Review included notes for personal details and confirm conditions before acting.'
 ].join('\n');
}
const mins=(s:number)=>Math.max(1,Math.round(s/60));
export function textTripBrief(trip:Trip,from:string,to:string,warnings:RouteMatch[]){
 const legs=trip.transit?.legs;
 const top=['SilentNeed · text trip brief','From: '+from,'To: '+to,
  'Estimated trip: '+mins(trip.seconds)+' min. Not verified step-free.',
  legs?'Walk/roll connections: '+Math.round(trip.transit!.walkMetres)+' m. Check boarding points, transfers and lifts.':'Check kerbs, slopes and entrances before relying on this estimate.',
  '', 'Reported barriers near the mapped '+(legs?'walking connections':'path')+':'];
 const alerts=warnings.length?warnings.slice(0,12).map(w=>(w.report.grade==='major'?'Major: ':'Minor: ')+categories[w.report.kind]+
  (legs?' near a walk/roll connection.':w.along<10?' near the start.':' about '+Math.round(w.along)+' m from the start.')):
 ['None found in the reports checked. This is not an all-clear.'];
 if(warnings.length>12)alerts.push('More reports are listed in the app.');
 const steps=legs?legs.map((l,i)=>{
  const service=l.mode==='walk'?'Walk / roll':l.mode==='bus'?('Bus '+l.service).trim():('MRT / LRT '+l.service).trim();
  return (i+1)+'. '+service+': '+l.from+' to '+l.to+(l.seconds?' (~'+mins(l.seconds)+' min)':'')+'.';
 }):trip.steps.slice(0,150).map((instruction,i)=>(i+1)+'. '+instruction);
 return [...top,...alerts,'','Trip directions:',...(steps.length?steps:['No step details supplied by the router.'])].join('\n');
}
