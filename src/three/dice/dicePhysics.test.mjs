import assert from "node:assert/strict";
import test from "node:test";
import { Euler, Quaternion, Vector3 } from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import { createDieDefinition, createDieGeometry } from "./diceGeometry.ts";
import { readDieResult } from "../utils/diceResult.ts";

const up = new Vector3(0, 1, 0);
const sidesList = [4, 6, 8, 10];

for (const sides of sidesList) {
  test(`D${sides}: closed convex geometry and all physical result orientations`, () => {
    const definition = createDieDefinition(sides);
    assert.equal(definition.faces.length, sides);
    const edges = new Map();
    for (const face of definition.faces) {
      for (const index of face.indices) {
        assert.ok(Math.abs(definition.vertices[index].clone().sub(face.center).dot(face.normal)) < 1e-7, "face must be planar");
      }
      for (const vertex of definition.vertices) {
        assert.ok(vertex.clone().sub(face.center).dot(face.normal) < 1e-7, "all vertices must be within every face plane");
      }
      face.indices.forEach((index, i) => {
        const edge = [index, face.indices[(i + 1) % face.indices.length]].sort((a, b) => a - b).join(":");
        edges.set(edge, (edges.get(edge) ?? 0) + 1);
      });
    }
    assert.ok([...edges.values()].every((count) => count === 2), "every edge joins exactly two faces");
    assert.equal(definition.vertices.length - edges.size + definition.faces.length, 2);
    const orientations = sides === 4
      ? definition.vertices.map((vertex, index) => ({ normal: vertex.clone().normalize(), value: index + 1 }))
      : definition.faces;
    const values = new Set();
    for (const face of orientations) {
      const quaternion = new Quaternion().setFromUnitVectors(face.normal, up);
      const result = readDieResult(definition, quaternion);
      assert.equal(result.value, face.value);
      assert.ok(result.readable);
      assert.ok(result.alignment > 0.99999);
      values.add(result.value);
    }
    assert.equal(values.size, sides);
    const geometry = createDieGeometry(definition);
    assert.ok([...geometry.attributes.position.array].every(Number.isFinite));
    assert.ok([...geometry.attributes.uv.array].every((value) => value >= 0 && value <= 1));
    geometry.dispose();
  });
}

test("D6 rejects a die balanced on its edge", () => {
  const rotation = new Quaternion().setFromEuler(new Euler(Math.PI / 4, 0, 0));
  assert.equal(readDieResult(createDieDefinition(6), rotation).readable, false);
});

test("Rapier settles actual D4/D6/D8/D10 convex bodies to readable physical outcomes", async () => {
  await RAPIER.init();
  let seed = 20260911;
  const random = () => {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0;
    return (seed >>> 0) / 4294967296;
  };
  for (const sides of sidesList) {
    const definition = createDieDefinition(sides);
    const observed = new Set();
    for (let throwIndex = 0; throwIndex < 16; throwIndex += 1) {
      const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
      try {
        const table = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.15, 0));
        world.createCollider(RAPIER.ColliderDesc.cuboid(5.3, 0.15, 3.5).setFriction(0.9).setRestitution(0.16), table);
        const rotation = new Quaternion().setFromEuler(new Euler(random() * 6, random() * 6, random() * 6));
        const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(0, 1.65, 0)
          .setRotation(rotation)
          .setLinearDamping(0.45)
          .setAngularDamping(0.35)
          .setCcdEnabled(true)
          .setAdditionalSolverIterations(4));
        const hull = RAPIER.ColliderDesc.convexHull(definition.hull);
        assert.ok(hull);
        world.createCollider(hull.setMass(0.12).setFriction(0.85).setRestitution(0.28), body);
        body.applyImpulse({ x: (random() - 0.5) * 0.08, y: 0.1, z: -0.08 }, true);
        body.applyTorqueImpulse({ x: (random() - 0.5) * 0.1, y: (random() - 0.5) * 0.08, z: (random() - 0.5) * 0.1 }, true);
        for (let step = 0; step < 600; step += 1) {
          world.step();
          if (step > 60 && body.isSleeping()) break;
        }
        const result = readDieResult(definition, body.rotation());
        assert.ok(body.translation().y > 0, `D${sides} must remain above the table`);
        assert.ok(body.isSleeping(), `D${sides} throw ${throwIndex} must settle`);
        assert.ok(result.readable, `D${sides} throw ${throwIndex} must rest on a face (${result.alignment})`);
        assert.ok(result.value >= 1 && result.value <= sides);
        observed.add(result.value);
      } finally {
        world.free();
      }
    }
    assert.ok(observed.size >= 3, `D${sides} throws must not collapse to a fixed outcome`);
  }
});
