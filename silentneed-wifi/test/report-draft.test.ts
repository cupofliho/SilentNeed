import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readCaseDraft,readReportDraft} from '../lib/report-draft.ts';
import {venueQueue} from '../lib/venue-queue.ts';
import {venueBrief} from '../lib/access-tools.ts';
import {CHECK_WINDOW,type SharedReport} from '../lib/community.ts';
const now=Date.parse('2026-12-09T00:00:00Z');
const draft={impact:'major',reason:'Barrier covers the shown path.',kind:'obstruction',extent:'path',summary:'Barrier across the path.',action:'inspect_path'};
const report:SharedReport={id:'a',point:[103.75,1.40],grade:'major',kind:'obstruction',extent:'path',state:'active',checked:now,created:now-200,hasPhoto:false,note:'Private-on-Wi-Fi original note',demo:false};
test('draft validation rejects unknown enumerations and malformed output but preserves explicit uncertainty',()=>{
 assert.equal(readReportDraft(draft)?.extent,'path');
 assert.equal(readReportDraft({...draft,impact:'uncertain',kind:'unknown',extent:'unknown'})?.kind,'unknown');
 assert.equal(readReportDraft({...draft,action:'constructor'}),null);
 assert.equal(readReportDraft({...draft,extent:'whole-road'}),null);
 assert.equal(readReportDraft({impact:'minor',reason:'Missing fields'}),null);
 assert.equal(readCaseDraft({...draft,summary:'a'.repeat(181)}),null);
});
test('venue exports edited draft without reporter notes by default or claims of a submission',()=>{
 const text=venueBrief({...report,caseDraft:{summary:'Reporter-edited description.',action:'inspect_site'}},'Choa Chu Kang',now);
 assert.match(text,/Reporter-edited description/);assert.match(text,/No organisation or OneService submission/);
 assert.doesNotMatch(text,/Private-on-Wi-Fi original note/);
});
test('fix list prioritises major then older cases and separates practice, stale and cleared',()=>{
 const minor={...report,id:'minor',grade:'minor' as const,created:now-500};
 const demo={...report,id:'demo',demo:true};
 const stale={...report,id:'stale',checked:now-CHECK_WINDOW};
 const cleared={...report,id:'cleared',state:'cleared' as const};
 const data=[minor,stale,demo,cleared,{...report,id:'new',created:now},report];
 assert.deepEqual(venueQueue(data,now,[],'','active').map(r=>r.report.id),['a','new','minor']);
 assert.deepEqual(venueQueue(data,now,[],'','active',true).map(r=>r.report.id),['demo']);
 assert.deepEqual(venueQueue(data,now,[],'','stale').map(r=>r.report.id),['stale']);
 assert.deepEqual(venueQueue(data,now,[],'','cleared').map(r=>r.report.id),['cleared']);
});
