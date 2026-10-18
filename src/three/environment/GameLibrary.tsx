


import { Bookshelf } from "./Bookshelf";

import { LibraryFloor } from "./LibraryFloor";
import { LibraryWalls } from "./LibraryWalls";
import { useRenderLifecycle } from '../renderDiagnostics';
import { EnvironmentBackdrop } from './EnvironmentBackdrop';
import { libraryComposition as layout } from './libraryComposition';
import { LibraryArchitecture } from './LibraryArchitecture';
import { LibraryArtwork } from './LibraryArtwork';
import { useLibraryWood } from './libraryWood';
import { LibraryPlants } from './LibraryPlants';

export function GameLibrary({ lowQuality = false }: { lowQuality?: boolean }) {
  useRenderLifecycle('Environment');
  const wood = useLibraryWood();
  return <group name="game-library">
    <EnvironmentBackdrop />
    <LibraryFloor lowQuality={lowQuality} />
    <LibraryWalls lowQuality={lowQuality} />
    <LibraryArchitecture wood={wood} />
    {layout.backShelfX.map((x, index) => <Bookshelf wood={wood} key={x} position={[x, 0, layout.backShelfZ]} sparse={lowQuality} seed={index * 19 + 3} />)}
    {[-1, 1].flatMap(side => layout.sideShelfZ
      .filter((_, index) => !lowQuality || index !== 1)
      .map((z, index) => <Bookshelf wood={wood} key={`${side}:${z}`} position={[side * layout.sideShelfX, 0, z]}
        rotation={-side * Math.PI / 2} sparse={lowQuality} seed={104 + side * 28 + index * 19} />))}
    <LibraryArtwork wood={wood} />
    <group position={layout.globe} scale={0.62} name="library-globe">
      <mesh position={[0, -0.15, 0]}><cylinderGeometry args={[0.48, 0.5, 1.4, 16]} /><meshStandardMaterial color="#38271e" roughness={0.8} /></mesh>
      <mesh position={[0, 0.82, 0]}><sphereGeometry args={[0.4, 18, 14]} /><meshStandardMaterial color="#597373" roughness={0.85} /></mesh>
      <mesh position={[0, 0.82, 0]} rotation={[0.15, 0, -0.3]}><torusGeometry args={[0.45, 0.02, 6, 32]} /><meshStandardMaterial color="#b19159" metalness={0.5} roughness={0.48} /></mesh>
    </group>
    <LibraryPlants lowQuality={lowQuality} />
  </group>;
}





