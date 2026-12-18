import * as THREE from 'three';

export interface VillagePropMaterials {
  stone: THREE.MeshStandardMaterial;
  darkStone: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  thatch: THREE.MeshStandardMaterial;
  firewarriorRed: THREE.MeshStandardMaterial;
  runeGlow: THREE.MeshStandardMaterial;
  torchFlame: THREE.MeshStandardMaterial;
}

/**
 * Create a fresh set of stylized low-poly PBR materials for the central
 * Reincarnation Stone Circle, carved totems, and flickering village torches.
 * Creating per-scene instances allows clean GPU disposal when a Three.js canvas unmounts.
 */
export function createVillagePropMaterials(): VillagePropMaterials {
  return {
    stone: new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.85,
      flatShading: true,
    }),
    darkStone: new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.9,
      flatShading: true,
    }),
    wood: new THREE.MeshStandardMaterial({
      color: 0x78350f,
      roughness: 0.8,
      flatShading: true,
    }),
    thatch: new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.75,
      flatShading: true,
    }),
    firewarriorRed: new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.6,
      flatShading: true,
    }),
    runeGlow: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.8,
      roughness: 0.2,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    torchFlame: new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.2,
      roughness: 0.3,
    }),
  };
}

// Default shared stylized low-poly materials
export const materials: VillagePropMaterials = createVillagePropMaterials();

/**
 * Central Reincarnation Stone Circle (with glowing cyan rune monoliths)
 */
export function createReincarnationCircle(
  radius = 2.4,
  stoneCount = 8,
  mats: VillagePropMaterials = materials,
  monolithScale = 1,
): THREE.Group {
  const circle = new THREE.Group();

  // Sunken stone altar dais in the center
  const dais = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.65, radius * 0.75, 0.15, 24),
    mats.darkStone,
  );
  dais.position.y = 0.075;
  dais.receiveShadow = true;
  circle.add(dais);

  // Glowing inner mana ring
  const manaRing = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.42, radius * 0.49, 32),
    mats.runeGlow,
  );
  manaRing.rotation.x = -Math.PI / 2;
  manaRing.position.y = 0.165;
  circle.add(manaRing);

  // Ring of carved standing monoliths
  for (let i = 0; i < stoneCount; i++) {
    const angle = (i / stoneCount) * Math.PI * 2;
    const monolithGroup = new THREE.Group();

    const height = (1.1 + (i % 2) * 0.35) * monolithScale; // Alternating tall/short stones
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(
        0.38 * monolithScale,
        height,
        0.22 * monolithScale,
      ),
      mats.stone,
    );
    slab.position.y = height / 2;
    slab.castShadow = true;
    slab.receiveShadow = true;
    monolithGroup.add(slab);

    // Glowing rune inlay facing the center
    const rune = new THREE.Mesh(
      new THREE.BoxGeometry(
        0.08 * monolithScale,
        height * 0.55,
        0.24 * monolithScale,
      ),
      mats.runeGlow,
    );
    rune.position.y = height * 0.52;
    monolithGroup.add(rune);

    monolithGroup.position.set(
      Math.cos(angle) * radius,
      0,
      Math.sin(angle) * radius,
    );
    monolithGroup.lookAt(0, 0, 0);
    // Slight organic inward lean
    monolithGroup.rotateX(0.06);

    circle.add(monolithGroup);
  }

  return circle;
}

/**
 * Dispose all geometries inside a procedural prop group without disposing shared materials.
 */
export function disposePropGroupGeometries(group: THREE.Object3D): void {
  const seen = new Set<THREE.BufferGeometry>();
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry && !seen.has(mesh.geometry)) {
      seen.add(mesh.geometry);
      mesh.geometry.dispose();
    }
  });
}

/**
 * Dispose all materials created by createVillagePropMaterials().
 */
export function disposeVillagePropMaterials(mats: VillagePropMaterials): void {
  mats.stone.dispose();
  mats.darkStone.dispose();
  mats.wood.dispose();
  mats.thatch.dispose();
  mats.firewarriorRed.dispose();
  mats.runeGlow.dispose();
  mats.torchFlame.dispose();
}
