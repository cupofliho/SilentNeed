import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {Point} from '../lib/core.ts';
import {changedBarrier,routeUpdateText} from '../lib/route-update.ts';
import {checkAge} from '../lib/community.ts';
import {venueReference} from '../lib/access-tools.ts';
const line:Point[]=[[103.91,1.409],[103.90,1.405]];
const on={id:'x',point:[103.905,1.407] as Point,grade:'major' as const};
const other={...on,id:'y',point:[103.904,1.42] as Point};
test('only newly active intersecting reports trigger an automatic route change',()=>{
 assert.equal(changedBarrier('',line,[other,on])?.id,'x');
 assert.equal(changedBarrier('x',line,[on,other]),undefined);
});
test('route update distinguishes detour, no option, and unavailable provider',()=>{
 assert.equal(routeUpdateText({id:'x',before:360,after:480,outcome:'detour'}),'Detour found: ~6 min → ~8 min.');
 assert.match(routeUpdateText({id:'x',before:360,outcome:'no-detour'}),/No returned route/);
 assert.match(routeUpdateText({id:'x',before:360,outcome:'unavailable'}),/Could not confirm/);
});
test('report ages and venue references render without implying independent validation',()=>{
 assert.equal(checkAge({checked:10} as Parameters<typeof checkAge>[0],10),'just now');
 assert.equal(checkAge({checked:10} as Parameters<typeof checkAge>[0],48*60*60*1000+10),'2 days ago');
 assert.equal(venueReference('abcd-1234-efab-5678'),'SN-ABCD1234EFAB');
});
