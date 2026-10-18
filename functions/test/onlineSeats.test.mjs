import test from 'node:test';
import assert from 'node:assert/strict';
import {onlineSeatOrder} from '../../src/services/onlineSeats.ts';

for(const count of [2,3,4])test(`${count} perspectivas mantêm o próprio jogador embaixo e os IDs`,()=>{
  const ids=Array.from({length:count},(_,i)=>`p${i}`);
  for(const id of ids){
    const view=onlineSeatOrder(ids,id);
    assert.equal(view[0],id);
    assert.deepEqual([...view].sort(),ids);
  }
});

test('quatro assentos preservam opostos e vizinhos em todas as perspectivas',()=>{
  const ids=['A','B','C','D'];
  for(let index=0;index<4;index++){
    const [bottom,top,left,right]=onlineSeatOrder(ids,ids[index]);
    assert.equal(top,ids[(index+2)%4]);
    assert.equal(right,ids[(index+1)%4]);
    assert.equal(left,ids[(index+3)%4]);
    assert.equal(onlineSeatOrder(ids,top)[1],bottom);
    assert.equal(onlineSeatOrder(ids,right)[2],bottom);
  }
  assert.deepEqual(ids,['A','B','C','D']);
});
