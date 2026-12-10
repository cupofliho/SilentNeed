import test from 'node:test';
import assert from 'node:assert/strict';
import {activeCommunity,CHECK_WINDOW,reportState,stateLabel,type SharedReport} from '../lib/community.ts';
const report:SharedReport={id:'a',point:[103.85,1.3],kind:'stairs',note:'',grade:'major',created:1000,checked:1000,state:'active',hasPhoto:true,demo:false};
test('community reports age to needs recheck, never automatically to cleared',()=>{
 assert.equal(reportState(report,1000+CHECK_WINDOW-1),'active');
 assert.equal(reportState(report,1000+CHECK_WINDOW),'stale');
 assert.equal(stateLabel(report,1000+CHECK_WINDOW),'Needs recheck');
 assert.equal(reportState({...report,state:'cleared'},2000),'cleared');
});
test('a new confirmation restores eligible reports; cleared, staged and expired reports are inactive',()=>{
 const now=1000+CHECK_WINDOW;
 assert.deepEqual(activeCommunity([report,{...report,id:'b',checked:now},{...report,id:'c',state:'cleared'},{...report,id:'d',demo:true,checked:now}],now).map(r=>r.id),['b']);
});
