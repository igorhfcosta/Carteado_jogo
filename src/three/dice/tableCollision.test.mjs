import test from 'node:test';
import assert from 'node:assert/strict';
import { getTableCollisionGeometry } from './tableCollision.ts';
import { tableSurface } from '../sceneProportions.ts';

test('the dice floor and surrounding ring cover the oval once, without excess or gaps', () => {
  const { vertices, indices, halfExtents: h, position: p } = getTableCollisionGeometry();
  const inside = (x,z) => (x/tableSurface.radiusX)**2 + (z/tableSurface.radiusZ)**2 <= 1 + 1e-6;
  for(let i=0;i<vertices.length;i+=3){
    assert(inside(vertices[i],vertices[i+2]));
    assert.equal(vertices[i+1],tableSurface.y);
  }
  for(const dx of [-h[0],h[0]])for(const dz of [-h[2],h[2]])assert(inside(p[0]+dx,p[2]+dz));
  assert.equal(p[1]+h[1],tableSurface.y);
  let area=4*h[0]*h[2];
  for(let i=0;i<indices.length;i+=3){
    const [a,b,c]=Array.from(indices.slice(i,i+3),n=>[vertices[n*3],vertices[n*3+2]]);
    const cross=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    assert(cross<0,'upward faces');area-=cross/2;
    const x=(a[0]+b[0]+c[0])/3,z=(a[1]+b[1]+c[1])/3;
    assert(Math.abs(x-p[0])>=h[0]-1e-6 || Math.abs(z-p[2])>=h[2]-1e-6,'no triangle overlaps the dice floor');
  }
  const ovalArea=96/2*Math.sin(2*Math.PI/96)*tableSurface.radiusX*tableSurface.radiusZ;
  assert(Math.abs(area-ovalArea)<1e-4,'complete area without overlap or gaps');
});
