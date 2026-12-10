import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readTravelProfile,travelProfiles} from '../lib/travel-profile.ts';

test('profile values restore only supported choices',()=>{
 for(const invalid of ['',null,undefined,'toString','estimate','transit',1])assert.equal(readTravelProfile(invalid),null);
 assert.equal(readTravelProfile('wheelchair'),'wheelchair');
 assert.equal(readTravelProfile('walking'),'walking');
});

test('wheelchair and walking profiles use distinct routing modes',()=>{
 assert.equal(travelProfiles.wheelchair.mode,'estimate');
 assert.equal(travelProfiles.walking.mode,'walking');
});
