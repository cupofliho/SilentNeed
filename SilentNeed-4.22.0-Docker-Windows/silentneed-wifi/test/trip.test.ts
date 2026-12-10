import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nearbyReports,selectExclusions,selectTripOptions,readBfaTrip,readValhallaTrips,readOneMapPlaces} from '../lib/trip.ts';
import type {LocalReport} from '../lib/local.ts';
import type {Point} from '../lib/core.ts';

const start:Point=[103.9451,1.3533],end:Point=[103.9402,1.3534];
const base:Point[]=[start,[103.943,1.3533],end];
const alternative:Point[]=[start,[103.9449,1.3542],[103.9404,1.3542],end];
const local=(id:string,point:Point,grade:LocalReport['grade']='major'):LocalReport=>({id,point,kind:'obstruction',grade,note:'Local note',created:Date.now()});

test('reports are route-specific, ordered from the start and not counted twice',()=>{
 const first=local('a',[103.944,1.3534]), second=local('b',[103.942,1.35335]), away=local('c',[103.942,1.350]);
 const matched=nearbyReports(base,[second,away,first]);
 assert.deepEqual(matched.map(w=>w.report.id),['a','b']);
 assert.ok(matched[0].along<matched[1].along);
 assert.ok(matched[0].away>5&&matched[0].away<15);
 assert.equal(nearbyReports(alternative,[first,second,away]).length,0);
});
test('a report close to the last point can still be found; empty or duplicate points work',()=>{
 const target=local('end',end);
 assert.equal(nearbyReports([start,start,end],[target]).length,1);
 assert.equal(nearbyReports([start],[target]).length,0);
});
test('detour removes duplicate and endpoint-adjacent exclusions',()=>{
 const center:Point=[103.943,1.3533], close:Point=[103.94303,1.3533];
 assert.deepEqual(selectExclusions([start,center,close,end],start,end),[center]);
 assert.deepEqual(selectExclusions([start,end],start,end),[]);
});
test('OneMap BFA parser decodes documented precision and preserves instructions',()=>{
 const fixture={status:0,route_geometry:'{kzFyisxRa@?',route_summary:{total_distance:476,total_time:342},route_instructions:[[null,null,null,null,null,null,null,null,null,'Turn right onto the covered footpath']]};
 const trip=readBfaTrip(fixture);
 assert.ok(trip);assert.equal(trip.metres,476);assert.deepEqual(trip.line[0],[103.81485,1.28718]);assert.deepEqual(trip.steps,['Turn right onto the covered footpath']);
 assert.equal(readBfaTrip({...fixture,status:404}),null);
 assert.equal(readBfaTrip({...fixture,route_geometry:'broken'}),null);
});
test('OneMap addresses parse string coordinates and drop incomplete and duplicate entries',()=>{
 const valid={ADDRESS:'1 Example Road',LATITUDE:'1.3533',LONGITUDE:'103.9451'};
 assert.deepEqual(readOneMapPlaces({results:[valid,valid,{...valid,ADDRESS:'Invalid',LONGITUDE:''}]}),[{name:valid.ADDRESS,point:start}]);
});
test('Valhalla rejects malformed trips without inventing routes',()=>{
 assert.deepEqual(readValhallaTrips({trip:{summary:{length:1,time:100},legs:[{shape:'__'}]},alternates:[null]}),[]);
});

test('a viable alternative with fewer major pins ranks above a faster obstructed route',()=>{
 const a={line:base,metres:620,seconds:540,steps:[]};
 const b={line:alternative,metres:880,seconds:720,steps:[]};
 const pin:Point=[103.943,1.3533];
 assert.deepEqual(selectTripOptions([a],[b,a],[pin]),[b,a]);
 assert.deepEqual(selectTripOptions([a,b],[],[]),[a,b]);
});
