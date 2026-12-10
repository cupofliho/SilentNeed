import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chooseCloseRoute,closeEndpointCount,endpointGaps,gpsReading,validateEndpoints,WARN_GAP_METRES,MAX_GAP_METRES} from '../lib/accuracy.ts';
import type {Point} from '../lib/core.ts';
import type {Trip} from '../lib/trip.ts';
const start:Point=[103.9451,1.3533],end:Point=[103.9402,1.3534];
const route=(a:Point,b:Point):Trip=>({line:[a,b],steps:[],metres:560,seconds:490});
test('keeps chosen pins separate, warns for a possible road-side jump and rejects distant endpoints',()=>{
 const close=route([103.945102,1.353303],[103.940203,1.353404]);
 const across=route([103.9451,1.35347],end);
 const far=route([103.9451,1.354],end);
 const gaps=endpointGaps(across,start,end)!;
 assert.deepEqual(gaps[0].requested,start);assert.deepEqual(gaps[0].mapped,across.line[0]);
 assert.ok(gaps[0].metres>WARN_GAP_METRES&&gaps[0].metres<MAX_GAP_METRES);
 assert.equal(closeEndpointCount(close,start,end),2);
 assert.equal(closeEndpointCount(across,start,end),1);
 assert.deepEqual(validateEndpoints([close,across,far],start,end),[close,across]);
 assert.equal(endpointGaps({...close,line:[]},start,end),null);
});
test('coarse GPS is explicitly an estimate and invalid readings are never pins',()=>{
 const reading={longitude:start[0],latitude:start[1],accuracy:13.6};
 assert.deepEqual(gpsReading(reading),{point:start,metres:14,precise:true});
 assert.equal(gpsReading({...reading,accuracy:55})?.precise,false);
 assert.equal(gpsReading({...reading,accuracy:NaN}),null);
 assert.equal(gpsReading({...reading,longitude:0}),null);
});

test('prioritises closer entrances among eligible candidates without proposing a blocked route',()=>{
 const away=route([103.9451,1.35347],end);
 const close={...route(start,end),seconds:540};
 assert.equal(chooseCloseRoute([away,close],start,end,()=>true),1);
 assert.equal(chooseCloseRoute([away,close],start,end,c=>c!==close),0);
 assert.equal(chooseCloseRoute([away,close],start,end,()=>false),-1);
});
