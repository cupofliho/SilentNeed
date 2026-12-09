import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {type Place,placeRank,postalCode,combinePlaces} from '../lib/places.ts';
import {readLifts,liftNoticesNear} from '../lib/lifts.ts';
import {validPoint} from '../lib/core.ts';
const exits:Place[]=JSON.parse(readFileSync(new URL('../public/rail-exits.json',import.meta.url),'utf8'));
test('real exit index is bundled, searchable without a token and geographically valid',()=>{
 assert.equal(exits.length,613);
 assert.ok(exits.every(p=>p.station&&validPoint(p.point)));
 assert.ok(placeRank('tampines exit',exits).some(p=>p.station==='Tampines'));
 assert.ok(placeRank('punggol coast',exits).some(p=>p.station==='Punggol Coast'));
});
test('postcode lookup recognises Singapore formatting and drops unrelated postal codes',()=>{
 assert.equal(postalCode('Singapore (528523)'),'528523');
 assert.equal(postalCode('S528523'),'528523');
 assert.equal(postalCode('52852'),null);
 assert.equal(postalCode('082003'),'082003');
 const place:Place={name:'1 Tampines Walk Singapore 528523',point:[103.94,1.35]};
 assert.deepEqual(combinePlaces('S528523',exits,[place,place,{...place,name:'Wrong code 528524'}]),[place]);
});
test('official notices link to an area near the route without inventing lift coordinates',()=>{
 const notices=readLifts({value:[{StationName:'Tampines',StationCode:'EW2',LiftID:'example',LiftDesc:'Example exit lift under maintenance'}, {StationName:'Woodlands',StationCode:'NS9',LiftDesc:'Example lift'}]});
 assert.ok(notices);
 const exit=exits.find(p=>p.station==='Tampines')!;
 const start:[number,number]=[exit.point[0]-.001,exit.point[1]];
 assert.deepEqual(liftNoticesNear([start,exit.point],notices,exits).map(n=>n.station),['Tampines']);
 assert.deepEqual(readLifts({value:[]}),[]);
 assert.equal(readLifts({unexpected:[]}),null);
});
