import * as THREE from 'three';

/**
 * High-craft articulated 3D Fire Giant model:
 *  - Procedural 512x512 Voronoi volcanic basalt-obsidian texture + matching
 *    glowing magma-fissure emissive map (solid chiseled dark volcanic rock
 *    plates split by thin incandescent orange-gold lava cracks — zero blocky
 *    patchwork triangles!)
 *  - Sculpted V-tapered muscular titan physique (chest, abs, rounded armored
 *    pauldrons, biceps, forearms, clenched fists, heavy legs, clawed boots)
 *  - Sculpted horned volcanic titan head with glowing molten eyes, roaring lava
 *    maw with white fangs, sculpted fiery flame beard & blazing shoulder mane
 *  - Colossal obsidian-and-lava greatsword with layered flickering flames
 *  - Built at ~9.2 world units tall (~2x building height), facing +Z
 */

export interface FireGiant3DModel {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftLegGroup: THREE.Group;
  rightLegGroup: THREE.Group;
  leftArmGroup: THREE.Group;
  rightArmGroup: THREE.Group;
  swordFlames: THREE.Group;
  maneFlames: THREE.Group;
  magmaMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

interface SharedVolcanicTextures {
  obsidianMap: THREE.CanvasTexture;
  lavaEmissiveMap: THREE.CanvasTexture;
  flameGlowTex: THREE.CanvasTexture;
}

let cachedVolcanicTex: SharedVolcanicTextures | null = null;

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Generates tileable 512x512 Voronoi volcanic obsidian rock armor textures:
 *  - obsidianMap: chiseled dark charcoal-basalt rock plates with beveled rims
 *  - lavaEmissiveMap: glowing orange-gold magma strictly inside the thin cracks
 *    between rock plates so every limb reads as cracked volcanic obsidian!
 */
function getSharedVolcanicTextures(): SharedVolcanicTextures {
  if (cachedVolcanicTex) return cachedVolcanicTex;

  const size = 256;
  const cells = 7;

  // Precompute tileable Voronoi feature points in [0..cells)
  const ptsX = new Float32Array(cells * cells);
  const ptsY = new Float32Array(cells * cells);
  const plateShade = new Float32Array(cells * cells);
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      const idx = cy * cells + cx;
      ptsX[idx] = cx + 0.16 + hash2(cx * 3.1 + 1.7, cy * 5.3 + 2.1) * 0.68;
      ptsY[idx] = cy + 0.16 + hash2(cx * 7.7 + 9.2, cy * 2.9 + 4.4) * 0.68;
      plateShade[idx] = 0.78 + hash2(cx * 11.3, cy * 13.7) * 0.42;
    }
  }

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = size;
  emissiveCanvas.height = size;
  const eCtx = emissiveCanvas.getContext('2d')!;
  const eImg = eCtx.createImageData(size, size);

  for (let py = 0; py < size; py++) {
    const gy = (py / size) * cells;
    const baseCy = Math.floor(gy);
    for (let px = 0; px < size; px++) {
      const gx = (px / size) * cells;
      const baseCx = Math.floor(gx);

      // Slight organic domain warp so cracks look jagged & volcanic
      const warpX =
        Math.sin(gx * 2.8 + gy * 1.9) * 0.08 +
        Math.cos(gx * 6.1 - gy * 5.3) * 0.035;
      const warpY =
        Math.cos(gx * 2.3 - gy * 3.1) * 0.08 +
        Math.sin(gx * 5.7 + gy * 6.4) * 0.035;
      const sx = gx + warpX;
      const sy = gy + warpY;

      let d1 = 999;
      let d2 = 999;
      let nearestShade = 1.0;

      for (let oy = -1; oy <= 1; oy++) {
        const ny = ((baseCy + oy) % cells + cells) % cells;
        for (let ox = -1; ox <= 1; ox++) {
          const nx = ((baseCx + ox) % cells + cells) % cells;
          const idx = ny * cells + nx;
          let dx = ptsX[idx] - sx;
          let dy = ptsY[idx] - sy;
          if (dx > cells * 0.5) dx -= cells;
          if (dx < -cells * 0.5) dx += cells;
          if (dy > cells * 0.5) dy -= cells;
          if (dy < -cells * 0.5) dy += cells;
          const dist = Math.hypot(dx, dy);
          if (dist < d1) {
            d2 = d1;
            d1 = dist;
            nearestShade = plateShade[idx];
          } else if (dist < d2) {
            d2 = dist;
          }
        }
      }

      // Distance to Voronoi ridge edge (0 right on the molten crack!)
      const edgeDist = d2 - d1;
      const off = (py * size + px) * 4;

      if (edgeDist < 0.085) {
        // Thin glowing incandescent magma seam between basalt plates
        const coreT = 1.0 - edgeDist / 0.085;
        const r = Math.round(235 + coreT * 20);
        const g = Math.round(82 + coreT * 155);
        const b = Math.round(12 + coreT * coreT * 110);
        aImg.data[off] = r;
        aImg.data[off + 1] = g;
        aImg.data[off + 2] = b;
        aImg.data[off + 3] = 255;

        eImg.data[off] = r;
        eImg.data[off + 1] = g;
        eImg.data[off + 2] = b;
        eImg.data[off + 3] = 255;
      } else if (edgeDist < 0.145) {
        // Hot scorched ember bevel right next to the crack
        const glowT = 1.0 - (edgeDist - 0.085) / 0.06;
        const baseR = 46 * nearestShade;
        const baseG = 39 * nearestShade;
        const baseB = 40 * nearestShade;
        aImg.data[off] = Math.round(baseR + glowT * 125);
        aImg.data[off + 1] = Math.round(baseG + glowT * 32);
        aImg.data[off + 2] = Math.round(baseB + glowT * 4);
        aImg.data[off + 3] = 255;

        eImg.data[off] = Math.round(glowT * 140);
        eImg.data[off + 1] = Math.round(glowT * 34);
        eImg.data[off + 2] = 0;
        eImg.data[off + 3] = 255;
      } else {
        // Solid chiseled dark volcanic obsidian rock plate with subtle bevel & rock grain
        const grain = (hash2(px * 0.45, py * 0.45) - 0.5) * 14;
        const bevel = Math.min(1.0, (edgeDist - 0.145) * 3.8);
        const lum = (0.76 + bevel * 0.28) * nearestShade;
        aImg.data[off] = Math.max(24, Math.min(110, Math.round(62 * lum + grain)));
        aImg.data[off + 1] = Math.max(20, Math.min(98, Math.round(53 * lum + grain)));
        aImg.data[off + 2] = Math.max(22, Math.min(102, Math.round(56 * lum + grain)));
        aImg.data[off + 3] = 255;

        eImg.data[off] = 0;
        eImg.data[off + 1] = 0;
        eImg.data[off + 2] = 0;
        eImg.data[off + 3] = 255;
      }
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  eCtx.putImageData(eImg, 0, 0);

  const obsidianMap = new THREE.CanvasTexture(albedoCanvas);
  obsidianMap.wrapS = THREE.RepeatWrapping;
  obsidianMap.wrapT = THREE.RepeatWrapping;
  obsidianMap.repeat.set(1.5, 1.5);
  obsidianMap.colorSpace = THREE.SRGBColorSpace;
  obsidianMap.needsUpdate = true;

  const lavaEmissiveMap = new THREE.CanvasTexture(emissiveCanvas);
  lavaEmissiveMap.wrapS = THREE.RepeatWrapping;
  lavaEmissiveMap.wrapT = THREE.RepeatWrapping;
  lavaEmissiveMap.repeat.set(1.5, 1.5);
  lavaEmissiveMap.colorSpace = THREE.SRGBColorSpace;
  lavaEmissiveMap.needsUpdate = true;

  // Soft fiery radial glow sprite texture for shoulder/beard/sword live flames
  const gSize = 128;
  const gCanvas = document.createElement('canvas');
  gCanvas.width = gSize;
  gCanvas.height = gSize;
  const gCtx = gCanvas.getContext('2d')!;
  const half = gSize / 2;
  const grad = gCtx.createRadialGradient(half, half * 1.15, 3, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 252, 210, 1.0)');
  grad.addColorStop(0.28, 'rgba(255, 198, 56, 0.92)');
  grad.addColorStop(0.6, 'rgba(255, 86, 14, 0.58)');
  grad.addColorStop(0.86, 'rgba(185, 28, 6, 0.16)');
  grad.addColorStop(1.0, 'rgba(120, 10, 0, 0.0)');
  gCtx.fillStyle = grad;
  gCtx.fillRect(0, 0, gSize, gSize);
  const flameGlowTex = new THREE.CanvasTexture(gCanvas);
  flameGlowTex.colorSpace = THREE.SRGBColorSpace;
  flameGlowTex.needsUpdate = true;

  cachedVolcanicTex = { obsidianMap, lavaEmissiveMap, flameGlowTex };
  return cachedVolcanicTex;
}

/**
 * Creates a smooth flame tongue mesh (gold base -> vibrant orange -> fiery red tip)
 * that reads like lively sculpted fire rather than flat paper cones.
 */
function buildSculptedFlameTongueGeo(
  radius: number,
  height: number,
  curlZ = -0.25,
): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, height, 6, 4);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cHot = new THREE.Color(0xfff08a);
  const cMid = new THREE.Color(0xff7712);
  const cTip = new THREE.Color(0xc92208);
  const cCur = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((y + height * 0.5) / height, 0, 1);
    // Taper smoothly with organic flame lick curve
    const sway = Math.sin(t * Math.PI) * radius * 0.42;
    const nx = x * (1.0 - t * 0.25) + sway * 0.35;
    const ny = y + height * 0.45;
    const nz = z * (1.0 - t * 0.25) + t * t * curlZ * height;
    pos.setXYZ(i, nx, ny, nz);

    if (t < 0.4) {
      cCur.lerpColors(cHot, cMid, t / 0.4);
    } else {
      cCur.lerpColors(cMid, cTip, (t - 0.4) / 0.6);
    }
    colors[i * 3] = cCur.r;
    colors[i * 3 + 1] = cCur.g;
    colors[i * 3 + 2] = cCur.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildCurvedTitanHornGeo(side: -1 | 1): THREE.BufferGeometry {
  const raw = new THREE.ConeGeometry(0.19, 1.48, 7, 6);
  const pos = raw.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i) + 0.74;
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp(y / 1.48, 0, 1);
    const nx = x + side * (Math.sin(t * Math.PI * 0.7) * 0.86);
    const ny = y * 0.48 + Math.pow(t, 2.0) * 0.84;
    const nz = z - t * 0.16 + t * t * 0.48;
    pos.setXYZ(i, nx, ny, nz);
  }
  raw.computeVertexNormals();
  return raw;
}

/**
 * Creates a sculpted, articulated 3D Fire Giant (~9.2 world units tall, 2x building height).
 */
export function createFireGiant3DModel(scale = 1.0): FireGiant3DModel {
  const textures = getSharedVolcanicTextures();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Main chiseled dark obsidian rock armor with glowing Voronoi lava cracks!
  const armorMat = new THREE.MeshStandardMaterial({
    map: textures.obsidianMap,
    emissive: 0xffffff,
    emissiveMap: textures.lavaEmissiveMap,
    emissiveIntensity: 1.55,
    roughness: 0.72,
    metalness: 0.14,
    flatShading: true,
  });
  materials.push(armorMat);

  // Darker clean obsidian rock for head, horns, and boots (no noisy cracks on face!)
  const darkBasaltMat = new THREE.MeshStandardMaterial({
    color: 0x3b3436,
    roughness: 0.76,
    metalness: 0.16,
    flatShading: true,
  });
  materials.push(darkBasaltMat);

  const hornMat = new THREE.MeshStandardMaterial({
    color: 0x5c504b,
    roughness: 0.62,
    metalness: 0.12,
    flatShading: true,
  });
  materials.push(hornMat);

  const magmaMat = new THREE.MeshBasicMaterial({
    color: 0xff8c1a,
  });
  materials.push(magmaMat);

  const magmaHotMat = new THREE.MeshBasicMaterial({
    color: 0xffea78,
  });
  materials.push(magmaHotMat);

  const flameMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });
  materials.push(flameMat);

  const flameGlowSpriteMat = new THREE.SpriteMaterial({
    map: textures.flameGlowTex,
    color: 0xffa638,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  materials.push(flameGlowSpriteMat);

  const eyeMat = new THREE.MeshBasicMaterial({
    color: 0xffd84d,
  });
  materials.push(eyeMat);

  const fangMat = new THREE.MeshStandardMaterial({
    color: 0xf7eed6,
    roughness: 0.35,
    flatShading: true,
  });
  materials.push(fangMat);

  const addGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  // ===========================================================================
  // 1. SCULPTED ARTICULATED LEGS (Muscular Basalt Thighs, Lava Knees & Feet)
  // ===========================================================================
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 1.05, 3.15, 0);

    // Sculpted muscular obsidian thigh
    const thighGeo = addGeo(new THREE.CapsuleGeometry(0.62, 1.05, 5, 10));
    const thigh = new THREE.Mesh(thighGeo, armorMat);
    thigh.scale.set(1.06, 1.0, 1.12);
    thigh.position.set(0, -0.78, 0.06);
    thigh.rotation.z = side * -0.06;
    leg.add(thigh);

    // Glowing molten magma knee seam + dark obsidian knee-guard plate
    const kneeCore = new THREE.Mesh(
      addGeo(new THREE.SphereGeometry(0.46, 10, 8)),
      magmaMat,
    );
    kneeCore.position.set(side * 0.05, -1.56, 0.14);
    leg.add(kneeCore);

    const kneeGuard = new THREE.Mesh(
      addGeo(new THREE.DodecahedronGeometry(0.44, 0)),
      darkBasaltMat,
    );
    kneeGuard.scale.set(1.12, 1.08, 0.65);
    kneeGuard.position.set(side * 0.05, -1.52, 0.44);
    leg.add(kneeGuard);

    // Heavy armored obsidian calf / greave
    const calfGeo = addGeo(new THREE.CylinderGeometry(0.52, 0.66, 1.48, 8, 2));
    const calf = new THREE.Mesh(calfGeo, armorMat);
    calf.position.set(side * 0.08, -2.28, -0.02);
    leg.add(calf);

    // Sculpted heavy volcanic rock foot with 4 chunky basalt toes
    const footBase = new THREE.Mesh(
      addGeo(new THREE.BoxGeometry(1.12, 0.46, 1.55)),
      darkBasaltMat,
    );
    footBase.position.set(side * 0.08, -2.92, 0.28);
    leg.add(footBase);

    const toeGeo = addGeo(new THREE.BoxGeometry(0.24, 0.34, 0.48));
    for (let t = 0; t < 4; t++) {
      const toe = new THREE.Mesh(toeGeo, darkBasaltMat);
      toe.position.set(side * 0.08 + (t - 1.5) * 0.28, -2.98, 1.12);
      leg.add(toe);
    }

    return leg;
  };

  const leftLegGroup = buildLeg(-1);
  const rightLegGroup = buildLeg(1);
  bodyPivot.add(leftLegGroup, rightLegGroup);

  // ===========================================================================
  // 2. BROAD V-TAPERED VOLCANIC TORSO, ARMORED PAULDRONS & FLAME MANE
  // ===========================================================================
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 3.2, 0);
  bodyPivot.add(torsoGroup);

  // Armored pelvis / loin plates
  const pelvis = new THREE.Mesh(
    addGeo(new THREE.CylinderGeometry(1.36, 1.12, 1.05, 9, 2)),
    armorMat,
  );
  pelvis.scale.set(1.12, 1.0, 0.84);
  pelvis.position.set(0, 0.35, 0);
  torsoGroup.add(pelvis);

  // Tapered muscular waist & sculpted upper chest
  const ribcage = new THREE.Mesh(
    addGeo(new THREE.CylinderGeometry(1.92, 1.24, 2.38, 10, 3)),
    armorMat,
  );
  ribcage.scale.set(1.15, 1.0, 0.84);
  ribcage.position.set(0, 1.92, 0.04);
  torsoGroup.add(ribcage);

  // Defined obsidian chest pectoral slabs framing the glowing chest sternum fissure
  const pecGeo = addGeo(new THREE.SphereGeometry(0.88, 10, 8));
  for (const side of [-1, 1]) {
    const pec = new THREE.Mesh(pecGeo, armorMat);
    pec.scale.set(1.18, 0.86, 0.62);
    pec.position.set(side * 0.84, 2.28, 0.94);
    torsoGroup.add(pec);
  }

  // Glowing molten sternum fissure down the center of the chest
  const sternumGlow = new THREE.Mesh(
    addGeo(new THREE.OctahedronGeometry(0.28, 0)),
    magmaHotMat,
  );
  sternumGlow.scale.set(0.32, 2.4, 0.3);
  sternumGlow.position.set(0, 1.95, 1.32);
  torsoGroup.add(sternumGlow);

  // Sculpted abdominal obsidian plates
  const abGeo = addGeo(new THREE.BoxGeometry(0.62, 0.36, 0.32));
  for (let row = 0; row < 2; row++) {
    for (const side of [-1, 1]) {
      const ab = new THREE.Mesh(abGeo, darkBasaltMat);
      ab.position.set(side * 0.38, 1.32 - row * 0.44, 1.06 - row * 0.06);
      torsoGroup.add(ab);
    }
  }

  // Thick hunched trapezius / volcanic upper back ridge
  const traps = new THREE.Mesh(
    addGeo(new THREE.SphereGeometry(1.42, 10, 8)),
    armorMat,
  );
  traps.scale.set(1.26, 0.88, 0.9);
  traps.position.set(0, 3.05, -0.45);
  torsoGroup.add(traps);

  // Massive rounded volcanic rock shoulder pauldrons + obsidian ridges
  const pauldronGeo = addGeo(new THREE.SphereGeometry(1.12, 10, 8));
  const rockSpikeGeo = addGeo(new THREE.ConeGeometry(0.24, 0.78, 5));
  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(pauldronGeo, armorMat);
    pauldron.scale.set(1.08, 0.94, 1.04);
    pauldron.position.set(side * 2.18, 2.86, -0.02);
    torsoGroup.add(pauldron);

    for (let s = 0; s < 2; s++) {
      const sp = new THREE.Mesh(rockSpikeGeo, darkBasaltMat);
      sp.position.set(side * (2.28 + s * 0.52), 3.52 - s * 0.28, -0.05);
      sp.rotation.z = side * -(0.35 + s * 0.34);
      torsoGroup.add(sp);
    }
  }

  // Blazing multi-layered sculpted flame mane across upper back & shoulders + soft glow halo!
  const maneFlames = new THREE.Group();
  const maneSpecs = [
    { x: 0, y: 3.45, z: -0.58, r: 0.65, h: 2.35, rz: 0 },
    { x: -0.65, y: 3.38, z: -0.5, r: 0.56, h: 2.05, rz: 0.18 },
    { x: 0.65, y: 3.38, z: -0.5, r: 0.56, h: 2.05, rz: -0.18 },
    { x: -1.42, y: 3.22, z: -0.32, r: 0.5, h: 1.85, rz: 0.32 },
    { x: 1.42, y: 3.22, z: -0.32, r: 0.5, h: 1.85, rz: -0.32 },
    { x: -2.25, y: 3.28, z: -0.04, r: 0.46, h: 1.72, rz: 0.46 },
    { x: 2.25, y: 3.28, z: -0.04, r: 0.46, h: 1.72, rz: -0.46 },
  ];
  for (const ms of maneSpecs) {
    const fGeo = addGeo(buildSculptedFlameTongueGeo(ms.r, ms.h, -0.28));
    const fm = new THREE.Mesh(fGeo, flameMat);
    fm.position.set(ms.x, ms.y, ms.z);
    fm.rotation.z = ms.rz;
    maneFlames.add(fm);
  }
  const backGlow = new THREE.Sprite(flameGlowSpriteMat);
  backGlow.position.set(0, 4.4, -0.4);
  backGlow.scale.set(5.4, 3.8, 1);
  maneFlames.add(backGlow);
  torsoGroup.add(maneFlames);

  // ===========================================================================
  // 3. SCULPTED HORNED DEMON-TITAN HEAD WITH FIERY BEARD & MOLTEN EYES
  // ===========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 3.36, 0.88);
  torsoGroup.add(headGroup);

  // Clean chiseled dark volcanic skull (no random yellow patches on the face!)
  const skull = new THREE.Mesh(
    addGeo(new THREE.SphereGeometry(0.84, 10, 8)),
    darkBasaltMat,
  );
  skull.scale.set(0.92, 1.04, 0.98);
  headGroup.add(skull);

  // Heavy furrowed angry brow ridge + cheekbones + nose ridge
  const brow = new THREE.Mesh(
    addGeo(new THREE.BoxGeometry(1.28, 0.26, 0.52)),
    darkBasaltMat,
  );
  brow.position.set(0, 0.3, 0.54);
  brow.rotation.x = 0.14;
  headGroup.add(brow);

  const nose = new THREE.Mesh(
    addGeo(new THREE.ConeGeometry(0.16, 0.34, 4)),
    darkBasaltMat,
  );
  nose.position.set(0, 0.04, 0.82);
  nose.rotation.x = 0.35;
  headGroup.add(nose);

  // Pointed demonic stone ears
  const earGeo = addGeo(new THREE.ConeGeometry(0.16, 0.54, 4));
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, darkBasaltMat);
    ear.position.set(side * 0.84, 0.14, -0.05);
    ear.rotation.z = side * -1.18;
    headGroup.add(ear);
  }

  // Sweeping curved volcanic titan twin horns
  for (const side of [-1, 1] as const) {
    const hornGeo = addGeo(buildCurvedTitanHornGeo(side));
    const horn = new THREE.Mesh(hornGeo, hornMat);
    horn.position.set(side * 0.52, 0.52, 0.04);
    headGroup.add(horn);
  }

  // Fierce glowing molten-gold slanted eyes tucked beneath the brow
  const eyeGeo = addGeo(new THREE.OctahedronGeometry(0.14, 0));
  eyeGeo.scale(1.35, 0.58, 0.65);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.3, 0.16, 0.76);
    eye.rotation.z = side * -0.24;
    headGroup.add(eye);
  }

  // Roaring open incandescent magma mouth + crisp white ivory fangs
  const maw = new THREE.Mesh(
    addGeo(new THREE.BoxGeometry(0.62, 0.42, 0.34)),
    magmaHotMat,
  );
  maw.position.set(0, -0.28, 0.68);
  headGroup.add(maw);

  const fangGeo = addGeo(new THREE.ConeGeometry(0.055, 0.21, 4));
  for (const side of [-1, 1]) {
    const upFang = new THREE.Mesh(fangGeo, fangMat);
    upFang.rotation.x = Math.PI;
    upFang.position.set(side * 0.2, -0.11, 0.84);
    headGroup.add(upFang);

    const lowFang = new THREE.Mesh(fangGeo, fangMat);
    lowFang.position.set(side * 0.18, -0.43, 0.84);
    headGroup.add(lowFang);
  }

  // Sculpted blazing fiery beard + flaming crown hair between the horns
  const beardSpikes = [
    { x: 0, y: -0.52, z: 0.72, r: 0.32, h: 1.02, rx: Math.PI + 0.12, rz: 0 },
    { x: -0.34, y: -0.44, z: 0.66, r: 0.26, h: 0.86, rx: Math.PI + 0.1, rz: -0.18 },
    { x: 0.34, y: -0.44, z: 0.66, r: 0.26, h: 0.86, rx: Math.PI + 0.1, rz: 0.18 },
    { x: -0.58, y: -0.32, z: 0.5, r: 0.22, h: 0.68, rx: Math.PI + 0.08, rz: -0.32 },
    { x: 0.58, y: -0.32, z: 0.5, r: 0.22, h: 0.68, rx: Math.PI + 0.08, rz: 0.32 },
  ];
  for (const bs of beardSpikes) {
    const bGeo = addGeo(buildSculptedFlameTongueGeo(bs.r, bs.h, 0.1));
    const bm = new THREE.Mesh(bGeo, flameMat);
    bm.position.set(bs.x, bs.y, bs.z);
    bm.rotation.set(bs.rx, 0, bs.rz);
    headGroup.add(bm);
  }

  const crownFire = new THREE.Mesh(
    addGeo(buildSculptedFlameTongueGeo(0.42, 1.38, -0.22)),
    flameMat,
  );
  crownFire.position.set(0, 0.66, -0.05);
  headGroup.add(crownFire);

  // ===========================================================================
  // 4. RIGHT ARM — MASSIVE CRACKED-OBSIDIAN SMASHING FIST + FOREARM FIRE
  // ===========================================================================
  const rightArmGroup = new THREE.Group();
  rightArmGroup.position.set(2.38, 2.55, 0.06);
  torsoGroup.add(rightArmGroup);

  const rBicep = new THREE.Mesh(
    addGeo(new THREE.CapsuleGeometry(0.56, 0.92, 5, 10)),
    armorMat,
  );
  rBicep.position.set(0.18, -0.82, 0.05);
  rBicep.rotation.z = 0.1;
  rightArmGroup.add(rBicep);

  const rForearm = new THREE.Mesh(
    addGeo(new THREE.CylinderGeometry(0.58, 0.72, 1.72, 8, 2)),
    armorMat,
  );
  rForearm.position.set(0.32, -2.28, 0.28);
  rForearm.rotation.x = -0.18;
  rightArmGroup.add(rForearm);

  const rFist = new THREE.Mesh(
    addGeo(new THREE.DodecahedronGeometry(0.86, 1)),
    armorMat,
  );
  rFist.scale.set(1.06, 0.98, 1.08);
  rFist.position.set(0.36, -3.35, 0.48);
  rightArmGroup.add(rFist);

  // Glowing molten knuckle gem on the massive fist
  const knuckleGlow = new THREE.Mesh(
    addGeo(new THREE.OctahedronGeometry(0.26, 0)),
    magmaHotMat,
  );
  knuckleGlow.position.set(0.38, -3.42, 1.24);
  rightArmGroup.add(knuckleGlow);

  const rArmFire = new THREE.Mesh(
    addGeo(buildSculptedFlameTongueGeo(0.38, 1.45, -0.18)),
    flameMat,
  );
  rArmFire.position.set(0.75, -1.75, 0.12);
  rArmFire.rotation.z = -0.52;
  rightArmGroup.add(rArmFire);

  // ===========================================================================
  // 5. LEFT ARM — WIELDING THE COLOSSAL OBSIDIAN-MAGMA GREATSWORD!
  // ===========================================================================
  const leftArmGroup = new THREE.Group();
  leftArmGroup.position.set(-2.38, 2.55, 0.06);
  torsoGroup.add(leftArmGroup);

  const lBicep = new THREE.Mesh(
    addGeo(new THREE.CapsuleGeometry(0.56, 0.92, 5, 10)),
    armorMat,
  );
  lBicep.position.set(-0.18, -0.82, 0.05);
  lBicep.rotation.z = -0.1;
  leftArmGroup.add(lBicep);

  const lForearm = new THREE.Mesh(
    addGeo(new THREE.CylinderGeometry(0.54, 0.66, 1.68, 8, 2)),
    armorMat,
  );
  lForearm.position.set(-0.28, -2.24, 0.32);
  lForearm.rotation.x = -0.18;
  leftArmGroup.add(lForearm);

  const lFist = new THREE.Mesh(
    addGeo(new THREE.DodecahedronGeometry(0.68, 1)),
    armorMat,
  );
  lFist.position.set(-0.32, -3.2, 0.56);
  leftArmGroup.add(lFist);

  const lArmFire = new THREE.Mesh(
    addGeo(buildSculptedFlameTongueGeo(0.35, 1.32, -0.18)),
    flameMat,
  );
  lArmFire.position.set(-0.72, -1.7, 0.12);
  lArmFire.rotation.z = 0.52;
  leftArmGroup.add(lArmFire);

  // Colossal Obsidian & Molten-Magma Greatsword extending forward from left fist!
  const swordGroup = new THREE.Group();
  swordGroup.position.set(-0.34, -3.22, 0.72);
  swordGroup.rotation.set(0.32, 0.14, 0.1);
  leftArmGroup.add(swordGroup);

  const hilt = new THREE.Mesh(
    addGeo(new THREE.CylinderGeometry(0.14, 0.16, 1.35, 8)),
    darkBasaltMat,
  );
  hilt.rotation.x = Math.PI / 2;
  hilt.position.z = -0.45;
  swordGroup.add(hilt);

  const guard = new THREE.Mesh(
    addGeo(new THREE.BoxGeometry(0.42, 1.48, 0.48)),
    darkBasaltMat,
  );
  guard.position.z = 0.35;
  swordGroup.add(guard);

  const guardGem = new THREE.Mesh(
    addGeo(new THREE.OctahedronGeometry(0.26, 0)),
    magmaHotMat,
  );
  guardGem.position.z = 0.48;
  swordGroup.add(guardGem);

  // Broad faceted obsidian greatsword blade with glowing Voronoi lava cracks!
  const blade = new THREE.Mesh(
    addGeo(new THREE.ConeGeometry(0.78, 4.35, 4, 3)),
    armorMat,
  );
  blade.rotation.x = Math.PI / 2;
  blade.scale.set(0.34, 1.0, 1.24);
  blade.position.set(0, 0.04, 2.65);
  swordGroup.add(blade);

  const bladeCore = new THREE.Mesh(
    addGeo(new THREE.BoxGeometry(0.14, 0.44, 3.25)),
    magmaMat,
  );
  bladeCore.position.set(0, 0.02, 2.25);
  swordGroup.add(bladeCore);

  // Layered flickering flames along the greatsword blade
  const swordFlames = new THREE.Group();
  const swordFlameOffsets = [
    { z: 1.45, r: 0.3, h: 1.15 },
    { z: 2.4, r: 0.34, h: 1.35 },
    { z: 3.35, r: 0.24, h: 0.98 },
  ];
  for (const sf of swordFlameOffsets) {
    const m = new THREE.Mesh(
      addGeo(buildSculptedFlameTongueGeo(sf.r, sf.h, -0.22)),
      flameMat,
    );
    m.position.set(0, 0.32, sf.z);
    swordFlames.add(m);
  }
  const swordGlow = new THREE.Sprite(flameGlowSpriteMat);
  swordGlow.position.set(0, 0.25, 2.45);
  swordGlow.scale.set(2.8, 2.8, 1);
  swordFlames.add(swordGlow);
  swordGroup.add(swordFlames);

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };

  return {
    root,
    bodyPivot,
    torsoGroup,
    headGroup,
    leftLegGroup,
    rightLegGroup,
    leftArmGroup,
    rightArmGroup,
    swordFlames,
    maneFlames,
    magmaMat,
    dispose,
  };
}

/**
 * Animates the articulated 3D Fire Giant: heavy titan marching stride,
 * roaring idle breath, overhead greatsword cleave swing, and flickering
 * shoulder & sword flames.
 */
export function animateFireGiant3DModel(
  model: FireGiant3DModel,
  elapsed: number,
  walkPhase: number,
  isMoving: boolean,
  swingAnim: number,
  seed = 0,
): void {
  const t = elapsed + seed;

  const stride = isMoving ? Math.sin(walkPhase) : 0;
  const stompLift = isMoving ? Math.abs(Math.sin(walkPhase)) * 0.34 : 0;
  model.leftLegGroup.rotation.x = stride * 0.52;
  model.rightLegGroup.rotation.x = -stride * 0.52;
  model.bodyPivot.position.y = stompLift;

  const swingArc = Math.sin(swingAnim * Math.PI);
  const windup = swingAnim > 0.55 ? (swingAnim - 0.55) / 0.45 : 0;
  const smash = swingAnim <= 0.55 ? swingAnim / 0.55 : 0;

  model.torsoGroup.rotation.z = isMoving ? Math.sin(walkPhase) * 0.065 : 0;
  model.torsoGroup.rotation.x =
    0.1 + (isMoving ? 0.08 : Math.sin(t * 2.1) * 0.03) + smash * 0.28 - windup * 0.22;
  model.torsoGroup.rotation.y = windup * -0.42 + smash * 0.52;

  model.headGroup.rotation.x = -0.06 - windup * 0.24 + Math.sin(t * 3.1) * 0.04;
  model.headGroup.rotation.y = Math.sin(t * 1.4) * 0.08;

  if (swingAnim > 0.01) {
    model.leftArmGroup.rotation.x = -2.15 * windup + 0.95 * Math.sin(smash * Math.PI);
    model.leftArmGroup.rotation.z = 0.22 + swingArc * 0.25;
    model.rightArmGroup.rotation.x = 0.45 * windup - 0.85 * Math.sin(smash * Math.PI);
  } else {
    model.leftArmGroup.rotation.x = -0.22 - stride * 0.35;
    model.leftArmGroup.rotation.z = 0.14;
    model.rightArmGroup.rotation.x = stride * 0.42;
    model.rightArmGroup.rotation.z = -0.14;
  }

  const flicker = 0.92 + Math.sin(t * 17.5) * 0.1 + Math.cos(t * 27.0) * 0.06;
  model.maneFlames.scale.set(1.0, flicker, 1.0);
  model.swordFlames.scale.set(1.0, 0.9 + Math.sin(t * 22.0) * 0.16, 1.0);
}
