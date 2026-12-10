import test from 'node:test';
import assert from 'node:assert/strict';
import {pinPresentation,routeKey} from '../lib/map-presentation.ts';
import type {LocalReport} from '../lib/local.ts';
import type {Trip} from '../lib/trip.ts';

test('map pins have different shapes/glyph labels for severity and staged reports',()=>{
 const report:LocalReport={id:'a',point:[103.8,1.3],kind:'obstruction',note:'',grade:'major',created:1};
 const practice={...report,demo:true};
 assert.deepEqual(pinPresentation(report),{tone:'major',description:'Major obstruction: Blocked path',glyph:'!'});
 assert.equal(pinPresentation({...report,grade:'minor'}).glyph,'i');
 assert.match(pinPresentation(practice).description,/Practice report/);
});
test('walking route legend reflects available alternatives',()=>{
 const trip:Trip={line:[],metres:10,seconds:30,steps:[]};
 assert.deepEqual(routeKey(trip,false).map(x=>x.label),['Selected route']);
 assert.deepEqual(routeKey(trip,true).map(x=>x.label),['Selected route','Alternative']);
});
