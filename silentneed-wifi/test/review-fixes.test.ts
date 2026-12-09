import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {labelEntrances,combinePlaces,placeId,type Place} from '../lib/places.ts';
import {boardCapacity,visibleBoard,ARCHIVE_WAIT,type SharedReport} from '../lib/community.ts';
const entries=JSON.parse(readFileSync(new URL('../public/rail-exits.json',import.meta.url),'utf8')) as Place[];
test('same-name separated entrances can be distinguished, while near duplicate pins collapse',()=>{
 const label='Bukit Panjang MRT · Exit A';
 const found=combinePlaces(label,labelEntrances(entries),[]).filter(p=>p.name===label);
 assert.ok(found.length>=2);
 assert.equal(new Set(found.map(placeId)).size,found.length);
 assert.ok(found.every(p=>p.detail?.includes('Mapped pin')));
 assert.equal(labelEntrances([{name:'A',point:[103.8,1.3]},{name:'A',point:[103.8,1.30001]}]).length,1);
});
const t=2*ARCHIVE_WAIT;
const sample:SharedReport={id:'r',point:[103.8,1.3],kind:'obstruction',note:'No curb ramp here',grade:'major',created:1,checked:t,state:'active',hasPhoto:false,demo:false};
test('capacity archives only old cleared records, preserving the history',()=>{
 const old={...sample,id:'old',state:'cleared' as const,checked:t-ARCHIVE_WAIT};
 const recent={...sample,id:'recent',state:'cleared' as const,checked:t-1000};
 assert.equal(boardCapacity([sample,recent],t,2),null);
 const retained=boardCapacity([sample,recent,old],t,3)!;
 assert.equal(retained.length,3);
 assert.deepEqual(visibleBoard(retained).map(r=>r.id),['r','recent']);
 assert.equal(retained[2].archivedAt,t);
 assert.equal(old.id,'old');
});
