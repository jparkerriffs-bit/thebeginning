import * as THREE from 'three';

export interface AnimatedVillageRefs {
  runeMaterial: THREE.MeshStandardMaterial;
  torchMaterial: THREE.MeshStandardMaterial;
  torchFlames?: THREE.Object3D[]; // Optional: pass flame meshes for organic scale wobble
  torchLights?: THREE.PointLight[]; // Optional: pass point lights if attached to towers/braziers
}

/**
 * Call this inside the render loop with elapsed time in seconds (e.g., clock.getElapsedTime()).
 */
export function updateVillageAnimations(
  elapsedTime: number,
  refs: AnimatedVillageRefs,
): void {
  const { runeMaterial, torchMaterial, torchFlames, torchLights } = refs;

  // 1. Reincarnation Stone Rune Pulse (smooth cyan breathing wave)
  const runePulse = Math.sin(elapsedTime * 2.2) * 0.5 + 0.5; // 0.0 -> 1.0
  runeMaterial.emissiveIntensity = 1.2 + runePulse * 1.4; // oscillates between 1.2 and 2.6

  // 2. Multi-frequency Fire Flicker (combines fast & slow sine waves for organic fire)
  const flicker =
    Math.sin(elapsedTime * 14.0) * 0.35 +
    Math.sin(elapsedTime * 23.5) * 0.25 +
    Math.cos(elapsedTime * 8.2) * 0.4; // roughly -1.0 to +1.0

  torchMaterial.emissiveIntensity = 2.0 + flicker * 0.65;

  // 3. Subtle per-torch flame mesh scale & rotation wobble
  if (torchFlames) {
    for (let index = 0; index < torchFlames.length; index++) {
      const flame = torchFlames[index];
      const offset = index * 1.7; // Desync each flame so they don't flicker in unison
      const localFlicker = Math.sin(elapsedTime * 16.0 + offset) * 0.12;
      flame.scale.set(
        1.0 - localFlicker * 0.5,
        1.0 + localFlicker * 1.4,
        1.0 - localFlicker * 0.5,
      );
      flame.rotation.y = elapsedTime * 2.5 + offset;
    }
  }

  // 4. Sync warm PointLights attached to guard towers & village courtyard
  if (torchLights) {
    for (let index = 0; index < torchLights.length; index++) {
      const light = torchLights[index];
      const offset = index * 2.1;
      const lightWave =
        Math.sin(elapsedTime * 15.0 + offset) * 0.3 +
        Math.cos(elapsedTime * 27.0 + offset) * 0.2;
      const baseIntensity =
        typeof light.userData.baseIntensity === 'number'
          ? light.userData.baseIntensity
          : 1.4;
      light.intensity = baseIntensity * (1.0 + lightWave * 0.35);
    }
  }
}
