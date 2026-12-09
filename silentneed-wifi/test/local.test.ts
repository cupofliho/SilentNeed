import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {areaName,decodeShape,inArea,loadReports,score,storageKey,validKind,type Area,type LocalReport} from '../lib/local.ts';
import {sameOrigin,json} from '../lib/server.ts';
const report:LocalReport={id:'r',point:[103.9451,1.3533],kind:'obstruction',note:'Ramp blocked',grade:'major',created:42};
const areas:Area[]=JSON.parse(readFileSync(new URL('../public/areas.json',import.meta.url),'utf8'));
test('manual reports round-trip and invalid stored records are ignored',()=>{
 assert.equal(storageKey,'silentneed.obstructions.v1');
 assert.deepEqual(loadReports(JSON.stringify([report,null,{...report,point:[0,0]},{...report,kind:'__proto__'}])),[report]);
 assert.deepEqual(loadReports('malformed'),[]);
 assert.equal(validKind('constructor'),false);
});
test('counts only stored reports, leaves unknown unscored, and caps scores',()=>{
 assert.equal(score([]),null);assert.equal(score([report,{...report,grade:'minor'}]),28);assert.equal(score(Array(9).fill(report)),100);
});
test('Singapore planning areas cover the known Tampines MRT point',()=>{
 assert.equal(areas.length,55);assert.equal(new Set(areas.map(a=>a.name)).size,55);assert.equal(areaName(report.point,areas),'Tampines');assert.equal(areaName([0,0],areas),'Outside mapped areas');
 assert.ok(areas.every(a=>inArea(a.point,a)));
});
test('decodes Valhalla 6-digit polyline and rejects incomplete shapes',()=>{
 const fixture='_ibE_seK_ibE_ibE';
 assert.deepEqual(decodeShape(fixture),[[0.2,0.1],[0.3,0.2]]);
 assert.throws(()=>decodeShape('_'));
});
test('server input bounds and browser same-origin check',async()=>{
 assert.equal(sameOrigin(new Request('http://localhost/api/scan',{headers:{host:'localhost',origin:'https://other.example'}})),false);
 assert.equal(sameOrigin(new Request('http://localhost/api/scan',{headers:{host:'localhost',origin:'http://localhost'}})),true);
 await assert.rejects(json(new Request('http://localhost',{method:'POST',body:'{"too":"long"}'}),5));
 assert.deepEqual(await json(new Request('http://localhost',{method:'POST',body:'{"ok":true}'})),{ok:true});
});
