import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mapLayerGesture } from '../../interactions/layerGesture';
import type { LayerGestureResult } from '../../interactions/layerGesture';
import { FACE_COLORS } from '../../core/types';
import type {
  Cubie,
  Face,
  Orientation,
  PuzzleDimensions,
  PuzzleMove,
  PuzzleState,
  PuzzleTransition,
  Vector3Int,
} from '../../core/types';
import { createPuzzleLights } from './puzzleLighting';
import { applyUniformVertexColor } from './vertexColors';

export interface RenderMetrics {
  readonly fps: number;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly renderedCubies: number;
  readonly renderer: string;
  readonly stateSynchronized: boolean;
  readonly measuredAt: number;
}

export type RendererStatus = 'initializing' | 'ready' | 'lost' | 'failed';

interface PuzzleViewportProps {
  readonly state: PuzzleState;
  readonly transition?: PuzzleTransition;
  readonly animationDurationMs: number;
  readonly onAnimationStart?: () => void;
  readonly onAnimationComplete?: (synchronized: boolean) => void;
  readonly onMetrics?: (metrics: RenderMetrics) => void;
  readonly onRendererStatusChange?: (
    status: RendererStatus,
    synchronized: boolean,
  ) => void;
  readonly onMoveIntent?: (move: PuzzleMove) => boolean | void;
  readonly interactionEnabled?: boolean;
  readonly className?: string;
}

interface ActiveAnimation {
  readonly pivot: THREE.Group;
  readonly axis: 'x' | 'y' | 'z';
  readonly targetAngle: number;
  readonly startedAt: number;
  readonly durationMs: number;
  readonly after: PuzzleState;
  readonly affectedIds: readonly string[];
}

interface LayerDragGesture {
  readonly pointerId: number;
  readonly cubieId: string;
  readonly faceNormal: Vector3Int;
  readonly plane: THREE.Plane;
  readonly startPoint: THREE.Vector3;
  readonly sticker: THREE.Mesh;
  latestResult: LayerGestureResult;
}

interface InteractionFeedback {
  readonly tone: 'info' | 'success' | 'warning' | 'error';
  readonly message: string;
}

interface SceneRuntime {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly controls: OrbitControls;
  readonly puzzleRoot: THREE.Group;
  readonly cubieGroups: Map<string, THREE.Group>;
  readonly stickerMeshes: THREE.Mesh[];
  readonly raycaster: THREE.Raycaster;
  readonly pointerNdc: THREE.Vector2;
  readonly bodyGeometry: THREE.BoxGeometry;
  readonly stickerGeometry: THREE.PlaneGeometry;
  readonly bodyMaterial: THREE.MeshStandardMaterial;
  readonly stickerHitMaterial: THREE.MeshBasicMaterial;
  readonly cubieGeometries: Map<string, THREE.BufferGeometry>;
  readonly rendererName: string;
  frameRequest: number;
  animation?: ActiveAnimation;
  lastTransitionId?: number;
  frameCount: number;
  frameWindowStartedAt: number;
  latestFps: number;
  currentState: PuzzleState;
  hoveredSticker?: THREE.Mesh;
  gesture?: LayerDragGesture;
  feedbackKey?: string;
  feedbackTimeout?: ReturnType<typeof setTimeout>;
  contextLost: boolean;
}

const CUBIE_SIZE = 0.92;
const STICKER_SIZE = 0.72;
const GRID_SPACING = 1;

function gridPosition(
  cubie: Cubie,
  dimensions: PuzzleDimensions,
): THREE.Vector3 {
  return new THREE.Vector3(
    (cubie.position.x - (dimensions.x - 1) / 2) * GRID_SPACING,
    (cubie.position.y - (dimensions.y - 1) / 2) * GRID_SPACING,
    (cubie.position.z - (dimensions.z - 1) / 2) * GRID_SPACING,
  );
}

function quaternionFromOrientation(orientation: Orientation): THREE.Quaternion {
  const matrix = new THREE.Matrix4().set(
    orientation[0], orientation[1], orientation[2], 0,
    orientation[3], orientation[4], orientation[5], 0,
    orientation[6], orientation[7], orientation[8], 0,
    0, 0, 0, 1,
  );
  return new THREE.Quaternion().setFromRotationMatrix(matrix).normalize();
}

function orientSticker(mesh: THREE.Object3D, face: Face): void {
  const offset = CUBIE_SIZE / 2 + 0.006;
  if (face === 'F') mesh.position.z = offset;
  if (face === 'B') {
    mesh.position.z = -offset;
    mesh.rotation.y = Math.PI;
  }
  if (face === 'R') {
    mesh.position.x = offset;
    mesh.rotation.y = Math.PI / 2;
  }
  if (face === 'L') {
    mesh.position.x = -offset;
    mesh.rotation.y = -Math.PI / 2;
  }
  if (face === 'U') {
    mesh.position.y = offset;
    mesh.rotation.x = -Math.PI / 2;
  }
  if (face === 'D') {
    mesh.position.y = -offset;
    mesh.rotation.x = Math.PI / 2;
  }
}

function cubieGeometryKey(cubie: Cubie): string {
  return cubie.stickers
    .map((sticker) => `${sticker.localFace}:${sticker.color}`)
    .sort()
    .join('|');
}

function getCubieGeometry(runtime: SceneRuntime, cubie: Cubie): THREE.BufferGeometry {
  const key = cubieGeometryKey(cubie);
  const cached = runtime.cubieGeometries.get(key);
  if (cached) return cached;

  const body = runtime.bodyGeometry.clone();
  applyUniformVertexColor(body, '#090d14');
  const geometries: THREE.BufferGeometry[] = [body];
  cubie.stickers.forEach((sticker) => {
    const geometry = runtime.stickerGeometry.clone();
    const transform = new THREE.Object3D();
    orientSticker(transform, sticker.localFace);
    transform.updateMatrix();
    geometry.applyMatrix4(transform.matrix);
    applyUniformVertexColor(geometry, FACE_COLORS[sticker.color]);
    geometries.push(geometry);
  });
  const merged = mergeGeometries(geometries, false);
  geometries.forEach((geometry) => geometry.dispose());
  if (!merged) throw new Error(`Unable to merge geometry for cubie ${cubie.id}.`);
  merged.computeBoundingSphere();
  runtime.cubieGeometries.set(key, merged);
  return merged;
}

function setHoveredSticker(runtime: SceneRuntime, sticker?: THREE.Mesh): void {
  if (runtime.hoveredSticker && runtime.hoveredSticker !== runtime.gesture?.sticker) {
    runtime.hoveredSticker.scale.setScalar(1);
  }
  runtime.hoveredSticker = sticker;
  if (sticker && sticker !== runtime.gesture?.sticker) sticker.scale.setScalar(1.055);
  runtime.renderer.domElement.style.cursor = sticker ? 'grab' : '';
}

function resetRuntimeGesture(runtime: SceneRuntime): void {
  const gesture = runtime.gesture;
  if (!gesture) return;
  gesture.sticker.scale.setScalar(1);
  runtime.gesture = undefined;
  runtime.controls.enabled = true;
  runtime.renderer.domElement.classList.remove('is-layer-dragging');
  runtime.renderer.domElement.style.cursor = '';
  if (runtime.renderer.domElement.hasPointerCapture(gesture.pointerId)) {
    runtime.renderer.domElement.releasePointerCapture(gesture.pointerId);
  }
}

function snapAxisNormal(vector: THREE.Vector3): Vector3Int | undefined {
  const components = [
    { axis: 'x' as const, absolute: Math.abs(vector.x), sign: Math.sign(vector.x) },
    { axis: 'y' as const, absolute: Math.abs(vector.y), sign: Math.sign(vector.y) },
    { axis: 'z' as const, absolute: Math.abs(vector.z), sign: Math.sign(vector.z) },
  ].sort((left, right) => right.absolute - left.absolute);
  if (components[0].absolute < 0.9 || components[0].sign === 0) return undefined;
  return {
    x: components[0].axis === 'x' ? components[0].sign : 0,
    y: components[0].axis === 'y' ? components[0].sign : 0,
    z: components[0].axis === 'z' ? components[0].sign : 0,
  };
}

function updatePointerNdc(
  pointer: THREE.Vector2,
  event: PointerEvent,
  element: HTMLElement,
): void {
  const bounds = element.getBoundingClientRect();
  pointer.set(
    ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
    -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
  );
}

function raycastSticker(
  runtime: SceneRuntime,
  event: PointerEvent,
): THREE.Intersection<THREE.Mesh> | undefined {
  updatePointerNdc(runtime.pointerNdc, event, runtime.renderer.domElement);
  runtime.raycaster.setFromCamera(runtime.pointerNdc, runtime.camera);
  runtime.puzzleRoot.updateMatrixWorld(true);
  return runtime.raycaster.intersectObjects(runtime.stickerMeshes, false)[0] as
    | THREE.Intersection<THREE.Mesh>
    | undefined;
}

function createCubieGroup(runtime: SceneRuntime, cubie: Cubie): THREE.Group {
  const group = new THREE.Group();
  group.name = cubie.id;
  group.userData.cubieId = cubie.id;

  const visual = new THREE.Mesh(getCubieGeometry(runtime, cubie), runtime.bodyMaterial);
  visual.castShadow = true;
  visual.receiveShadow = true;
  group.add(visual);

  cubie.stickers.forEach((sticker) => {
    const stickerMesh = new THREE.Mesh(
      runtime.stickerGeometry,
      runtime.stickerHitMaterial,
    );
    stickerMesh.name = `${cubie.id}:${sticker.localFace}`;
    stickerMesh.userData.isPuzzleSticker = true;
    stickerMesh.userData.cubieId = cubie.id;
    stickerMesh.userData.localFace = sticker.localFace;
    stickerMesh.layers.set(1);
    orientSticker(stickerMesh, sticker.localFace);
    runtime.stickerMeshes.push(stickerMesh);
    group.add(stickerMesh);
  });
  return group;
}

function snapGroup(
  group: THREE.Group,
  cubie: Cubie,
  dimensions: PuzzleDimensions,
): void {
  group.position.copy(gridPosition(cubie, dimensions));
  group.quaternion.copy(quaternionFromOrientation(cubie.orientation));
  group.scale.setScalar(1);
  group.updateMatrixWorld(true);
}

function sameDimensions(left: PuzzleDimensions, right: PuzzleDimensions): boolean {
  return left.x === right.x && left.y === right.y && left.z === right.z;
}

function fitCamera(runtime: SceneRuntime, dimensions: PuzzleDimensions): void {
  const extent = Math.max(dimensions.x, dimensions.y, dimensions.z);
  const distance = Math.max(6, extent * 2.3);
  runtime.camera.position.set(distance * 0.72, distance * 0.58, distance * 0.82);
  runtime.camera.near = Math.max(0.05, distance / 100);
  runtime.camera.far = distance * 12;
  runtime.camera.updateProjectionMatrix();
  runtime.controls.target.set(0, 0, 0);
  runtime.controls.minDistance = Math.max(2, extent * 0.75);
  runtime.controls.maxDistance = Math.max(20, extent * 8);
  runtime.controls.update();
}

function rebuildPuzzle(runtime: SceneRuntime, state: PuzzleState): void {
  runtime.animation = undefined;
  resetRuntimeGesture(runtime);
  setHoveredSticker(runtime, undefined);
  for (const group of runtime.cubieGroups.values()) runtime.puzzleRoot.remove(group);
  runtime.cubieGroups.clear();
  runtime.stickerMeshes.length = 0;
  state.cubies.forEach((cubie) => {
    const group = createCubieGroup(runtime, cubie);
    snapGroup(group, cubie, state.dimensions);
    runtime.cubieGroups.set(cubie.id, group);
    runtime.puzzleRoot.add(group);
  });
  fitCamera(runtime, state.dimensions);
  runtime.currentState = state;
}

function synchronizePuzzle(runtime: SceneRuntime, state: PuzzleState): void {
  const idsMatch = state.cubies.length === runtime.cubieGroups.size
    && state.cubies.every((cubie) => runtime.cubieGroups.has(cubie.id));
  if (!idsMatch || !sameDimensions(runtime.currentState.dimensions, state.dimensions)) {
    rebuildPuzzle(runtime, state);
    return;
  }
  state.cubies.forEach((cubie) => {
    const group = runtime.cubieGroups.get(cubie.id);
    if (group) snapGroup(group, cubie, state.dimensions);
  });
  runtime.currentState = state;
}

function validateRenderSynchronization(runtime: SceneRuntime, state: PuzzleState): boolean {
  return state.cubies.every((cubie) => {
    const group = runtime.cubieGroups.get(cubie.id);
    if (!group) return false;
    const expectedPosition = gridPosition(cubie, state.dimensions);
    const expectedQuaternion = quaternionFromOrientation(cubie.orientation);
    return group.position.distanceToSquared(expectedPosition) < 1e-10
      && 1 - Math.abs(group.quaternion.dot(expectedQuaternion)) < 1e-8;
  });
}

function easeInOutCubic(progress: number): number {
  return progress < 0.5
    ? 4 * progress * progress * progress
    : 1 - ((-2 * progress + 2) ** 3) / 2;
}

function detectRenderer(renderer: THREE.WebGLRenderer): string {
  const context = renderer.getContext();
  const extension = context.getExtension('WEBGL_debug_renderer_info');
  if (!extension) return 'WebGL renderer (details unavailable)';
  const value = context.getParameter(extension.UNMASKED_RENDERER_WEBGL);
  return typeof value === 'string' ? value : 'WebGL renderer (details unavailable)';
}

function completeAnimation(runtime: SceneRuntime): boolean {
  const animation = runtime.animation;
  if (!animation) return true;
  const afterById = new Map(animation.after.cubies.map((cubie) => [cubie.id, cubie]));
  animation.affectedIds.forEach((id) => {
    const group = runtime.cubieGroups.get(id);
    const cubie = afterById.get(id);
    if (!group || !cubie) return;
    runtime.puzzleRoot.attach(group);
    snapGroup(group, cubie, animation.after.dimensions);
  });
  runtime.puzzleRoot.remove(animation.pivot);
  runtime.animation = undefined;
  runtime.currentState = animation.after;
  return validateRenderSynchronization(runtime, animation.after);
}

function beginTransition(
  runtime: SceneRuntime,
  transition: PuzzleTransition,
  durationMs: number,
): boolean {
  if (!sameDimensions(transition.before.dimensions, transition.after.dimensions)) return false;
  resetRuntimeGesture(runtime);
  setHoveredSticker(runtime, undefined);
  synchronizePuzzle(runtime, transition.before);
  const selectedLayers = new Set(transition.move.layers);
  const affectedIds = transition.before.cubies
    .filter((cubie) => selectedLayers.has(cubie.position[transition.move.axis]))
    .map((cubie) => cubie.id);

  const pivot = new THREE.Group();
  pivot.name = `rotation-pivot-${transition.id}`;
  runtime.puzzleRoot.add(pivot);
  affectedIds.forEach((id) => {
    const group = runtime.cubieGroups.get(id);
    if (group) pivot.attach(group);
  });

  runtime.animation = {
    pivot,
    axis: transition.move.axis,
    targetAngle: transition.move.quarterTurns * Math.PI / 2,
    startedAt: performance.now(),
    durationMs: Math.max(0, durationMs),
    after: transition.after,
    affectedIds,
  };
  runtime.lastTransitionId = transition.id;
  return true;
}

export function PuzzleViewport({
  state,
  transition,
  animationDurationMs,
  onAnimationStart,
  onAnimationComplete,
  onMetrics,
  onRendererStatusChange,
  onMoveIntent,
  interactionEnabled = true,
  className,
}: PuzzleViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<SceneRuntime | undefined>(undefined);
  const [interactionFeedback, setInteractionFeedback] = useState<InteractionFeedback>();
  const [rendererStatus, setRendererStatus] = useState<RendererStatus>('initializing');
  const [rendererError, setRendererError] = useState<string>();
  const [runtimeGeneration, setRuntimeGeneration] = useState(0);
  const callbacksRef = useRef({
    onAnimationComplete,
    onMetrics,
    onRendererStatusChange,
    onMoveIntent,
    interactionEnabled,
  });
  callbacksRef.current = {
    onAnimationComplete,
    onMetrics,
    onRendererStatusChange,
    onMoveIntent,
    interactionEnabled,
  };

  const reportRendererStatus = (
    status: RendererStatus,
    synchronized: boolean,
    error?: string,
  ) => {
    setRendererStatus(status);
    setRendererError(error);
    callbacksRef.current.onRendererStatusChange?.(status, synchronized);
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#080b12');
    scene.fog = new THREE.FogExp2('#080b12', 0.018);

    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
    reportRendererStatus('initializing', false);
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch (error) {
      reportRendererStatus(
        'failed',
        false,
        error instanceof Error ? error.message : String(error),
      );
      return undefined;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.enablePan = true;
    controls.zoomToCursor = true;

    const lights = createPuzzleLights();
    scene.add(lights.hemisphere, lights.key, lights.rim);

    const grid = new THREE.GridHelper(80, 80, '#20324e', '#111827');
    grid.position.y = -Math.max(2.2, state.dimensions.y / 2 + 1.3);
    const gridMaterials = Array.isArray(grid.material) ? grid.material : [grid.material];
    gridMaterials.forEach((material) => {
      material.transparent = true;
      material.opacity = 0.28;
    });
    scene.add(grid);

    const puzzleRoot = new THREE.Group();
    scene.add(puzzleRoot);
    const bodyGeometry = new THREE.BoxGeometry(CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE);
    const stickerGeometry = new THREE.PlaneGeometry(STICKER_SIZE, STICKER_SIZE);
    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.36,
      metalness: 0.1,
      vertexColors: true,
    });
    const stickerHitMaterial = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      transparent: true,
      opacity: 0,
    });
    const cubieGeometries = new Map<string, THREE.BufferGeometry>();

    const runtime: SceneRuntime = {
      scene,
      camera,
      renderer,
      controls,
      puzzleRoot,
      cubieGroups: new Map(),
      stickerMeshes: [],
      raycaster: new THREE.Raycaster(),
      pointerNdc: new THREE.Vector2(),
      bodyGeometry,
      stickerGeometry,
      bodyMaterial,
      stickerHitMaterial,
      cubieGeometries,
      rendererName: detectRenderer(renderer),
      frameRequest: 0,
      // A newly mounted viewport is built from the current state, so an existing
      // transition has already been consumed and must not replay from its before-state.
      lastTransitionId: transition?.id,
      frameCount: 0,
      frameWindowStartedAt: performance.now(),
      latestFps: 0,
      currentState: state,
      contextLost: false,
    };
    runtime.raycaster.layers.set(1);
    runtimeRef.current = runtime;
    rebuildPuzzle(runtime, state);

    const resize = () => {
      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    resize();

    const onContextLost = (event: Event) => {
      event.preventDefault();
      if (runtime.contextLost) return;
      runtime.contextLost = true;
      cancelAnimationFrame(runtime.frameRequest);
      resetRuntimeGesture(runtime);
      setHoveredSticker(runtime, undefined);
      controls.enabled = false;
      if (runtime.animation) {
        completeAnimation(runtime);
        callbacksRef.current.onAnimationComplete?.(false);
      }
      reportRendererStatus('lost', false);
    };

    const onContextRestored = () => {
      if (!runtime.contextLost) return;
      try {
        runtime.contextLost = false;
        rebuildPuzzle(runtime, runtime.currentState);
        resize();
        renderer.render(scene, camera);
        const synchronized = validateRenderSynchronization(runtime, runtime.currentState);
        controls.enabled = callbacksRef.current.interactionEnabled;
        runtime.frameCount = 0;
        runtime.frameWindowStartedAt = performance.now();
        reportRendererStatus('ready', synchronized);
        runtime.frameRequest = requestAnimationFrame(renderFrame);
      } catch (error) {
        runtime.contextLost = true;
        reportRendererStatus(
          'failed',
          false,
          error instanceof Error ? error.message : String(error),
        );
      }
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const publishFeedback = (
      key: string,
      feedback: InteractionFeedback | undefined,
      clearAfterMs?: number,
    ) => {
      if (runtime.feedbackKey === key) return;
      runtime.feedbackKey = key;
      if (runtime.feedbackTimeout) clearTimeout(runtime.feedbackTimeout);
      runtime.feedbackTimeout = undefined;
      setInteractionFeedback(feedback);
      if (clearAfterMs !== undefined) {
        runtime.feedbackTimeout = setTimeout(() => {
          runtime.feedbackKey = undefined;
          runtime.feedbackTimeout = undefined;
          setInteractionFeedback(undefined);
        }, clearAfterMs);
      }
    };

    const updateActiveGesture = (event: PointerEvent): LayerGestureResult | undefined => {
      const gesture = runtime.gesture;
      if (!gesture || gesture.pointerId !== event.pointerId) return undefined;
      updatePointerNdc(runtime.pointerNdc, event, renderer.domElement);
      runtime.raycaster.setFromCamera(runtime.pointerNdc, camera);
      const point = runtime.raycaster.ray.intersectPlane(gesture.plane, new THREE.Vector3());
      if (!point) return gesture.latestResult;
      const cubie = runtime.currentState.cubies.find((candidate) => candidate.id === gesture.cubieId);
      if (!cubie) return gesture.latestResult;
      const drag = point.sub(gesture.startPoint);
      const result = mapLayerGesture({
        cubiePosition: cubie.position,
        faceNormal: gesture.faceNormal,
        worldDrag: drag,
        dimensions: runtime.currentState.dimensions,
      });
      gesture.latestResult = result;
      if (result.kind === 'move') {
        gesture.sticker.scale.setScalar(1.12);
        const direction = result.move.quarterTurns > 0 ? '+90°' : '−90°';
        publishFeedback(
          `move:${result.move.axis}:${result.move.layers[0]}:${result.move.quarterTurns}`,
          {
            tone: 'success',
            message: `${result.move.axis.toUpperCase()} layer ${result.move.layers[0]} · ${direction} · release to turn`,
          },
        );
      } else if (result.kind === 'blocked') {
        gesture.sticker.scale.setScalar(1.08);
        publishFeedback(`blocked:${result.axis}`, { tone: 'error', message: result.reason });
      } else if (result.reason === 'ambiguous') {
        gesture.sticker.scale.setScalar(1.08);
        publishFeedback('ambiguous', {
          tone: 'warning',
          message: 'Choose a clearer horizontal or vertical drag direction.',
        });
      } else {
        gesture.sticker.scale.setScalar(1.08);
        publishFeedback('dragging', {
          tone: 'info',
          message: 'Continue dragging across the selected sticker.',
        });
      }
      return result;
    };

    const finishGesture = (pointerId: number) => {
      const gesture = runtime.gesture;
      if (!gesture || gesture.pointerId !== pointerId) return;
      gesture.sticker.scale.setScalar(1);
      runtime.gesture = undefined;
      runtime.hoveredSticker = undefined;
      controls.enabled = true;
      renderer.domElement.classList.remove('is-layer-dragging');
      renderer.domElement.style.cursor = '';
      if (renderer.domElement.hasPointerCapture(pointerId)) {
        renderer.domElement.releasePointerCapture(pointerId);
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0
        || runtime.animation
        || !callbacksRef.current.interactionEnabled) return;
      const hit = raycastSticker(runtime, event);
      if (!hit) return;
      const cubieId = hit.object.userData.cubieId as string | undefined;
      const cubie = runtime.currentState.cubies.find((candidate) => candidate.id === cubieId);
      if (!cubie) return;

      const worldNormal = new THREE.Vector3(0, 0, 1).transformDirection(hit.object.matrixWorld);
      const faceNormal = snapAxisNormal(worldNormal);
      if (!faceNormal) return;

      event.preventDefault();
      event.stopImmediatePropagation();
      setHoveredSticker(runtime, hit.object);
      hit.object.scale.setScalar(1.08);
      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(worldNormal.normalize(), hit.point);
      runtime.gesture = {
        pointerId: event.pointerId,
        cubieId: cubie.id,
        faceNormal,
        plane,
        startPoint: hit.point.clone(),
        sticker: hit.object,
        latestResult: { kind: 'cancel', reason: 'below-threshold' },
      };
      controls.enabled = false;
      renderer.domElement.setPointerCapture(event.pointerId);
      renderer.domElement.classList.add('is-layer-dragging');
      renderer.domElement.style.cursor = 'grabbing';
      publishFeedback('selected', {
        tone: 'info',
        message: 'Sticker selected · drag horizontally or vertically to turn its layer.',
      });
    };

    const onPointerMove = (event: PointerEvent) => {
      if (runtime.gesture) {
        if (runtime.gesture.pointerId !== event.pointerId) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        updateActiveGesture(event);
        return;
      }
      if (runtime.animation || !callbacksRef.current.interactionEnabled) {
        setHoveredSticker(runtime, undefined);
        return;
      }
      setHoveredSticker(runtime, raycastSticker(runtime, event)?.object);
    };

    const onPointerUp = (event: PointerEvent) => {
      const gesture = runtime.gesture;
      if (!gesture || gesture.pointerId !== event.pointerId) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const result = updateActiveGesture(event) ?? gesture.latestResult;
      finishGesture(event.pointerId);

      if (result.kind === 'move') {
        try {
          const accepted = callbacksRef.current.onMoveIntent?.(result.move);
          if (accepted === false || !callbacksRef.current.onMoveIntent) {
            publishFeedback('not-accepted', {
              tone: 'warning',
              message: 'The layer turn was not accepted because the puzzle is busy.',
            }, 1800);
          } else {
            publishFeedback('committed', {
              tone: 'success',
              message: 'Layer turn committed to the logical move engine.',
            }, 1200);
          }
        } catch (error) {
          publishFeedback('move-error', {
            tone: 'error',
            message: error instanceof Error ? error.message : String(error),
          }, 2600);
        }
      } else if (result.kind === 'blocked') {
        publishFeedback(`blocked-final:${result.axis}`, {
          tone: 'error',
          message: result.reason,
        }, 2600);
      } else {
        publishFeedback('cancelled', {
          tone: 'info',
          message: 'Layer gesture cancelled; puzzle state was not changed.',
        }, 1000);
      }
    };

    const cancelGesture = (event: PointerEvent) => {
      if (!runtime.gesture || runtime.gesture.pointerId !== event.pointerId) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      finishGesture(event.pointerId);
      publishFeedback('cancelled', {
        tone: 'info',
        message: 'Layer gesture cancelled; puzzle state was not changed.',
      }, 1000);
    };

    const clearHover = () => {
      if (!runtime.gesture) setHoveredSticker(runtime, undefined);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown, true);
    renderer.domElement.addEventListener('pointermove', onPointerMove, true);
    renderer.domElement.addEventListener('pointerup', onPointerUp, true);
    renderer.domElement.addEventListener('pointercancel', cancelGesture, true);
    renderer.domElement.addEventListener('lostpointercapture', cancelGesture, true);
    renderer.domElement.addEventListener('pointerleave', clearHover);

    const renderFrame = (now: number) => {
      if (runtime.contextLost) return;
      const animation = runtime.animation;
      if (animation) {
        const elapsed = now - animation.startedAt;
        const progress = animation.durationMs === 0
          ? 1
          : Math.min(1, elapsed / animation.durationMs);
        animation.pivot.rotation[animation.axis] = animation.targetAngle * easeInOutCubic(progress);
        if (progress >= 1) {
          const synchronized = completeAnimation(runtime);
          callbacksRef.current.onAnimationComplete?.(synchronized);
        }
      }

      try {
        controls.update();
        renderer.render(scene, camera);
      } catch (error) {
        runtime.contextLost = true;
        controls.enabled = false;
        reportRendererStatus(
          'failed',
          false,
          error instanceof Error ? error.message : String(error),
        );
        return;
      }
      runtime.frameCount += 1;
      const windowDuration = now - runtime.frameWindowStartedAt;
      if (windowDuration >= 1000) {
        runtime.latestFps = runtime.frameCount * 1000 / windowDuration;
        runtime.frameCount = 0;
        runtime.frameWindowStartedAt = now;
        callbacksRef.current.onMetrics?.({
          fps: runtime.latestFps,
          drawCalls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          renderedCubies: runtime.cubieGroups.size,
          renderer: runtime.rendererName,
          stateSynchronized: !runtime.animation
            && validateRenderSynchronization(runtime, runtime.currentState),
          measuredAt: Date.now(),
        });
      }
      if (!runtime.contextLost) runtime.frameRequest = requestAnimationFrame(renderFrame);
    };
    runtime.frameRequest = requestAnimationFrame(renderFrame);
    reportRendererStatus('ready', validateRenderSynchronization(runtime, state));

    const preventContextMenu = (event: MouseEvent) => event.preventDefault();
    renderer.domElement.addEventListener('contextmenu', preventContextMenu);

    return () => {
      cancelAnimationFrame(runtime.frameRequest);
      resizeObserver.disconnect();
      if (runtime.feedbackTimeout) clearTimeout(runtime.feedbackTimeout);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown, true);
      renderer.domElement.removeEventListener('pointermove', onPointerMove, true);
      renderer.domElement.removeEventListener('pointerup', onPointerUp, true);
      renderer.domElement.removeEventListener('pointercancel', cancelGesture, true);
      renderer.domElement.removeEventListener('lostpointercapture', cancelGesture, true);
      renderer.domElement.removeEventListener('pointerleave', clearHover);
      renderer.domElement.removeEventListener('contextmenu', preventContextMenu);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      bodyGeometry.dispose();
      stickerGeometry.dispose();
      bodyMaterial.dispose();
      stickerHitMaterial.dispose();
      cubieGeometries.forEach((geometry) => geometry.dispose());
      grid.geometry.dispose();
      gridMaterials.forEach((material) => material.dispose());
      renderer.dispose();
      renderer.domElement.remove();
      runtimeRef.current = undefined;
    };
    // The scene is intentionally constructed once; state updates use the synchronization effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runtimeGeneration]);

  useEffect(() => {
    const runtime = runtimeRef.current;
    if (!runtime) return;
    if (runtime.contextLost) {
      runtime.currentState = state;
      if (transition) runtime.lastTransitionId = transition.id;
      return;
    }
    if (!interactionEnabled) {
      resetRuntimeGesture(runtime);
      setHoveredSticker(runtime, undefined);
    }
    if (transition && transition.id !== runtime.lastTransitionId) {
      if (beginTransition(runtime, transition, animationDurationMs)) {
        onAnimationStart?.();
        return;
      }
    }
    if (!runtime.animation) synchronizePuzzle(runtime, state);
  }, [animationDurationMs, interactionEnabled, onAnimationStart, state, transition]);

  return (
    <div
      ref={containerRef}
      className={className ? `puzzle-viewport ${className}` : 'puzzle-viewport'}
      aria-label="Interactive 3D puzzle viewport. Drag a sticker to turn its layer, drag empty space to orbit, scroll to zoom, and right-drag to pan."
    >
      {interactionFeedback && (
        <div
          className={`viewport-interaction viewport-interaction--${interactionFeedback.tone}`}
          data-testid="layer-interaction-feedback"
          role="status"
        >
          <span />
          {interactionFeedback.message}
        </div>
      )}
      {rendererStatus !== 'ready' && (
        <div className="viewport-renderer-fallback" role="alert" aria-live="assertive">
          <strong>
            {rendererStatus === 'lost'
              ? '3D graphics context lost'
              : rendererStatus === 'failed'
                ? '3D renderer unavailable'
                : 'Initializing 3D renderer'}
          </strong>
          <p>
            {rendererStatus === 'lost'
              ? 'The logical puzzle state is safe. Waiting for the browser to restore WebGL.'
              : rendererStatus === 'failed'
                ? `The logical puzzle remains available without the 3D view.${rendererError ? ` ${rendererError}` : ''}`
                : 'Preparing the WebGL scene from the current logical puzzle state.'}
          </p>
          {rendererStatus === 'failed' && (
            <button
              type="button"
              onClick={() => {
                setRendererStatus('initializing');
                setRendererError(undefined);
                setRuntimeGeneration((generation) => generation + 1);
              }}
            >
              Retry 3D renderer
            </button>
          )}
        </div>
      )}
      <div className="viewport-help" aria-hidden="true">
        <span>STICKER DRAG · TURN</span>
        <span>EMPTY DRAG · ORBIT</span>
        <span>SCROLL · ZOOM</span>
        <span>RIGHT DRAG · PAN</span>
      </div>
    </div>
  );
}
