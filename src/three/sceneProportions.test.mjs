import test from 'node:test';
import assert from 'node:assert/strict';
import {sceneProportions as p,insetOpponentSeat,tableSurface,getTableRimSegments} from './sceneProportions.ts';
import {diceZoneBounds as dice} from './dice/diceZone.ts';
import {tableLayout} from './utils/tableLayout.ts';
import {getPlayerPositions,playerSeats} from './utils/playerPositions.ts';

test('smaller felt still supports the complete fixed dice zone and all pile footprints',()=>{
 const a=tableSurface.radiusX,b=tableSurface.radiusZ;
 const inside=(x,z)=>(x/a)**2+(z/b)**2<1;
 const margin=p.safety.tabletopMargin;
 for(const x of [dice.minX-margin,dice.maxX+margin])for(const z of [dice.minZ-margin,dice.maxZ+margin])assert(inside(x,z));
 for(const position of Object.values(tableLayout)){
  for(const dx of [-.44,.44])for(const dz of [-.64,.64])assert(inside(position[0]+dx,position[2]+dz));
  assert(position[0]-.44>dice.maxX);
 }
 assert(p.pileSpacing>.79*.91+.2);
 // Every rim collider corner must remain on the visible felt.
 for(const s of getTableRimSegments())for(const x of [-s.length/2-.015,s.length/2+.015])for(const z of [-p.safety.rimHalfWidth,p.safety.rimHalfWidth]){
  assert(inside(s.x+Math.cos(s.angle)*x+Math.sin(s.angle)*z,s.z-Math.sin(s.angle)*x+Math.cos(s.angle)*z));
 }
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
   assert(Math.abs(Math.hypot(visual[0]-previous.position[0],visual[2]-previous.position[2])-p.opponentInset)<1e-7);
  }
 }
 assert.deepEqual(playerSeats,original);
});

