import * as THREE from 'three';
import {
  LEVEL1_TEAM_SPAWNS,
  WORLD_HALF,
  WORLD_MAX_Z,
  WORLD_MIN_Z,
} from './levelData';

export interface EdgeScrollState {
  left: boolean;
  right: boolean;
  top: boolean;
  bottom: boolean;
}

export interface CameraControllerOptions {
  camera: THREE.PerspectiveCamera;
  domElement: HTMLElement;
  initialX?: number;
  initialZ?: number;
  sampleGroundY?: (x: number, z: number) => number;
  onEdgeScrollChange?: (state: EdgeScrollState) => void;
}

export interface RtsCameraController {
  setEdgeScrollEnabled: (enabled: boolean) => void;
  focusOn: (x: number, z: number) => void;
  zoomTo: (x: number, z: number, zoom?: number) => void;
  triggerShake: (worldX: number, worldZ: number, intensity?: number, duration?: number) => void;
  getZoom: () => number;
  getVerticalOffset: () => number;
  getYaw: () => number;
  getFocusPosition: () => { x: number; z: number };
  update: (delta: number) => void;
  dispose: () => void;
}

// Populous-style edge scroll: tight intentional viewport rim, HUD-safe, smooth inertial glide
const EDGE_MARGIN_PX = 26;
const PAN_SPEED_KEYS = 34.0;
const PAN_SPEED_EDGE = 29.0;
const BOUNDS = {
  minX: -(WORLD_HALF - 4.0),
  maxX: WORLD_HALF - 4.0,
  minZ: WORLD_MIN_Z + 3.0,
  maxZ: WORLD_MAX_Z - 4.0,
};
const MIN_ZOOM = 14.5;
const MAX_ZOOM = 240.0;
const DEFAULT_ZOOM = 44.0;

// Classic Populous: The Beginning framing: a wide 45° view centered on the starting tribe.
const DEFAULT_PITCH = Math.PI / 4;
const MIN_PITCH = 0.28;
const MAX_PITCH = 1.24;
const YAW_ROTATE_SPEED = 1.55;

/**
 * Zooming in lowers the view toward the horizon; zooming out raises it for a wider tactical view.
 */
function computeZoomBasePitch(zoom: number): number {
  const t = THREE.MathUtils.clamp((zoom - MIN_ZOOM) / (115 - MIN_ZOOM), 0, 1);
  const smooth = t * t * (3 - 2 * t);
  return THREE.MathUtils.lerp(0.66, 1.02, smooth);
}

export function createRtsCameraController({
  camera,
  domElement,
  initialX = LEVEL1_TEAM_SPAWNS.team1.x,
  initialZ = LEVEL1_TEAM_SPAWNS.team1.z + 1.5,
  sampleGroundY,
  onEdgeScrollChange,
}: CameraControllerOptions): RtsCameraController {
  const initialY = sampleGroundY ? sampleGroundY(initialX, initialZ) : 2.4;
  const currentTarget = new THREE.Vector3(initialX, initialY, initialZ);
  const desiredTarget = currentTarget.clone();
  let currentZoom = DEFAULT_ZOOM;
  let desiredZoom = DEFAULT_ZOOM;
  let currentYaw = 0;
  let desiredYaw = 0;
  let pitchOffset = DEFAULT_PITCH - computeZoomBasePitch(DEFAULT_ZOOM);
  let currentPitch = DEFAULT_PITCH;
  let edgeScrollEnabled = true;
  let shakeTimer = 0;
  let shakeDuration = 0.001;
  let shakeIntensity = 0;
  let shakePhase = 0;

  // Middle-mouse drag smooth orbit state
  let orbitDragging = false;
  let orbitLastX = 0;
  let orbitLastY = 0;

  // Smooth inertial edge-scroll velocity so camera glides like Populous without snapping
  let edgeVelRight = 0;
  let edgeVelFwd = 0;

  const keys = new Set<string>();
  const pointer = {
    x: 0,
    y: 0,
    inside: false,
    overCanvas: false,
  };

  let lastEdgeState: EdgeScrollState = {
    left: false,
    right: false,
    top: false,
    bottom: false,
  };

  const emitEdgeStateIfChanged = (next: EdgeScrollState) => {
    if (
      next.left !== lastEdgeState.left ||
      next.right !== lastEdgeState.right ||
      next.top !== lastEdgeState.top ||
      next.bottom !== lastEdgeState.bottom
    ) {
      lastEdgeState = next;
      onEdgeScrollChange?.(next);
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      keys.clear();
      return;
    }
    if (e.ctrlKey || e.altKey || e.metaKey) {
      return;
    }
    if (
      e.key === 'ArrowUp' ||
      e.key === 'ArrowDown' ||
      e.key === 'ArrowLeft' ||
      e.key === 'ArrowRight'
    ) {
      e.preventDefault();
    }
    keys.add(e.code);
  };

  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
  };

  const onPointerMove = (e: PointerEvent) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.inside = true;
    // Only allow edge scrolling when pointer is over the playable 3D canvas (never while clicking HUD panels)
    pointer.overCanvas = e.target === domElement;

    if (orbitDragging) {
      const dx = e.clientX - orbitLastX;
      const dy = e.clientY - orbitLastY;
      orbitLastX = e.clientX;
      orbitLastY = e.clientY;
      desiredYaw -= dx * 0.0062;
      // Keep the orbit distance fixed and use a gentle vertical drag for
      // looking up/down without the abrupt swing of the old sensitivity.
      const basePitch = computeZoomBasePitch(desiredZoom);
      const nextPitch = THREE.MathUtils.clamp(
        basePitch + pitchOffset + dy * 0.0016,
        MIN_PITCH,
        MAX_PITCH,
      );
      pitchOffset = nextPitch - basePitch;
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.button === 1 && e.target === domElement) {
      e.preventDefault();
      orbitDragging = true;
      orbitLastX = e.clientX;
      orbitLastY = e.clientY;
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    if (e.button === 1) {
      orbitDragging = false;
    }
  };

  const onPointerLeave = () => {
    pointer.inside = false;
    pointer.overCanvas = false;
    orbitDragging = false;
    emitEdgeStateIfChanged({ left: false, right: false, top: false, bottom: false });
  };

  const onWindowBlur = () => {
    keys.clear();
    pointer.inside = false;
    pointer.overCanvas = false;
    orbitDragging = false;
    edgeVelRight = 0;
    edgeVelFwd = 0;
    emitEdgeStateIfChanged({ left: false, right: false, top: false, bottom: false });
  };

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const zoomStep = 0.032 + (desiredZoom / MAX_ZOOM) * 0.075;
    desiredZoom = THREE.MathUtils.clamp(
      desiredZoom + e.deltaY * zoomStep,
      MIN_ZOOM,
      MAX_ZOOM,
    );
  };

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerdown', onPointerDown, { passive: false });
  window.addEventListener('pointerup', onPointerUp);
  document.documentElement.addEventListener('mouseleave', onPointerLeave);
  window.addEventListener('blur', onWindowBlur);
  domElement.addEventListener('wheel', onWheel, { passive: false });

  const applyCameraTransform = () => {
    const vertDist = currentZoom * Math.sin(currentPitch);
    const horizDist = currentZoom * Math.cos(currentPitch);
    let sx = 0;
    let sy = 0;
    let sz = 0;
    if (shakeTimer > 0 && shakeIntensity > 0) {
      const env = Math.max(0, shakeTimer / shakeDuration);
      const amp = shakeIntensity * env * env;
      sx = Math.sin(shakePhase * 39.0) * amp;
      sy = Math.cos(shakePhase * 47.0) * amp * 0.7;
      sz = Math.sin(shakePhase * 31.0 + 1.4) * amp;
    }
    camera.position.set(
      currentTarget.x + Math.sin(currentYaw) * horizDist + sx,
      currentTarget.y + vertDist + sy,
      currentTarget.z + Math.cos(currentYaw) * horizDist + sz,
    );
    camera.lookAt(
      currentTarget.x + sx * 0.45,
      currentTarget.y + sy * 0.45,
      currentTarget.z + sz * 0.45,
    );
  };

  // Place camera cleanly at initial target immediately
  applyCameraTransform();

  const setEdgeScrollEnabled = (enabled: boolean) => {
    edgeScrollEnabled = enabled;
    if (!enabled) {
      edgeVelRight = 0;
      edgeVelFwd = 0;
      emitEdgeStateIfChanged({ left: false, right: false, top: false, bottom: false });
    }
  };

  const focusOn = (x: number, z: number) => {
    desiredTarget.x = THREE.MathUtils.clamp(x, BOUNDS.minX, BOUNDS.maxX);
    desiredTarget.z = THREE.MathUtils.clamp(z, BOUNDS.minZ, BOUNDS.maxZ);
  };

  const zoomTo = (x: number, z: number, zoom = 26.0) => {
    desiredTarget.x = THREE.MathUtils.clamp(x, BOUNDS.minX, BOUNDS.maxX);
    desiredTarget.z = THREE.MathUtils.clamp(z, BOUNDS.minZ, BOUNDS.maxZ);
    desiredZoom = THREE.MathUtils.clamp(zoom, MIN_ZOOM, MAX_ZOOM);
    pitchOffset = 0;
  };

  const triggerShake = (
    worldX: number,
    worldZ: number,
    intensity = 0.95,
    duration = 1.15,
  ) => {
    const dist = Math.hypot(worldX - currentTarget.x, worldZ - currentTarget.z);
    const distScale = THREE.MathUtils.clamp(1.12 - dist / 160, 0.34, 1.0);
    const scaled = intensity * distScale;
    if (scaled >= shakeIntensity * (shakeTimer / Math.max(0.001, shakeDuration))) {
      shakeIntensity = scaled;
      shakeDuration = Math.max(0.15, duration);
      shakeTimer = shakeDuration;
    }
  };

  const update = (delta: number) => {
    const dt = Math.min(delta, 0.08);

    // Arrow keys and WASD only pan. Camera rotation stays on Q/E or mouse drag.
    const leftHeld = keys.has('ArrowLeft') || keys.has('KeyA');
    const rightHeld = keys.has('ArrowRight') || keys.has('KeyD');
    const upHeld = keys.has('ArrowUp') || keys.has('KeyW');
    const downHeld = keys.has('ArrowDown') || keys.has('KeyS');
    const qHeld = keys.has('KeyQ') || keys.has('Comma');
    const eHeld = keys.has('KeyE') || keys.has('Period');

    let yawInput = 0;

    // Q / E (or Comma / Period) keys rotate camera smoothly around the world
    if (qHeld && eHeld) {
      desiredYaw = 0;
      pitchOffset = 0;
    } else {
      if (qHeld) yawInput += 1;
      if (eHeld) yawInput -= 1;
    }

    if (yawInput !== 0) {
      desiredYaw += Math.sign(yawInput) * YAW_ROTATE_SPEED * dt;
    }
    // Camera-relative horizontal basis on XZ plane so panning always matches the rotated view
    const sinY = Math.sin(currentYaw);
    const cosY = Math.cos(currentYaw);
    const camRightX = cosY;
    const camRightZ = -sinY;
    const camFwdX = -sinY;
    const camFwdZ = -cosY;

    const zoomPanScale = THREE.MathUtils.clamp(
      currentZoom / DEFAULT_ZOOM,
      0.75,
      2.8,
    );

    let keyRight = 0;
    let keyFwd = 0;
    if (leftHeld) keyRight -= 1;
    if (rightHeld) keyRight += 1;
    if (upHeld) keyFwd += 1;
    if (downHeld) keyFwd -= 1;

    if (keyRight !== 0 || keyFwd !== 0) {
      const len = Math.hypot(keyRight, keyFwd);
      const nr = keyRight / len;
      const nf = keyFwd / len;
      desiredTarget.x +=
        (camRightX * nr + camFwdX * nf) * PAN_SPEED_KEYS * zoomPanScale * dt;
      desiredTarget.z +=
        (camRightZ * nr + camFwdZ * nf) * PAN_SPEED_KEYS * zoomPanScale * dt;
    }

    // 2. Populous-style HUD-safe edge scrolling with smooth quadratic ramp & inertia
    let targetEdgeRight = 0;
    let targetEdgeFwd = 0;
    const edgeFlags: EdgeScrollState = {
      left: false,
      right: false,
      top: false,
      bottom: false,
    };

    if (edgeScrollEnabled && pointer.inside && pointer.overCanvas && !orbitDragging) {
      const rect = domElement.getBoundingClientRect();
      const relX = pointer.x - rect.left;
      const relY = pointer.y - rect.top;
      const vw = rect.width;
      const vh = rect.height;

      if (relX >= 0 && relX <= EDGE_MARGIN_PX) {
        const s = 1 - Math.max(0, relX) / EDGE_MARGIN_PX;
        targetEdgeRight -= 0.22 + 0.78 * s * s;
        edgeFlags.left = true;
      } else if (relX <= vw && relX >= vw - EDGE_MARGIN_PX) {
        const s = 1 - Math.max(0, vw - relX) / EDGE_MARGIN_PX;
        targetEdgeRight += 0.22 + 0.78 * s * s;
        edgeFlags.right = true;
      }

      if (relY >= 0 && relY <= EDGE_MARGIN_PX) {
        const s = 1 - Math.max(0, relY) / EDGE_MARGIN_PX;
        targetEdgeFwd += 0.22 + 0.78 * s * s;
        edgeFlags.top = true;
      } else if (relY <= vh && relY >= vh - EDGE_MARGIN_PX) {
        const s = 1 - Math.max(0, vh - relY) / EDGE_MARGIN_PX;
        targetEdgeFwd -= 0.22 + 0.78 * s * s;
        edgeFlags.bottom = true;
      }
    }

    emitEdgeStateIfChanged(edgeFlags);

    // Smooth velocity ramp-up and gentle coast-down so edge scrolling feels fluid, never jerky
    edgeVelRight = THREE.MathUtils.damp(edgeVelRight, targetEdgeRight, 8.5, dt);
    edgeVelFwd = THREE.MathUtils.damp(edgeVelFwd, targetEdgeFwd, 8.5, dt);
    if (Math.abs(edgeVelRight) < 0.005) edgeVelRight = 0;
    if (Math.abs(edgeVelFwd) < 0.005) edgeVelFwd = 0;

    if (edgeVelRight !== 0 || edgeVelFwd !== 0) {
      const mag = Math.hypot(edgeVelRight, edgeVelFwd);
      const scale = mag > 1 ? 1 / mag : 1;
      const er = edgeVelRight * scale;
      const ef = edgeVelFwd * scale;
      desiredTarget.x +=
        (camRightX * er + camFwdX * ef) * PAN_SPEED_EDGE * zoomPanScale * dt;
      desiredTarget.z +=
        (camRightZ * er + camFwdZ * ef) * PAN_SPEED_EDGE * zoomPanScale * dt;
    }

    // Stop edge-scroll inertia at the world boundary instead of continuing
    // to push against it. Keyboard pan is also clamped below.
    const unclampedX = desiredTarget.x;
    const unclampedZ = desiredTarget.z;
    desiredTarget.x = THREE.MathUtils.clamp(unclampedX, BOUNDS.minX, BOUNDS.maxX);
    desiredTarget.z = THREE.MathUtils.clamp(unclampedZ, BOUNDS.minZ, BOUNDS.maxZ);
    if (unclampedX !== desiredTarget.x) edgeVelRight = 0;
    if (unclampedZ !== desiredTarget.z) edgeVelFwd = 0;

    // Keep the orbit pivot at its initial elevation so terrain changes cannot bob the camera.

    // Frame-rate independent exponential damping for silky camera glide & orbit
    currentTarget.x = THREE.MathUtils.damp(currentTarget.x, desiredTarget.x, 11, dt);
    currentTarget.z = THREE.MathUtils.damp(currentTarget.z, desiredTarget.z, 11, dt);
    currentTarget.y = THREE.MathUtils.damp(currentTarget.y, desiredTarget.y, 6.5, dt);
    currentZoom = THREE.MathUtils.damp(currentZoom, desiredZoom, 10, dt);
    currentYaw = THREE.MathUtils.damp(currentYaw, desiredYaw, 10, dt);

    const desiredPitch = THREE.MathUtils.clamp(
      computeZoomBasePitch(desiredZoom) + pitchOffset,
      MIN_PITCH,
      MAX_PITCH,
    );
    currentPitch = THREE.MathUtils.damp(currentPitch, desiredPitch, 9.5, dt);

    if (shakeTimer > 0) {
      shakeTimer = Math.max(0, shakeTimer - dt);
      shakePhase += dt;
    }

    applyCameraTransform();
  };

  const dispose = () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', onPointerUp);
    document.documentElement.removeEventListener('mouseleave', onPointerLeave);
    window.removeEventListener('blur', onWindowBlur);
    domElement.removeEventListener('wheel', onWheel);
  };

  return {
    setEdgeScrollEnabled,
    focusOn,
    zoomTo,
    triggerShake,
    getZoom: () => currentZoom,
    getVerticalOffset: () => currentZoom * Math.sin(currentPitch),
    getYaw: () => currentYaw,
    getFocusPosition: () => ({ x: currentTarget.x, z: currentTarget.z }),
    update,
    dispose,
  };
}
