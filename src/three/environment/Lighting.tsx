/** Static lighting: one shadow source and the existing two unshadowed accents. */
const libraryLighting = {
  ambient: 0.34,
  hemisphere: 0.78,
  key: { position: [-3, 6, 5] as [number, number, number], intensity: 2.15, color: '#ffe6cd' },
  room: { position: [-1.65, 2.7, -11.8] as [number, number, number], intensity: 30, color: '#ffd09a' },
  wall: { position: [8.2, 3.0, -7.6] as [number, number, number], intensity: 18, color: '#ffd09a' },
};

export function Lighting() {
  return (
    <>
      <ambientLight intensity={libraryLighting.ambient} color="#f0d1ad" />
      <hemisphereLight args={["#f0ddca", "#30211b", libraryLighting.hemisphere]} />
      <directionalLight position={libraryLighting.key.position} intensity={libraryLighting.key.intensity} color={libraryLighting.key.color} castShadow
        shadow-mapSize={[1024, 1024]} shadow-bias={-0.0002} shadow-normalBias={0.02}
        shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={7}
        shadow-camera-bottom={-6} shadow-camera-near={0.5} shadow-camera-far={25} />
      <pointLight position={libraryLighting.room.position} intensity={libraryLighting.room.intensity} color={libraryLighting.room.color} distance={16} decay={2} />
      <pointLight position={libraryLighting.wall.position} intensity={libraryLighting.wall.intensity} color={libraryLighting.wall.color} distance={8} decay={2} />
    </>
  );
}


