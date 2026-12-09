import {readImpact,type ImpactAdvice} from './impact.ts';
import {categories,validKind,type Kind} from './local.ts';

export const facilityActions={
 inspect_path:'Inspect the marked path and restore usable passage if obstructed.',
 inspect_lift:'Identify the affected lift, check operation and confirm an alternative entrance if available.',
 inspect_crossing:'Inspect the marked crossing and kerb ramps. Confirm a usable crossing if an alternative exists.',
 inspect_wayfinding:'Inspect wayfinding or tactile guidance at the pin and repair or clarify it if needed.',
 inspect_site:'Check conditions at the marked point before assigning a fix.',
} as const;
export type FacilityAction=keyof typeof facilityActions;
export type ReportDraft=ImpactAdvice&{kind:Kind|'unknown';extent:'path'|'wide'|'unknown';summary:string;action:FacilityAction};
export type CaseDraft={summary:string;action:FacilityAction};

export function readCaseDraft(value:unknown):CaseDraft|null{
 if(!value||typeof value!=='object')return null;
 const v=value as Record<string,unknown>;
 if(typeof v.summary!=='string'||v.summary.trim().length<5||v.summary.length>180||typeof v.action!=='string'||!Object.hasOwn(facilityActions,v.action))return null;
 return {summary:v.summary.trim().replace(/\s+/g,' '),action:v.action as FacilityAction};
}

export function readReportDraft(value:unknown):ReportDraft|null{
 const impact=readImpact(value);
 const draft=readCaseDraft(value);
 if(!impact||!draft)return null;
 const v=value as Record<string,unknown>;
 if(v.kind!=='unknown'&&!validKind(v.kind)||v.extent!=='unknown'&&v.extent!=='path'&&v.extent!=='wide')return null;
 return {...impact,...draft,kind:v.kind as ReportDraft['kind'],extent:v.extent as ReportDraft['extent']};
}
export const draftSchema={
 type:'OBJECT',
 required:['impact','reason','kind','extent','summary','action'],
 properties:{
  impact:{type:'STRING',enum:['minor','major','uncertain']},
  reason:{type:'STRING'},
  kind:{type:'STRING',enum:[...Object.keys(categories),'unknown']},
  extent:{type:'STRING',enum:['path','wide','unknown']},
  summary:{type:'STRING'},
  action:{type:'STRING',enum:Object.keys(facilityActions)},
 },
};
