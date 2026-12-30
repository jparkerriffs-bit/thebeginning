import * as THREE from 'three';

/**
 * Procedural low-poly crystalline 3D model builders for Jörmungandr (Ocean World
 * Serpent):
 *  - Faceted jade-teal / slate-blue armored scale coils with pale seafoam belly scutes
 *  - Swept jagged dorsal fin blades transitioning from slate-teal to electric-cyan tips
 *  - Glowing electric-cyan Norse angular rune & diamond flank sigils
 *  - Sculpted draconic serpent head with angular snout, curved twin horns, cheek frills,
 *    glowing forehead diamond rune, fierce cyan eyes, hinged lower jaw, ivory fangs,
 *    and glowing electric-cyan throat/maw core
 */

function hash3(x: number, y: number, z: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function mergeNonIndexed(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const parts = geometries.map((g) => (g.index ? g.toNonIndexed() : g.clone()));
  let totalVerts = 0;
  for (const g of parts) {
    totalVerts += g.getAttribute('position').count;
  }
  const positions = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (const g of parts) {
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    positions.set(pos.array as Float32Array, offset);
    offset += pos.count * 3;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return merged;
}

function bakeFacetedVertexColors(
  indexedGeo: THREE.BufferGeometry,
  colorAt: (
    x: number,
    y: number,
    z: number,
    facetNoise: number,
    nx: number,
    ny: number,
    nz: number,
  ) => THREE.Color,
): THREE.BufferGeometry {
  const geo = indexedGeo.index ? indexedGeo.toNonIndexed() : indexedGeo.clone();
  indexedGeo.dispose();
  geo.computeVertexNormals();

  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const norm = geo.getAttribute('normal') as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const facetNoise = hash3(cx * 3.7, cy * 3.7, cz * 3.7);
    const fnx = (norm.getX(i) + norm.getX(i + 1) + norm.getX(i + 2)) / 3;
    const fny = (norm.getY(i) + norm.getY(i + 1) + norm.getY(i + 2)) / 3;
    const fnz = (norm.getZ(i) + norm.getZ(i + 1) + norm.getZ(i + 2)) / 3;

    for (let k = 0; k < 3; k++) {
      const idx = i + k;
      const c = colorAt(
        pos.getX(idx),
        pos.getY(idx),
        pos.getZ(idx),
        facetNoise,
        fnx,
        fny,
        fnz,
      );
      colors[idx * 3] = c.r;
      colors[idx * 3 + 1] = c.g;
      colors[idx * 3 + 2] = c.b;
    }
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/**
 * Faceted armored serpent coil segment:
 *  - Slight octagonal / hexagonal crystalline cross-section with raised diamond scale facets
 *  - Deep ocean slate-blue dorsal ridge -> vibrant jade-teal flanks -> warm seafoam-sage plated belly
 */
export function buildSerpentBodySegmentGeo(): THREE.BufferGeometry {
  // Slightly overlapping capsule-like faceted crystal cylinder oriented along Z
  const raw = new THREE.SphereGeometry(1.0, 10, 6);
  const pos = raw.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const angle = Math.atan2(y, x);
    // Flatten underside slightly for wide armored belly plates; ridge the spine
    if (y < -0.35) {
      y = -0.35 + (y + 0.35) * 0.72;
      x *= 1.06;
    } else if (y > 0.55) {
      x *= 0.88;
      y *= 1.08;
    }
    // Subtle crystalline diamond scale facets
    const scaleBump = 1.0 + Math.sin(angle * 5 + z * 3.0) * 0.055;
    pos.setXYZ(i, x * scaleBump, y * scaleBump, z * 1.18);
  }

  const cSpine = new THREE.Color(0x1b4560);
  const cFlank = new THREE.Color(0x2a7d80);
  const cJadeHighlight = new THREE.Color(0x4ea899);
  const cBelly = new THREE.Color(0xa6c7a0);

  return bakeFacetedVertexColors(raw, (_x, y, _z, facetNoise, _nx, ny) => {
    const col = new THREE.Color();
    if (y < -0.32 || ny < -0.45) {
      // Plated seafoam-sage ventral belly scutes
      col.lerpColors(cJadeHighlight, cBelly, THREE.MathUtils.clamp((-y - 0.2) / 0.65, 0.25, 1));
    } else if (y > 0.38) {
      // Deep slate-blue dorsal armor plates
      col.lerpColors(cFlank, cSpine, THREE.MathUtils.clamp((y - 0.32) / 0.68, 0, 1));
    } else {
      // Crystalline teal-jade flank scales
      col.lerpColors(cFlank, cJadeHighlight, facetNoise * 0.6);
    }
    // Crisp crystalline low-poly facet variation
    col.multiplyScalar(0.82 + facetNoise * 0.34);
    return col;
  });
}

/**
 * Tall swept-back jagged crystalline sea-serpent dorsal fin blade
 * transitioning from armored slate-teal base to glowing electric-cyan razor tips.
 */
export function buildSerpentDorsalFinGeo(): THREE.BufferGeometry {
  // Sculpted double-spined swept fin blade (main tall swept blade + smaller secondary barb)
  const mainBlade = new THREE.ConeGeometry(0.32, 1.55, 4, 2);
  const mPos = mainBlade.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < mPos.count; i++) {
    const x = mPos.getX(i) * 0.36; // razor thin laterally
    const y = mPos.getY(i) + 0.65;
    const t = THREE.MathUtils.clamp(y / 1.45, 0, 1);
    // Sweep backward gracefully along -Z as the fin rises
    const z = mPos.getZ(i) * (1.25 - t * 0.45) - t * t * 0.85;
    mPos.setXYZ(i, x, y, z);
  }

  const barb = new THREE.ConeGeometry(0.22, 0.92, 4, 1);
  const bPos = barb.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i) * 0.34;
    const y = bPos.getY(i) + 0.4;
    const t = THREE.MathUtils.clamp(y / 0.9, 0, 1);
    const z = bPos.getZ(i) * 0.95 - 0.58 - t * 0.55;
    bPos.setXYZ(i, x, y, z);
  }

  const merged = mergeNonIndexed([mainBlade, barb]);
  mainBlade.dispose();
  barb.dispose();

  const cBase = new THREE.Color(0x1f5368);
  const cMid = new THREE.Color(0x37a8ab);
  const cTip = new THREE.Color(0x88ffff);

  return bakeFacetedVertexColors(merged, (_x, y, _z, facetNoise) => {
    const t = THREE.MathUtils.clamp(y / 1.42, 0, 1);
    const col = new THREE.Color();
    if (t < 0.55) {
      col.lerpColors(cBase, cMid, t / 0.55);
    } else {
      col.lerpColors(cMid, cTip, (t - 0.55) / 0.45);
    }
    col.multiplyScalar(0.84 + facetNoise * 0.28);
    return col;
  });
}

/**
 * Glowing electric-cyan Norse diamond rune + angular side-line glyph pair
 * placed symmetrically along both flanks of every body coil.
 */
export function buildSerpentFlankRuneGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    // Central angular Norse diamond frame on the flank
    const diamond = new THREE.OctahedronGeometry(0.24, 0);
    diamond.scale(0.18, 0.85, 1.15);
    diamond.translate(side * 0.96, 0.04, 0);
    parts.push(diamond);

    // Forward & aft lightning-angular rune connector bars
    const barF = new THREE.BoxGeometry(0.08, 0.1, 0.72);
    barF.rotateX(0.28 * side);
    barF.translate(side * 0.95, 0.12, 0.56);
    parts.push(barF);

    const barB = new THREE.BoxGeometry(0.08, 0.1, 0.72);
    barB.rotateX(-0.26 * side);
    barB.translate(side * 0.95, -0.06, -0.56);
    parts.push(barB);
  }
  const merged = mergeNonIndexed(parts);
  for (const p of parts) p.dispose();
  return merged;
}

/**
 * Curved multi-segment faceted dragon horn sweeping backward and slightly upward.
 */
function buildCurvedHornGeo(side: -1 | 1, length: number, baseRadius: number): THREE.BufferGeometry {
  const raw = new THREE.ConeGeometry(baseRadius, length, 5, 4);
  const pos = raw.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i) + length * 0.5; // 0 at base, length at tip
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp(y / length, 0, 1);
    // Sweep backward (-Z), flare slightly outward (side * X), then hook gracefully upward at tip
    const nx = x + side * (t * 0.52 - t * t * 0.18);
    const ny = y * 0.62 + Math.pow(t, 2.2) * 0.58;
    const nz = z - t * length * 0.88;
    pos.setXYZ(i, nx, ny, nz);
  }

  const cBase = new THREE.Color(0x285161);
  const cMid = new THREE.Color(0x568d94);
  const cTip = new THREE.Color(0x9bf8ff);

  return bakeFacetedVertexColors(raw, (_x, y, _z, facetNoise) => {
    const t = THREE.MathUtils.clamp(y / (length * 0.95), 0, 1);
    const col = new THREE.Color();
    if (t < 0.6) {
      col.lerpColors(cBase, cMid, t / 0.6);
    } else {
      col.lerpColors(cMid, cTip, (t - 0.6) / 0.4);
    }
    col.multiplyScalar(0.84 + facetNoise * 0.28);
    return col;
  });
}

export interface JormungandHeadParts {
  headGroup: THREE.Group;
  lowerJawGroup: THREE.Group;
  eyeMat: THREE.MeshBasicMaterial;
  mawGlowMat: THREE.MeshBasicMaterial;
  runeMat: THREE.MeshBasicMaterial;
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
  };
}

/**
 * Builds the complete low-poly stylized crystalline Jörmungandr head:
 *  - Armored faceted skull, heavy brow plates, angular snout, cheek fin-frills
 *  - Curved twin swept horns + glowing forehead Norse rune diamond
 *  - Fierce glowing electric-cyan eyes + ivory fangs (upper & lower)
 *  - Hinged lower jaw with chin spikes & glowing electric-cyan throat/maw core
 */
export function buildJormungandHead(): JormungandHeadParts {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const headGroup = new THREE.Group();

  const armorMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.34,
    metalness: 0.22,
    flatShading: true,
  });
  materials.push(armorMat);

  const fangMat = new THREE.MeshStandardMaterial({
    color: 0xf4f0dc,
    emissive: 0x3b484a,
    emissiveIntensity: 0.25,
    roughness: 0.32,
    metalness: 0.08,
    flatShading: true,
  });
  materials.push(fangMat);

  const eyeMat = new THREE.MeshBasicMaterial({
    color: 0xa6ffff,
  });
  materials.push(eyeMat);

  const runeMat = new THREE.MeshBasicMaterial({
    color: 0x5ef8ff,
  });
  materials.push(runeMat);

  const mawGlowMat = new THREE.MeshBasicMaterial({
    color: 0x62faff,
    transparent: true,
    opacity: 0.88,
  });
  materials.push(mawGlowMat);

  const cDarkSlate = new THREE.Color(0x1a4661);
  const cMidTeal = new THREE.Color(0x2e7f83);
  const cBrightJade = new THREE.Color(0x63c0ad);
  const cSeafoam = new THREE.Color(0xa6cbb0);

  // 1. Sculpted faceted upper skull + heavy armored brow + tapered dragon snout
  const upperParts: THREE.BufferGeometry[] = [];

  const cranium = new THREE.DodecahedronGeometry(1.18, 0);
  cranium.scale(1.02, 0.84, 1.38);
  cranium.translate(0, 0.22, -0.1);
  upperParts.push(cranium);

  // Angular faceted snout extending toward +Z
  const snout = new THREE.CylinderGeometry(0.56, 0.92, 1.85, 6, 2);
  snout.rotateX(Math.PI / 2);
  snout.scale(1.02, 0.68, 1.0);
  snout.translate(0, 0.18, 1.25);
  upperParts.push(snout);

  // Flared nostril bridge tip
  const noseTip = new THREE.DodecahedronGeometry(0.52, 0);
  noseTip.scale(1.15, 0.62, 0.85);
  noseTip.translate(0, 0.16, 2.08);
  upperParts.push(noseTip);

  // Heavy angry angled brow ridges over both eyes
  for (const side of [-1, 1]) {
    const brow = new THREE.ConeGeometry(0.32, 1.25, 4);
    brow.rotateX(Math.PI / 2 - 0.18);
    brow.rotateZ(side * 0.24);
    brow.translate(side * 0.64, 0.54, 0.68);
    upperParts.push(brow);

    // Swept jagged cheek fin-frills flaring off the rear jaw
    for (let f = 0; f < 3; f++) {
      const frill = new THREE.ConeGeometry(0.24 - f * 0.04, 1.25 - f * 0.18, 4);
      frill.rotateX(-Math.PI / 2 + 0.22 - f * 0.14);
      frill.rotateZ(side * (0.62 + f * 0.18));
      frill.translate(side * (0.95 + f * 0.08), 0.18 - f * 0.22, -0.58 - f * 0.24);
      upperParts.push(frill);
    }
  }

  // Crown ridge spikes running back over the head into the neck crest
  for (let c = 0; c < 3; c++) {
    const crownSpike = new THREE.ConeGeometry(0.24 - c * 0.03, 1.15 + c * 0.15, 4);
    crownSpike.rotateX(-0.72 - c * 0.1);
    crownSpike.scale(0.48, 1.0, 1.0);
    crownSpike.translate(0, 0.88 + c * 0.04, -0.25 - c * 0.55);
    upperParts.push(crownSpike);
  }

  const upperSkullRaw = mergeNonIndexed(upperParts);
  for (const p of upperParts) p.dispose();
  const upperSkullGeo = bakeFacetedVertexColors(
    upperSkullRaw,
    (x, y, z, facetNoise) => {
      const col = new THREE.Color();
      if (z > 1.25 && y > 0.0) {
        // Brighter crystalline jade-mint snout plates
        col.lerpColors(cMidTeal, cBrightJade, THREE.MathUtils.clamp((z - 1.1) / 1.2, 0.2, 1));
      } else if (Math.abs(x) > 0.88 && z < -0.3) {
        // Brighter cyan-jade cheek frill tips
        col.lerpColors(cMidTeal, cBrightJade, 0.72);
      } else if (y > 0.52) {
        col.lerpColors(cDarkSlate, cMidTeal, 0.45 + facetNoise * 0.35);
      } else {
        col.lerpColors(cDarkSlate, cMidTeal, 0.65);
      }
      col.multiplyScalar(0.84 + facetNoise * 0.32);
      return col;
    },
  );
  geometries.push(upperSkullGeo);
  headGroup.add(new THREE.Mesh(upperSkullGeo, armorMat));

  // 2. Curved swept-back twin dragon horns (main + secondary inner brow horns)
  for (const side of [-1, 1] as const) {
    const mainHornGeo = buildCurvedHornGeo(side, 2.35, 0.28);
    geometries.push(mainHornGeo);
    const mainHorn = new THREE.Mesh(mainHornGeo, armorMat);
    mainHorn.position.set(side * 0.58, 0.62, -0.32);
    headGroup.add(mainHorn);

    const subHornGeo = buildCurvedHornGeo(side, 1.25, 0.16);
    geometries.push(subHornGeo);
    const subHorn = new THREE.Mesh(subHornGeo, armorMat);
    subHorn.position.set(side * 0.32, 0.78, 0.12);
    headGroup.add(subHorn);
  }

  // 3. Glowing electric-cyan forehead Norse rune diamond
  const foreheadRuneGeo = new THREE.OctahedronGeometry(0.24, 0);
  foreheadRuneGeo.scale(0.82, 0.32, 1.15);
  geometries.push(foreheadRuneGeo);
  const foreheadRune = new THREE.Mesh(foreheadRuneGeo, runeMat);
  foreheadRune.position.set(0, 0.66, 0.74);
  foreheadRune.rotation.x = 0.25;
  headGroup.add(foreheadRune);

  // 4. Fierce glowing electric-cyan draconic eyes
  const eyeGeo = new THREE.OctahedronGeometry(0.2, 0);
  eyeGeo.scale(0.65, 0.48, 1.35);
  geometries.push(eyeGeo);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.68, 0.32, 0.78);
    eye.rotation.set(0.08, side * 0.28, side * -0.22);
    headGroup.add(eye);
  }

  // 5. Upper ivory fangs (2 prominent front fangs + 6 serrated side teeth)
  const fangGeo = new THREE.ConeGeometry(0.095, 0.56, 4);
  fangGeo.rotateX(Math.PI);
  geometries.push(fangGeo);
  const smallToothGeo = new THREE.ConeGeometry(0.065, 0.34, 4);
  smallToothGeo.rotateX(Math.PI);
  geometries.push(smallToothGeo);

  for (const side of [-1, 1]) {
    const bigFang = new THREE.Mesh(fangGeo, fangMat);
    bigFang.position.set(side * 0.42, -0.14, 1.88);
    bigFang.rotation.x = -0.12;
    headGroup.add(bigFang);

    for (let tIdx = 0; tIdx < 3; tIdx++) {
      const tooth = new THREE.Mesh(smallToothGeo, fangMat);
      tooth.position.set(side * (0.48 + tIdx * 0.04), -0.08, 1.48 - tIdx * 0.32);
      headGroup.add(tooth);
    }
  }

  // 6. Glowing electric-cyan throat / mouth core (lights up inside roaring jaws!)
  const mawCoreGeo = new THREE.SphereGeometry(0.54, 8, 6);
  mawCoreGeo.scale(0.88, 0.72, 1.45);
  geometries.push(mawCoreGeo);
  const mawCore = new THREE.Mesh(mawCoreGeo, mawGlowMat);
  mawCore.position.set(0, -0.14, 0.85);
  headGroup.add(mawCore);

  // 7. Hinged faceted Lower Jaw with seafoam chin plates, chin spikes & lower fangs
  const lowerJawGroup = new THREE.Group();
  lowerJawGroup.position.set(0, -0.26, 0.12);

  const jawParts: THREE.BufferGeometry[] = [];
  const jawMain = new THREE.CylinderGeometry(0.46, 0.74, 1.85, 6, 1);
  jawMain.rotateX(Math.PI / 2);
  jawMain.scale(0.95, 0.42, 1.0);
  jawMain.translate(0, -0.06, 0.96);
  jawParts.push(jawMain);

  // Armored chin barb spikes beneath jaw tip
  for (let s = 0; s < 3; s++) {
    const chinSpike = new THREE.ConeGeometry(0.14, 0.46 - s * 0.06, 4);
    chinSpike.rotateX(Math.PI + 0.32);
    chinSpike.translate((s - 1) * 0.22, -0.24, 1.62 - Math.abs(s - 1) * 0.24);
    jawParts.push(chinSpike);
  }

  const jawRaw = mergeNonIndexed(jawParts);
  for (const p of jawParts) p.dispose();
  const lowerJawGeo = bakeFacetedVertexColors(jawRaw, (_x, y, _z, facetNoise) => {
    const col = new THREE.Color();
    col.lerpColors(cMidTeal, cSeafoam, y < -0.14 ? 0.65 : 0.25);
    col.multiplyScalar(0.84 + facetNoise * 0.3);
    return col;
  });
  geometries.push(lowerJawGeo);
  lowerJawGroup.add(new THREE.Mesh(lowerJawGeo, armorMat));

  // Lower upward-pointing fangs + glowing cyan tongue inside jaw
  const lowerFangGeo = new THREE.ConeGeometry(0.085, 0.46, 4);
  geometries.push(lowerFangGeo);
  const lowerToothGeo = new THREE.ConeGeometry(0.055, 0.28, 4);
  geometries.push(lowerToothGeo);

  for (const side of [-1, 1]) {
    const fang = new THREE.Mesh(lowerFangGeo, fangMat);
    fang.position.set(side * 0.34, 0.18, 1.68);
    fang.rotation.x = 0.14;
    lowerJawGroup.add(fang);

    for (let tIdx = 0; tIdx < 3; tIdx++) {
      const tooth = new THREE.Mesh(lowerToothGeo, fangMat);
      tooth.position.set(side * (0.4 + tIdx * 0.04), 0.12, 1.32 - tIdx * 0.28);
      lowerJawGroup.add(tooth);
    }
  }

  const tongueGeo = new THREE.BoxGeometry(0.42, 0.12, 1.25);
  geometries.push(tongueGeo);
  const tongue = new THREE.Mesh(tongueGeo, mawGlowMat);
  tongue.position.set(0, 0.08, 0.95);
  lowerJawGroup.add(tongue);

  headGroup.add(lowerJawGroup);

  return {
    headGroup,
    lowerJawGroup,
    eyeMat,
    mawGlowMat,
    runeMat,
    disposables: {
      geometries,
      materials,
    },
  };
}
