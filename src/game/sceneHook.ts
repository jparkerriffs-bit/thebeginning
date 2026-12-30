import type * as THREE from 'three';
import type { TerrainSystem } from './terrain';
import type { RtsCameraController } from './cameraController';

/**
 * Bridge hooks that let an external renderer (the spherical planet bridge)
 * observe the flat RTS scene without the engine knowing about it.
 * Everything stays in flat world coordinates; the bridge only warps visuals.
 */
export interface FlatSceneContext {
  scene: THREE.Scene;
  terrain: TerrainSystem;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  canvas: HTMLCanvasElement;
  camController: RtsCameraController;
  /** Objects that must remain in the flat scene (lights, sky, flat terrain). */
  exclude: THREE.Object3D[];
}

export type FlatSceneListener = (ctx: FlatSceneContext) => void;
export type FlatFrameListener = () => void;
export type FlatPreFrameListener = () => void;
export type FlatRayListener = (ray: THREE.Ray) => void;

let sceneListener: FlatSceneListener | null = null;
const frameListeners = new Set<FlatFrameListener>();
const preFrameListeners = new Set<FlatPreFrameListener>();
let rayListener: FlatRayListener | null = null;

export function setFlatSceneListener(fn: FlatSceneListener | null): void {
  sceneListener = fn;
}

export function addFlatFrameListener(fn: FlatFrameListener): () => void {
  frameListeners.add(fn);
  return () => {
    frameListeners.delete(fn);
  };
}

/** Listeners that run at the very start of a flat tick, before the sim reads
 * entity transforms. The sphere bridge uses this to restore flat transforms
 * that its end-of-frame warp overwrote. */
export function addFlatPreFrameListener(fn: FlatPreFrameListener): () => void {
  preFrameListeners.add(fn);
  return () => {
    preFrameListeners.delete(fn);
  };
}

export function setFlatRayListener(fn: FlatRayListener | null): void {
  rayListener = fn;
}

export function emitFlatSceneReady(ctx: FlatSceneContext): void {
  sceneListener?.(ctx);
}

export function runFlatFrameHooks(): void {
  frameListeners.forEach((fn) => fn());
}

export function runFlatPreFrameHooks(): void {
  preFrameListeners.forEach((fn) => fn());
}

/** Convert a flat-world pick ray into sphere world space when a bridge is active. */
export function warpRayToSphere(ray: THREE.Ray): void {
  rayListener?.(ray);
}
