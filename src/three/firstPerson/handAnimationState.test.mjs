import test from 'node:test';
import assert from 'node:assert/strict';
import {getHandState,getFingerCurl,handTiming} from './handAnimationState.ts';
import {getHandDiceRelease,getGripOffset,handReleaseAnchor} from './diceRelease.ts';

test('hand sequence reaches release once, follows through and returns to rest',()=>{
  const states=[-1,.1,.3,.45,.65,.9,1.15,1.5,1.8].map(getHandState);
  assert.deepEqual(states,['rest','open','grabDice','holdingDice','throwPreparation','throwRelease','followThrough','returnToRest','rest']);
  assert.equal(getFingerCurl(handTiming.release),0);
  assert.equal(getFingerCurl(5),getFingerCurl(-1));
  for(const time of Object.values(handTiming)) assert.ok(Math.abs(getFingerCurl(time-.0001)-getFingerCurl(time+.0001))<.01);
});
test('all six release pairs exactly match the grip anchor, with no overlap',()=>{
  for(const dice of [[4,6],[4,8],[4,10],[6,8],[6,10],[8,10]]) {
    const pair=getHandDiceRelease(dice);
    pair.forEach((transform,index)=>{
      const expected=getGripOffset(dice[index],index).add(handReleaseAnchor);
      assert.deepEqual(transform.position,{x:expected.x,y:expected.y,z:expected.z});
      assert.ok(Math.abs(Math.hypot(...Object.values(transform.rotation))-1)<1e-8);
    });
    assert.ok(Math.hypot(pair[0].position.x-pair[1].position.x,pair[0].position.z-pair[1].position.z)>.74);
  }
});
