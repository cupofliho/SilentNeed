import {test} from 'node:test';
import assert from 'node:assert/strict';
import {followUpLabel,latestInspection,updateFollowUp} from '../lib/follow-up.ts';
import type {SharedReport} from '../lib/community.ts';
const report:SharedReport={id:'one',point:[103.75,1.4],kind:'crossing',grade:'major',note:'Box blocks the kerb ramp.',created:1,checked:12,state:'active',hasPhoto:false,demo:false};
const claim={action:'claim-follow-up',team:'Campus Facilities',expectedVersion:0,expectedChecked:12};
const clear={action:'inspect-follow-up',outcome:'cleared',confirmed:true,note:'Boxes removed from the kerb ramp.',expectedVersion:1,expectedChecked:12};
test('picking up a case does not clear it or refresh the report timestamp',()=>{
 const r=updateFollowUp(report,claim,30);
 if(!('report' in r))throw Error(r.error);
 assert.equal(r.report.state,'active');assert.equal(r.report.checked,12);
 assert.equal(followUpLabel(r.report),'Following up: Campus Facilities');
 assert.equal('error' in updateFollowUp(r.report,claim,31),true);
});
test('an inspection must be explicit and a later community update makes it historical',()=>{
 const claimed=updateFollowUp(report,claim,30);if(!('report' in claimed))throw Error(claimed.error);
 assert.equal('error' in updateFollowUp(claimed.report,{...clear,confirmed:false},31),true);
 assert.equal('error' in updateFollowUp(claimed.report,{...clear,note:'x'},31),true);
 const done=updateFollowUp(claimed.report,clear,32);if(!('report' in done))throw Error(done.error);
 assert.equal(done.report.state,'cleared');assert.equal(latestInspection(done.report)?.note,clear.note);
 assert.equal(latestInspection({...done.report,checked:33,state:'active'}),undefined);
 assert.equal(followUpLabel({...done.report,checked:34}),'Following up: Campus Facilities');
});
test('conflicting versions cannot overwrite the current inspection or claim',()=>{
 assert.deepEqual(updateFollowUp(report,{...claim,expectedChecked:0},50),{error:'The case changed on this Wi-Fi board. Review the latest update and try again.',status:409});
 assert.equal('error' in updateFollowUp(report,{...claim,team:'someone@example.org'},31),true);
 const claimed=updateFollowUp(report,claim,30);if(!('report' in claimed))throw Error(claimed.error);
 const released=updateFollowUp(claimed.report,{action:'release-follow-up',expectedVersion:1,expectedChecked:12},31);
 if(!('report' in released))throw Error(released.error);
 assert.equal(released.report.followUp?.team,null);
 assert.equal(released.report.state,'active');
});
