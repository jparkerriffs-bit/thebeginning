import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  animateRedShaman3DModel,
  createRedShaman3DModel,
} from '../game/redShamanModel';

interface RedShamanHudPortraitProps {
  size: number;
  animState?: string;
}

/**
 * Lightweight live 3D HUD portrait displaying the actual Red Shaman 3D model
 * (carved tribal mask, feather crown, shoulder mantle & spiral staff) inside
 * the top-left HUD portrait cell.
 */
export function RedShamanHudPortrait({
  size,
  animState = 'idle',
}: RedShamanHudPortraitProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const animStateRef = useRef(animState);
  animStateRef.current = animState;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'default',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(size, size, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
    // Framed hero close-up: carved mask, feather crown, shoulders & staff crook
    camera.position.set(0.18, 2.02, 2.65);
    camera.lookAt(-0.08, 1.88, 0);

    // Balanced warm/cool portrait lighting
    const hemi = new THREE.HemisphereLight(0xdbe8ff, 0x3b2218, 1.05);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffeed6, 2.1);
    key.position.set(2.2, 3.6, 3.0);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xff5a46, 1.15);
    rim.position.set(-2.5, 2.2, -1.8);
    scene.add(rim);

    const model = createRedShaman3DModel(1.0);
    // Slight heroic 3/4 turn toward camera
    model.root.rotation.y = 0.22;
    scene.add(model.root);

    let rafId = 0;
    const start = performance.now();

    const tick = () => {
      const elapsed = (performance.now() - start) / 1000;
      const isCast =
        animStateRef.current === 'cast' ||
        animStateRef.current === 'reincarnate';
      animateRedShaman3DModel(
        model,
        elapsed,
        false,
        isCast ? 0.5 : 0,
        0,
        0,
        false,
        0,
      );
      model.root.rotation.y = 0.22 + Math.sin(elapsed * 0.9) * 0.14;
      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      model.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [size]);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="pointer-events-none h-full w-full"
    />
  );
}
