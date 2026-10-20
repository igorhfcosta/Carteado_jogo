import { getHandDiceRelease, handReleaseDirection, handReleaseVelocity } from './diceRelease.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import RAPIER from '@dimforge/rapier3d-compat';
import { Quaternion, Vector3 } from 'three';
import { createDieDefinition } from '../dice/diceGeometry.ts';
import { readDieResult } from '../utils/diceResult.ts';
import { diceZoneBounds as bounds, getDiceReleaseTransform, getDiceThrowImpulse, getDiceZoneColliders, isInsideDiceZone } from '../dice/diceZone.ts';
import { getTableCollisionGeometry } from '../dice/tableCollision.ts';
import { getTableRimSegments, sceneProportions } from '../sceneProportions.ts';

test('72 first-person paired throws stay inside the dice zone and resolve from physical orientations', async () => {
  await RAPIER.init();
  let seed = 20260912;
  const random = () => { seed = Math.imul(seed,1664525)+1013904223|0; return (seed>>>0)/4294967296; };
  const pairs = [[4,6],[4,8],[4,10],[6,8],[6,10],[8,10]];
  for (const pair of pairs) for (let trial=0; trial<12; trial++) {
    const world = new RAPIER.World({x:0,y:-9.81,z:0});
    try {
      const surface=getTableCollisionGeometry();
      world.createCollider(RAPIER.ColliderDesc.trimesh(surface.vertices,surface.indices).setFriction(.9).setRestitution(.16));
      world.createCollider(RAPIER.ColliderDesc.cuboid(...surface.halfExtents).setTranslation(...surface.position).setFriction(.9).setRestitution(.16));
      for(const s of getTableRimSegments())world.createCollider(RAPIER.ColliderDesc.cuboid(s.length/2+.015,.13,sceneProportions.safety.rimHalfWidth).setTranslation(s.x,.08,s.z).setRotation(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),s.angle)).setFriction(.7).setRestitution(.2));
      for(const wall of getDiceZoneColliders()) world.createCollider(RAPIER.ColliderDesc.cuboid(...wall.halfExtents).setTranslation(...wall.position).setFriction(.65).setRestitution(.18));
      const definitions=pair.map(createDieDefinition);
      const bodies=definitions.map((definition,index)=>{
        const normal=definition.sides===4?definition.vertices[0].clone().normalize():definition.faces[0].normal;
        const q=new Quaternion().setFromUnitVectors(normal,new Vector3(0,1,0));
        const p=getHandDiceRelease(pair)[index].position;
        const body=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z).setRotation(q).setLinearDamping(.45).setAngularDamping(.35).setCcdEnabled(true).setAdditionalSolverIterations(4));
        world.createCollider(RAPIER.ColliderDesc.convexHull(definition.hull).setMass(.12).setFriction(.85).setRestitution(.28),body);
        return body;
      });
      let resolved=false;
      for(let attempt=0;attempt<3 && !resolved;attempt++) {
        bodies.forEach((body,index)=>{
          body.setTranslation(attempt === 0 ? getHandDiceRelease(pair)[index].position : getDiceReleaseTransform(index).position,true);
          body.setLinvel(attempt === 0 ? handReleaseDirection.clone().multiplyScalar(handReleaseVelocity) : {x:0,y:0,z:0},true); body.setAngvel({x:0,y:0,z:0},true);
          const {impulse,torque}=getDiceThrowImpulse(attempt,random);
          body.applyImpulse(impulse,true); body.applyTorqueImpulse(torque,true);
        });
        let stable=0;
        for(let step=0;step<300;step++) {
          world.step();
          bodies.forEach((body,index)=>{
            assert.ok(isInsideDiceZone(body.translation()),`${pair} trial ${trial}: center escaped`);
            const p=body.translation(), q=body.rotation();
            for(const vertex of definitions[index].vertices) {
              const v=vertex.clone().applyQuaternion(q).add(p);
              assert.ok(v.x>=bounds.minX-.045 && v.x<=bounds.maxX+.045 && v.z>=bounds.minZ-.045 && v.z<=bounds.maxZ+.045,`${pair}: vertex crossed a wall`);
              // At 60 Hz an impact can briefly overlap the contact surface; the
              // body must remain on the tabletop and its resting hull above it.
              assert.ok(p.y>0,`${pair}: body fell below the table`);
            }
          });
          const quiet=bodies.every(body=>{ const v=body.linvel(),a=body.angvel(); return body.isSleeping() || (Math.hypot(v.x,v.y,v.z)<.045 && Math.hypot(a.x,a.y,a.z)<.1); });
          stable=quiet?stable+1:0;
          if(step>45 && stable>24) {
            const results=bodies.map((body,index)=>readDieResult(definitions[index],body.rotation()));
            bodies.forEach((body,index)=>definitions[index].vertices.forEach(vertex=>{
              assert.ok(vertex.clone().applyQuaternion(body.rotation()).add(body.translation()).y>=-.015,'resting hull penetrates tabletop');
            }));
            resolved=results.every((r,index)=>r.readable && r.value>=1 && r.value<=pair[index]);
            break;
          }
        }
      }
      assert.ok(resolved,`${pair} trial ${trial} must resolve within the runtime retry limit`);
    } finally { world.free(); }
  }
});
