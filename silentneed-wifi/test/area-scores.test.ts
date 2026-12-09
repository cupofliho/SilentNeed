import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {areaScores} from '../lib/area-scores.ts';
import {CHECK_WINDOW,type SharedReport} from '../lib/community.ts';
import type {Area} from '../lib/local.ts';
const areas=JSON.parse(readFileSync(new URL('../public/areas.json',import.meta.url),'utf8')) as Area[];
const now=CHECK_WINDOW+1000;
const base:SharedReport={id:'1',point:[103.74447,1.3846],kind:'obstruction',note:'',grade:'major',created:now,checked:now,state:'active',demo:false,hasPhoto:true};
const minor:SharedReport={...base,id:'2',point:[103.7471952,1.3976555],grade:'minor'};
const kadut:SharedReport={...base,id:'3',point:[103.7548,1.4175]};
const cck=(list:ReturnType<typeof areaScores>)=>list.find(row=>row.area.name==='Choa Chu Kang')!;
test('two Wi-Fi reports in Choa Chu Kang update its score and a nearby planning area gets its own tally',()=>{
 const list=areaScores(areas,[],[base,minor,kadut],now);
 assert.deepEqual([cck(list).value,cck(list).count,cck(list).shared],[28,2,2]);
 assert.equal(list.find(row=>row.area.name==='Sungei Kadut')?.value,20);
});
test('cleared, unconfirmed old and staged shared reports do not affect the score',()=>{
 for(const inactive of [{...base,state:'cleared' as const},{...base,checked:now-CHECK_WINDOW},{...base,demo:true}]){
  const row=cck(areaScores(areas,[],[inactive,minor],now));
  assert.deepEqual([row.value,row.count,row.shared],[8,1,1]);
 }
 assert.equal(cck(areaScores(areas,[],[],now)).value,null);
});
test('private reports still count only when passed from this device',()=>{
 const local={...base,id:'private'};
 assert.equal(cck(areaScores(areas,[local],[minor],now)).privateCount,1);
 assert.equal(cck(areaScores(areas,[local],[minor],now)).value,28);
 assert.equal(cck(areaScores(areas,[],[minor],now)).value,8);
});
