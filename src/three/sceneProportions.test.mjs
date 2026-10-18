import test from 'node:test';
import assert from 'node:assert/strict';
import {sceneProportions as p,insetOpponentSeat} from './sceneProportions.ts';
import {diceZoneBounds as dice} from './dice/diceZone.ts';
import {tableLayout} from './utils/tableLayout.ts';
import {getPlayerPositions,playerSeats} from './utils/playerPositions.ts';

test('smaller felt still supports the complete fixed dice zone and all pile footprints',()=>{
 const a=5.3*p.table.felt,b=3.5*p.table.felt;
 const inside=(x,z)=>(x/a)**2+(z/b)**2<1;
 for(const x of [dice.minX,dice.maxX])for(const z of [dice.minZ,dice.maxZ])assert(inside(x,z));
 for(const position of Object.values(tableLayout)){
  for(const dx of [-.44,.44])for(const dz of [-.64,.64])assert(inside(position[0]+dx,position[2]+dz));
  assert(position[0]-.44>dice.maxX);
 }
 assert(p.pileSpacing>.79*.91+.2);
 // The existing physical rim centerline remains within the visible felt.
 for(let i=0;i<96;i++){const t=i/96*Math.PI*2;assert(inside(Math.cos(t)*5.2,Math.sin(t)*3.4));}
});
test('seat inset preserves order, viewer, heights and original transforms for 2/3/4 players',()=>{
 const original=structuredClone(playerSeats);
 for(const count of [2,3,4]){
  const players=Array.from({length:count},(_,i)=>({id:`p${i}`,seat:i===0?'bottom':'top'}));
  const seats=getPlayerPositions(players,players[0].id);
  assert.deepEqual(seats.map(s=>s.player.id),players.map(s=>s.id));
  assert.deepEqual(seats[0].position,playerSeats[count][0].position);
  for(let i=1;i<count;i++){
   const previous=playerSeats[count][i];
   const next=seats[i];assert.deepEqual(next.position,previous.position);assert.equal(next.rotation,previous.rotation);
   const visual=insetOpponentSeat(next.position);assert.equal(visual[1],previous.position[1]);
   assert(Math.abs(Math.hypot(visual[0]-previous.position[0],visual[2]-previous.position[2])-.15)<1e-7);
  }
 }
 assert.deepEqual(playerSeats,original);
});

