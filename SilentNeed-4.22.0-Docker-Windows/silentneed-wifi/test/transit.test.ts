import test from 'node:test';
import assert from 'node:assert/strict';
import {readTransitTrips,singaporeClock,tripNearbyReports,tripHitsReport} from '../lib/transit.ts';
import type {Point} from '../lib/core.ts';
import type {LocalReport} from '../lib/local.ts';
function encode(path:Point[]){
 let x=0,y=0;const one=(i:number)=>{let n=i<0?~(i<<1):i<<1,s='';while(n>=32){s+=String.fromCharCode((n&31|32)+63);n>>=5;}return s+String.fromCharCode(n+63);};
 return path.map(([lon,lat])=>{const a=Math.round(lat*1e5),b=Math.round(lon*1e5);const s=one(a-y)+one(b-x);x=b;y=a;return s;}).join('');
}
const a:Point=[103.746,1.398],b:Point=[103.747,1.398],c:Point=[103.744,1.386],d:Point=[103.743,1.386];
const stop=(name:string,p:Point)=>({name,lat:p[1],lon:p[0]});
const leg=(mode:string,service:string,from:string,to:string,path:Point[])=>({mode,route:service,from:stop(from,path[0]),to:stop(to,path.at(-1)!),duration:210,distance:120,legGeometry:{points:encode(path)}});
const walk1=leg('WALK','','Origin','Yew Tee',[a,b]),walk2=leg('WALK','','Choa Chu Kang','Destination',[c,d]);
const rail=leg('SUBWAY','NS','Yew Tee','Choa Chu Kang',[b,c]);
const bus=leg('BUS','979','Yew Tee','Choa Chu Kang',[b,c]);
const data=(...legs:unknown[])=>({plan:{itineraries:[{duration:960,walkDistance:250,legs}]}});
test('OneMap parameters use Singapore local date and clock',()=>{
 assert.deepEqual(singaporeClock(new Date('2026-12-08T18:19:47Z')),{date:'09-12-2026',time:'02:19:47'});
});
test('reads bus, subway, walk/roll and transfer legs; strict mode excludes other transport',()=>{
 const t=readTransitTrips(data(walk1,bus,rail,walk2),'transit')[0];
 assert.deepEqual(t.transit?.legs.map(l=>l.mode),['walk','bus','rail','walk']);
 assert.equal(t.transit?.transfers,1);assert.equal(t.transit?.walkMetres,250);assert.equal(t.seconds,960);
 assert.equal(readTransitTrips(data(walk1,bus,rail,walk2),'bus').length,0);
 assert.equal(readTransitTrips(data(walk1,bus,walk2),'bus')[0].transit?.legs[1].service,'979');
 assert.equal(readTransitTrips(data(walk1,rail,walk2),'rail')[0].transit?.legs[1].mode,'rail');
 assert.equal(readTransitTrips(data(walk1,walk2),'transit').length,0);
});
test('only mapped walking connections are checked, not the rail or bus line or missing geometry',()=>{
 const t=readTransitTrips(data(walk1,rail,walk2),'rail')[0];
 const r=(id:string,point:Point):LocalReport=>({id,point,kind:'obstruction',note:'',grade:'major',created:1});
 const report=r('walk',[103.7465,1.398]),onTrack=r('track',[103.7455,1.392]);
 assert.deepEqual(tripNearbyReports(t,[report,onTrack]).map(v=>v.report.id),['walk']);
 assert.equal(tripHitsReport(t,report),true);assert.equal(tripHitsReport(t,onTrack),false);
 const partial=readTransitTrips(data({...walk1,legGeometry:{}},rail,walk2),'rail')[0];
 assert.ok(partial.transit?.walkGeometryMissing);
 assert.deepEqual(tripNearbyReports(partial,[report,onTrack]),[]);
});
