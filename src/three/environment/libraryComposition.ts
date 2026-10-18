/** Background-only layout. No camera, seat or gameplay coordinates belong here. */
export const libraryComposition = {
  backShelfX: [-4.05, 4.05],
  backShelfZ: -13.2,
  sideShelfX: 8.9,
  sideShelfZ: [] as number[],
  wallLamp: { y: 2.8, z: -7.6 },
  frame: [0, 3.65, -14.04] as [number, number, number],
  plant: [-6.6, -2.2, -9.7] as [number, number, number],
  plantScale: 1.25,
  trailingPlants: false,
  globe: [1.3, 0.99, -12.6] as [number, number, number],
  window: { z: -9.7, bottom: 0.1, width: 4.6, height: 4.4,
    curtainWidth: 0.88, curtainHeight: 6.9, curtainColor: '#533248', glassColor: '#29394f' },
  door: { z: -9.6, width: 2.8, height: 6.65 },
  sideboard: { x: 0, z: -12.8, width: 4.4, height: 2.65, depth: 1.05 },
  shelf: { rows: 7, pitch: 0.94, firstShelfY: -1.77, bottomY: -2.25 },
};




