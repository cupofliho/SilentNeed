import type {SharedReport} from './community.ts';
export type FollowUp={version:number;team:string|null;inspection?:{team:string;at:number;outcome:'blocked'|'cleared';note:string}};
type Result<T>={report:T}|{error:string;status:400|409};
export const isFollowUpAction=(value:unknown)=>value==='claim-follow-up'||value==='release-follow-up'||value==='inspect-follow-up';
const teamLabel=(value:unknown)=>{
 if(typeof value!=='string')return null;
 const label=value.trim().replace(/\s+/g,' ');
 return label.length>=3&&label.length<=48&&/^[\p{L}\p{N}][\p{L}\p{N} &/().'-]*$/u.test(label)?label:null;
};
export function followUpLabel(report:SharedReport){
 const f=report.followUp;
 if(latestInspection(report)?.outcome==='cleared')return 'Clearance reported after inspection';
 if(f?.team)return 'Following up: '+f.team;
 return 'No follow-up owner';
}
export function latestInspection(report:SharedReport){
 const check=report.followUp?.inspection;
 return check&&check.at===report.checked&&((check.outcome==='blocked')===(report.state==='active'))?check:undefined;
}
export function updateFollowUp<T extends SharedReport>(previous:T,b:Record<string,unknown>,now:number):Result<T>{
 const old=previous.followUp??{version:0,team:null};
 const bad=(error:string,status:400|409=400):Result<T>=>({error,status});
 if(b.expectedVersion!==old.version||b.expectedChecked!==previous.checked)return bad('The case changed on this Wi-Fi board. Review the latest update and try again.',409);
 const version=old.version+1;
 if(b.action==='claim-follow-up'){
  if(previous.state==='cleared'||old.team)return bad('This case is already being followed up or is marked cleared.',409);
  const team=teamLabel(b.team);
  if(!team)return bad('Enter a team or group label, 3–48 characters. Do not include personal contact details.');
  return {report:{...previous,followUp:{...old,team,version}}};
 }
 if(b.action==='release-follow-up'){
  if(!old.team)return bad('There is no follow-up owner to release.',409);
  return {report:{...previous,followUp:{...old,team:null,version}}};
 }
 if(b.action!=='inspect-follow-up')return bad('Invalid follow-up action.');
 if(!old.team)return bad('Pick up the case before recording an inspection.',409);
 const note=typeof b.note==='string'?b.note.trim().replace(/\s+/g,' '):'';
 if(b.confirmed!==true||note.length<8||note.length>200||(b.outcome!=='blocked'&&b.outcome!=='cleared'))return bad('Confirm an on-site inspection, choose the outcome and describe what you found (8–200 characters).');
 const at=Math.max(now,previous.checked+1);
 return {report:{...previous,checked:at,state:b.outcome==='blocked'?'active':'cleared',
  ...(b.outcome==='blocked'&&previous.state==='cleared'?{reopenedAt:at}:{}),
  followUp:{...old,version,inspection:{team:old.team,at,outcome:b.outcome,note}}}};
}
