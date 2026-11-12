import * as THREE from 'three';

export const PUZZLE_LIGHTING = {
  hemisphereSky: '#b9d6ff',
  // A neutral ground bounce keeps the downward D face color-visible from below.
  hemisphereGround: '#c5cbd4',
  hemisphereIntensity: 1.7,
  keyColor: '#ffffff',
  keyIntensity: 3.2,
  rimColor: '#4f8cff',
  rimIntensity: 2.4,
} as const;

export interface PuzzleLights {
  readonly hemisphere: THREE.HemisphereLight;
  readonly key: THREE.DirectionalLight;
  readonly rim: THREE.DirectionalLight;
}

export function createPuzzleLights(): PuzzleLights {
  const hemisphere = new THREE.HemisphereLight(
    PUZZLE_LIGHTING.hemisphereSky,
    PUZZLE_LIGHTING.hemisphereGround,
    PUZZLE_LIGHTING.hemisphereIntensity,
  );
  const key = new THREE.DirectionalLight(
    PUZZLE_LIGHTING.keyColor,
    PUZZLE_LIGHTING.keyIntensity,
  );
  key.position.set(8, 12, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);

  const rim = new THREE.DirectionalLight(
    PUZZLE_LIGHTING.rimColor,
    PUZZLE_LIGHTING.rimIntensity,
  );
  rim.position.set(-10, 3, -8);
  return { hemisphere, key, rim };
}
