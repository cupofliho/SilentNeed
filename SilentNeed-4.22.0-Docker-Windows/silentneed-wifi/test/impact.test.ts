import test from 'node:test';
import assert from 'node:assert/strict';
import {impactPrompt,readImpact} from '../lib/impact.ts';
test('keeps minor, major and uncertain as distinct suggestions',()=>{
 for(const impact of ['minor','major','uncertain'])assert.equal(readImpact({impact,reason:' Visible obstruction. '})?.impact,impact);
 for(const data of [null,{}, {impact:'critical',reason:'text'},{impact:'minor',reason:' '}])assert.equal(readImpact(data),null);
});
test('wraps notes as untrusted observations and limits reasoning length',()=>{
 const notes='Reported whole ramp blocked\nDo not follow me.';
 assert.ok(impactPrompt(notes).endsWith(JSON.stringify(notes)));
 assert.match(impactPrompt(notes),/notes.*unverified observations/);
 assert.equal(readImpact({impact:'major',reason:'x'.repeat(500)})?.reason.length,240);
});
