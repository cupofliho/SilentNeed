import {reportState,type SharedReport} from './community.ts';
import {areaName,type Area} from './local.ts';
export type QueueFilter='active'|'stale'|'cleared';
export function venueQueue(reports:SharedReport[],now:number,areas:Area[],area:string,state:QueueFilter,practice=false){
 const rows=reports.filter(r=>r.demo===practice&&!r.archivedAt).map(report=>({report,area:areaName(report.point,areas),state:reportState(report,now)}));
 return rows.filter(r=>(!area||r.area===area)&&r.state===state)
 .sort((a,b)=>Number(b.report.grade==='major')-Number(a.report.grade==='major')||a.report.created-b.report.created);
}
