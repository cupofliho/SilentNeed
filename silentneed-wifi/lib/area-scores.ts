import {activeCommunity,type SharedReport} from './community.ts';
import {inArea,score,type Area,type LocalReport} from './local.ts';

export function areaScores(areas:readonly Area[],privateReports:LocalReport[],sharedReports:SharedReport[],now:number){
 const grouped=new Map<string,{reports:LocalReport[];shared:number}>();
 const include=(report:LocalReport,shared:boolean)=>{
  const area=areas.find(a=>inArea(report.point,a));
  if(!area)return;
  const group=grouped.get(area.name)??{reports:[],shared:0};
  group.reports.push(report);
  if(shared)group.shared++;
  grouped.set(area.name,group);
 };
 privateReports.forEach(r=>include(r,false));
 activeCommunity(sharedReports,now).forEach(r=>include(r,true));
 return areas.map(area=>{
  const group=grouped.get(area.name)??{reports:[],shared:0};
  const count=group.reports.length;
  return {area,value:score(group.reports),count,shared:group.shared,privateCount:count-group.shared};
 }).sort((a,b)=>a.area.name.localeCompare(b.area.name));
}
