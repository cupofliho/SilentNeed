import {test} from 'node:test';
import assert from 'node:assert/strict';
import {adviceInput,readAdvice} from '../lib/advice.ts';
test('AI response cannot pick an omitted route or return invented instructions',()=>{
 const clean=adviceInput([{route:2,seconds:720,nearby:2,text:'discard this'},{route:3,seconds:780,nearby:0}])!;
 assert.deepEqual(clean,[{route:2,seconds:720,nearby:2},{route:3,seconds:780,nearby:0}]);
 assert.equal(readAdvice({route:1,reason:'quicker'},clean),null);
 assert.equal(readAdvice({route:2,reason:'cross the road now'},clean),null);
 assert.equal(readAdvice({route:2,reason:'fewer'},clean),null);
 assert.equal(readAdvice({route:3,reason:'fewer'},clean)?.route,3);
 assert.equal(adviceInput([{route:1,seconds:-1,nearby:0}]),null);
});
