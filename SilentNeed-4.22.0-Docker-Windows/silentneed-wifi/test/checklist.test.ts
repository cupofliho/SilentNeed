import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CHECK_WINDOW,type SharedReport} from '../lib/community.ts';
import {checklistEvidence,pinCheckAt,readPinChecks,recordPinCheck} from '../lib/checklist.ts';
import type {Trip,RouteMatch} from '../lib/trip.ts';
import type {Point} from '../lib/core.ts';
const p:Point=[103.9108,1.4093],close:Point=[103.91085,1.4093],now=Date.parse('2026-12-09T00:00:00Z');
test('personal observations apply only to the selected pin and grow stale',()=>{
 const rows=recordPinCheck([],p,'barrier-seen',now);
 assert.equal(pinCheckAt(readPinChecks(JSON.stringify(rows)),p,now)?.result,'barrier-seen');
 assert.equal(pinCheckAt(rows,close,now),null);
 assert.equal(pinCheckAt(rows,p,now+CHECK_WINDOW)?.stale,true);
 assert.equal(pinCheckAt(rows,p,now-120000),null);
 assert.deepEqual(recordPinCheck(rows,p,null,now),[]);
 assert.deepEqual(readPinChecks('[{"point":[300,999],"result":"step-free-seen","at":1234}]'),[]);
});
test('checklist distinguishes exact path intersection, stale reports and cleared records',()=>{
 const route:Trip={metres:300,seconds:300,steps:[],line:[[103.90,1.40],[103.91,1.40]]};
 const r:SharedReport={id:'cross',point:[103.905,1.40],kind:'crossing',grade:'major',note:'Reported barrier',created:now-CHECK_WINDOW,checked:now-CHECK_WINDOW,state:'active',hasPhoto:true,demo:false};
 const near:SharedReport={...r,id:'near',point:[103.905,1.40025],checked:now};
 const cleared:SharedReport={...r,id:'cleared',state:'cleared'};
 const hit=(report:SharedReport):RouteMatch=>({report,along:40,away:0});
 const evidence=checklistEvidence(route,[hit(near),hit(cleared)],[hit(r)],[r,near,cleared],now);
 assert.deepEqual(evidence.map(i=>[i.hit.report.id,i.state,i.onPath]),[['cross','stale',true],['near','active',false]]);
});
