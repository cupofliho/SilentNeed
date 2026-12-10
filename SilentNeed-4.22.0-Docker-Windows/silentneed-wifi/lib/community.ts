import type {LocalReport} from './local.ts';
import type {CaseDraft} from './report-draft.ts';
import type {FollowUp} from './follow-up.ts';
export type SharedReport=LocalReport & {checked:number;state:'active'|'cleared';hasPhoto:boolean;demo:boolean;archivedAt?:number;reopenedAt?:number;caseDraft?:CaseDraft;followUp?:FollowUp};
export const CHECK_WINDOW=48*60*60*1000;
export function reportState(report:SharedReport,now:number){
 return report.state==='cleared'?'cleared':now-report.checked>=CHECK_WINDOW?'stale':'active';
}
export function stateLabel(report:SharedReport,now:number){
 const state=reportState(report,now);
 return state==='cleared'?'Reported cleared':state==='stale'?'Needs recheck':report.reopenedAt?'Reported active again':'Reported active';
}
export function activeCommunity(reports:SharedReport[],now:number){
 return reports.filter(r=>!r.demo&&reportState(r,now)==='active');
}

export const BOARD_LIMIT=100;
export const ARCHIVE_WAIT=7*24*60*60*1000;
export const visibleBoard=(reports:SharedReport[])=>reports.filter(r=>!r.archivedAt);
export function boardCapacity(reports:SharedReport[],now:number,limit=BOARD_LIMIT){
 const space=visibleBoard(reports).length-limit+1;
 if(space<=0)return reports;
 const archive=visibleBoard(reports).filter(r=>r.state==='cleared'&&now-r.checked>=ARCHIVE_WAIT).sort((a,b)=>a.checked-b.checked).slice(0,space);
 if(archive.length<space)return null;
 const ids=new Set(archive.map(r=>r.id));
 return reports.map(r=>ids.has(r.id)?{...r,archivedAt:now}:r);
}

export function checkAge(report:SharedReport,now:number){
 const minutes=Math.max(0,Math.floor((now-report.checked)/60000));
 if(minutes<1)return 'just now';
 if(minutes<60)return minutes+' min ago';
 if(minutes<1440)return Math.floor(minutes/60)+' h ago';
 const days=Math.floor(minutes/1440);
 return days+' '+(days===1?'day':'days')+' ago';
}
