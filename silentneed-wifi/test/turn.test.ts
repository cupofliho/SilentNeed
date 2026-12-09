import {test} from 'node:test';
import assert from 'node:assert/strict';
import {routeClip,turnPoint,selectSectors,exclusionRing,sectorRadius,entersMarkedArea} from '../lib/turn.ts';
import {readValhallaTrips,selectTripOptions,type Trip} from '../lib/trip.ts';
import type {Point} from '../lib/core.ts';
const turn:Point=[103.816,1.2873],start:Point=[103.816,1.287],end:Point=[103.8163,1.2873];
test('turn diagrams preserve approach and turn direction and reject a distant maneuver',()=>{
 const clip=routeClip([start,turn,end],turn)!;
 assert.ok(clip.hasBefore&&clip.hasAfter);
 assert.ok(clip.before[0][1]>25); // approach from south on a north-up sketch
 assert.ok(clip.after.at(-1)![0]>25); // leaves east
 const mid=routeClip([start,turn,end],[103.816,1.28715])!;
 assert.ok(mid.before.length>=2&&mid.after.length>=2);
 assert.equal(routeClip([start,turn,end],[103.9,1.31]),null);
 assert.deepEqual(turnPoint('1.2873,103.816'),turn);
 assert.equal(turnPoint(' , '),undefined);
});
test('polygon shows different minor/major avoidance sectors and protects trip entrances',()=>{
 const a={point:turn,grade:'minor',extent:'wide'} as const,b={point:turn,grade:'major',extent:'wide'} as const;
 const ringA=exclusionRing(a),ringB=exclusionRing(b);
 assert.equal(ringA.length,5);assert.deepEqual(ringA[0],ringA[4]);
 assert.ok(ringB[0][0]<ringA[0][0]&&ringB[0][1]<ringA[0][1]);
 assert.deepEqual(selectSectors([a,b,{point:[103.816,1.2867],grade:'major'}],[103.816,1.2867],[103.817,1.2873]),[b]);
 assert.equal(sectorRadius(a),12);
});
test('minor obstruction can change preference but major remains weighted first',()=>{
 const finish:Point=[103.8174,1.2873];
 const a:Trip={line:[start,turn,finish],steps:[],seconds:300,metres:250};
 const b:Trip={line:[start,[103.8152,1.287], [103.8154,1.2882],[103.8174,1.2882],finish],steps:[],seconds:500,metres:400};
 assert.equal(selectTripOptions([a,b],[],[{point:turn,grade:'minor'}])[0],b);
 assert.equal(selectTripOptions([a,b],[],[{point:turn,grade:'minor'},{point:b.line[1],grade:'major'}])[0],a);
});
test('Valhalla maneuver index becomes map position and malformed index stays text only',()=>{
 function encode(points:Point[]){
  let x0=0,y0=0;let out='';
  const part=(delta:number)=>{let n=delta<0?~(delta<<1):delta<<1;while(n>=32){out+=String.fromCharCode((n&31|32)+63);n>>>=5;}out+=String.fromCharCode(n+63);};
  for(const [x,y] of points){const dx=Math.round(x*1e6),dy=Math.round(y*1e6);part(dy-y0);part(dx-x0);x0=dx;y0=dy;}
  return out;
 }
 const [route]=readValhallaTrips({trip:{summary:{time:100,length:.14},legs:[{shape:encode([start,turn,end]),maneuvers:[{begin_shape_index:1,instruction:'Turn right',length:.03},{begin_shape_index:50,instruction:'Continue'}]}]}});
 assert.deepEqual(route.maneuvers?.[0],{instruction:'Turn right',point:turn,metres:30});
 assert.equal(route.maneuvers?.[1].point,undefined);
});


test('checks the exact square: opposite pavement can be near the pin without entering the marked area',()=>{
 const pin={point:[103.816,1.2873] as Point,grade:'major' as const};
 const blocked:Point[]=[[103.816,1.2867],[103.816,1.2881]];
 const parallel:Point[]=[[103.81617,1.2867],[103.81617,1.2881]];
 assert.equal(entersMarkedArea(blocked,pin),true); // crosses between vertices
 assert.equal(entersMarkedArea(parallel,pin),false);
 assert.equal(entersMarkedArea(parallel,{...pin,extent:'wide'}),true);
 const detour:Point[]=[[103.816,1.2867],[103.816,1.2869],[103.81617,1.2869],[103.81617,1.2878],[103.816,1.2878],[103.816,1.2881]];
 assert.equal(entersMarkedArea(detour,pin),false);
 const turnsTooSoon:Point[]=[[103.816,1.2867],[103.81617,1.2867],[103.81617,1.28731],[103.816,1.28731],[103.816,1.2881]];
 assert.equal(entersMarkedArea(turnsTooSoon,pin),true);
});
