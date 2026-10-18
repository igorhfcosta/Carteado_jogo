import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {cameraComposition as c,getCameraComposition,getCameraViewportMode,getResponsiveCameraComposition} from './cameraComposition.ts';

test('responsive safe frame contains opponents and functional table volume, also during dice focus',()=>{
 for(const [width,height] of [[320,844],[390,844],[768,1024],[1000,1000],[1024,768],[1440,900],[844,390],[3440,1440]]) {
  const aspect=width/height;
  const frame=getResponsiveCameraComposition(width,height);
  const camera=new PerspectiveCamera(frame.fov,aspect,c.near,c.far);
  camera.position.fromArray(frame.position);
  for(const focus of [false,true]) {
   const target=new Vector3(...frame.target);if(focus)target.add(new Vector3(...c.diceOffset));
   camera.lookAt(target);camera.updateMatrixWorld();
   const blend=Math.max(0,Math.min(1,(aspect-1.25)/.35));
   const volumes=[{...c.bounds,z:[c.bounds.z[0],c.bounds.z[1]+(-.7-c.bounds.z[1])*blend]},{x:[-4.3,4.3],y:[0,1.5],z:[-1.8,1.95]}];
   for(const volume of volumes)for(const x of volume.x)for(const y of volume.y)for(const z of volume.z){
    const p=new Vector3(x,y,z).project(camera);
    assert(Math.abs(p.x)<1&&Math.abs(p.y)<.88&&Math.abs(p.z)<1,`${aspect}: ${p.toArray()}`);
   }
  }
 }
});

test('fit varies continuously through standard aspect thresholds',()=>{
 for(const aspect of [.75,1,1.25]) {
  const a=getCameraComposition(aspect-1e-5),b=getCameraComposition(aspect+1e-5);
  assert(Math.abs(a.position[2]-b.position[2])<.01);
  assert(Math.abs(a.fov-b.fov)<.01);
 }
});

test('short landscape gets its own frame while approved desktop remains unchanged',()=>{
 assert.equal(getCameraViewportMode(1366,768),'standard');
 assert.equal(getCameraViewportMode(960,1440),'standard');
 assert.equal(getCameraViewportMode(844,390),'compactLandscape');
 const approved=getCameraComposition(1366/768);
 assert.deepEqual(getResponsiveCameraComposition(1366,768),{...approved,mode:'standard'});
 const compact=getResponsiveCameraComposition(844,390);
 assert.equal(compact.mode,'compactLandscape');
 assert.equal(compact.fov,47);
 assert(compact.target[1]<approved.target[1]);
});
