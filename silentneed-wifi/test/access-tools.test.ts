import test from 'node:test';
import assert from 'node:assert/strict';
import {filterAccess,textTripBrief,venueBrief} from '../lib/access-tools.ts';
import type {SharedReport} from '../lib/community.ts';
import type {Trip} from '../lib/trip.ts';
const now=Date.parse('2026-12-09T02:30:00Z');
const r:SharedReport={id:'k',point:[103.7471952,1.3976555],kind:'obstruction',note:'Boxes across the ramp.',grade:'major',state:'active',hasPhoto:true,created:now,checked:now,demo:false};
test('report filters show relevant barrier types without changing the source list',()=>{
 const reports=[r,{...r,id:'lift',kind:'lift' as const},{...r,id:'tactile',kind:'missing_tactile' as const}];
 assert.deepEqual(filterAccess(reports,'vision').map(x=>x.id),['k','tactile']);
 assert.deepEqual(filterAccess(reports,'mobility').map(x=>x.id),['k','lift']);
 assert.equal(filterAccess(reports,'all').length,3);
});
test('venue export gives an exact pin and time, omits notes by default, and labels practice',()=>{
 const brief=venueBrief(r,'Choa Chu Kang',now);
 assert.match(brief,/1\.397655, 103\.747195/);
 assert.match(brief,/Reported active/);
 assert.match(brief,/SGT/);
 assert.doesNotMatch(brief,/Boxes across the ramp/);
 assert.match(venueBrief(r,'Choa Chu Kang',now,true),/Reporter notes \(unverified\): Boxes across the ramp/);
 assert.match(venueBrief({...r,demo:true,state:'cleared'},'Choa Chu Kang',now),/PRACTICE ONLY[\s\S]*Reported cleared/);
});
test('text journey shares human-readable directions and does not equate no reports with safe',()=>{
 const trip:Trip={line:[r.point],seconds:600,metres:500,steps:['Continue towards the MRT.']};
 const empty=textTripBrief(trip,'Exit A','Hub',[]);
 assert.match(empty,/Estimated trip: 10 min. Not verified step-free/);
 assert.match(empty,/not an all-clear/);
 const warning=textTripBrief(trip,'Exit A','Hub',[{report:r,along:61,away:2}]);
 assert.match(warning,/Major: Blocked path about 61 m from the start/);
 assert.match(warning,/1\. Continue towards the MRT/);
 assert.doesNotMatch(warning,/Boxes across the ramp/);
});
