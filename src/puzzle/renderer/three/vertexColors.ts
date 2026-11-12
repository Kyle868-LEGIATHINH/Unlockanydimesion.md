import * as THREE from 'three';

export function applyUniformVertexColor(
  geometry: THREE.BufferGeometry,
  color: THREE.ColorRepresentation,
): void {
  const vertexCount = geometry.getAttribute('position').count;
  const value = new THREE.Color(color);
  const colors = new Float32Array(vertexCount * 3);
  for (let index = 0; index < vertexCount; index += 1) {
    colors[index * 3] = value.r;
    colors[index * 3 + 1] = value.g;
    colors[index * 3 + 2] = value.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}
