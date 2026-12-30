import * as THREE from 'three';

/**
 * Shared procedural 3D Crow / Raven geometry builder used across both the
 * spherical planet (RoundWorldEngine) and flat RTS world (ambientProps).
 *
 * Coordinate convention:
 *  - Forward (beak): +Z
 *  - Up (back/crown): +Y
 *  - Right / Left: +X (side = 1) / -X (side = -1)
 *  - Wing pivot at x = 0 so local Z rotation drives natural flapping & folding.
 *
 * Every sub-part is built as a closed, volumetric 3D solid with consistent
 * outward triangle winding on both left and right sides and per-vertex corvid
 * plumage colors (deep obsidian underside -> satin charcoal -> iridescent
 * midnight blue-violet dorsal sheen).
 */

const C_BELLY = new THREE.Color('#090b10');
const C_BODY = new THREE.Color('#141822');
const C_SHEEN = new THREE.Color('#28354e');
const C_CROWN = new THREE.Color('#31415f');
const C_FEATHER_DARK = new THREE.Color('#0d1018');
const C_FEATHER_TIP = new THREE.Color('#1d2536');
const C_BEAK_BASE = new THREE.Color('#181c24');
const C_BEAK_RIDGE = new THREE.Color('#343c4b');
const C_BEAK_TIP = new THREE.Color('#0c0f15');
const C_EYE_RING = new THREE.Color('#5a4e3a');
const C_EYE_PUPIL = new THREE.Color('#07080b');
const C_LEG = new THREE.Color('#202530');

function paintVerticalGradient(
  geo: THREE.BufferGeometry,
  bottomColor: THREE.Color,
  topColor: THREE.Color,
  minY: number,
  maxY: number,
): THREE.BufferGeometry {
  const nonIdx = geo.index ? geo.toNonIndexed() : geo;
  if (nonIdx !== geo) geo.dispose();

  const pos = nonIdx.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const span = Math.max(1e-5, maxY - minY);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp((pos.getY(i) - minY) / span, 0, 1);
    c.copy(bottomColor).lerp(topColor, t);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  nonIdx.computeVertexNormals();
  return nonIdx;
}

function paintSolid(
  geo: THREE.BufferGeometry,
  color: THREE.Color,
): THREE.BufferGeometry {
  return paintVerticalGradient(geo, color, color, 0, 1);
}

function mergePaintedParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  for (const p of parts) {
    totalVerts += p.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);

  let offset = 0;
  for (const p of parts) {
    const pos = p.attributes.position as THREE.BufferAttribute;
    const norm = p.attributes.normal as THREE.BufferAttribute;
    const col = p.attributes.color as THREE.BufferAttribute;
    const count = pos.count;

    positions.set(pos.array as Float32Array, offset * 3);
    normals.set(norm.array as Float32Array, offset * 3);
    colors.set(col.array as Float32Array, offset * 3);
    offset += count;
    p.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Builds a closed, volumetric 3D feather blade (diamond/lenticular cross-section
 * with real thickness and tapered tip) extending along +Z or a custom axis.
 */
function create3DFeatherBlade(
  length: number,
  width: number,
  thickness: number,
): THREE.BufferGeometry {
  // 4-sided tapered spindle built from two merged 4-sided cones (base -> mid -> tip),
  // flattened into a sleek volumetric feather airfoil.
  const baseLen = length * 0.28;
  const tipLen = length * 0.72;

  const baseCone = new THREE.ConeGeometry(0.5, baseLen, 4, 1, false);
  baseCone.rotateY(Math.PI / 4);
  baseCone.scale(width, 1, thickness);
  baseCone.rotateX(-Math.PI / 2); // point base tip toward -Z (root)
  baseCone.translate(0, 0, baseLen * 0.5);

  const tipCone = new THREE.ConeGeometry(0.5, tipLen, 4, 1, false);
  tipCone.rotateY(Math.PI / 4);
  tipCone.scale(width, 1, thickness);
  tipCone.rotateX(Math.PI / 2); // point tip toward +Z
  tipCone.translate(0, 0, baseLen + tipLen * 0.5);

  const parts = [
    paintVerticalGradient(baseCone, C_FEATHER_DARK, C_BODY, -thickness * 0.5, thickness * 0.5),
    paintVerticalGradient(tipCone, C_FEATHER_DARK, C_FEATHER_TIP, -thickness * 0.5, thickness * 0.5),
  ];
  return mergePaintedParts(parts);
}

/**
 * Creates a closed, multi-rib cambered 3D airfoil section between two wing cross-sections
 * so left & right wing panels are solid 3D volumes with true outward normals (never flat sheets).
 */
function createAirfoilSegment(
  side: 1 | -1,
  x0: number,
  y0: number,
  zLead0: number,
  zTrail0: number,
  thick0: number,
  camber0: number,
  x1: number,
  y1: number,
  zLead1: number,
  zTrail1: number,
  thick1: number,
  camber1: number,
): THREE.BufferGeometry {
  // 6-point closed airfoil cross-section around the chord:
  // 0: leading edge, 1: upper-front, 2: upper-rear, 3: trailing edge, 4: lower-rear, 5: lower-front
  const makeProfile = (
    x: number,
    y: number,
    zLead: number,
    zTrail: number,
    thick: number,
    camber: number,
  ): Array<[number, number, number]> => {
    const zF = THREE.MathUtils.lerp(zLead, zTrail, 0.30);
    const zR = THREE.MathUtils.lerp(zLead, zTrail, 0.68);
    return [
      [x, y, zLead],
      [x, y + thick * 0.62 + camber, zF],
      [x, y + thick * 0.34 + camber * 0.7, zR],
      [x, y - thick * 0.06, zTrail],
      [x, y - thick * 0.24 + camber * 0.25, zR],
      [x, y - thick * 0.38, zF],
    ];
  };

  const p0 = makeProfile(x0 * side, y0, zLead0, zTrail0, thick0, camber0);
  const p1 = makeProfile(x1 * side, y1, zLead1, zTrail1, thick1, camber1);

  const verts: number[] = [];
  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
  ) => {
    if (side === 1) {
      verts.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    } else {
      // Reverse winding for mirrored -X wing so all normals point cleanly outward
      verts.push(a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2]);
    }
  };

  const n = p0.length;
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    // Outward quad wrapping around airfoil perimeter
    pushTri(p0[i], p1[i], p1[next]);
    pushTri(p0[i], p1[next], p0[next]);
  }

  // Cap root (x0) and tip (x1) so the airfoil is a fully closed 3D volume
  const c0: [number, number, number] = [
    x0 * side,
    y0 + camber0 * 0.2,
    (zLead0 + zTrail0) * 0.5,
  ];
  const c1: [number, number, number] = [
    x1 * side,
    y1 + camber1 * 0.2,
    (zLead1 + zTrail1) * 0.5,
  ];
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    pushTri(c0, p0[next], p0[i]);
    pushTri(c1, p1[i], p1[next]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  const minY = Math.min(y0 - thick0, y1 - thick1);
  const maxY = Math.max(y0 + thick0 + camber0, y1 + thick1 + camber1);
  return paintVerticalGradient(geo, C_FEATHER_DARK, C_SHEEN, minY, maxY);
}

/**
 * Builds a rich, sculpted 3D Crow / Raven body facing +Z (up +Y):
 * contoured chest/back lathe torso, feathered neck & throat ruff, sculpted head,
 * expressive 3D eyes, curved 2-part beak, shoulder coverts, 5-feather layered
 * fanned 3D tail, and tucked 3D legs & talons.
 */
export function create3DCrowBodyGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 1. Sculpted avian torso (LatheGeometry along Z: rounded chest -> sleek tapered rump)
  const torsoProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -0.40),
    new THREE.Vector2(0.068, -0.34),
    new THREE.Vector2(0.118, -0.22),
    new THREE.Vector2(0.162, -0.06),
    new THREE.Vector2(0.178, 0.10),
    new THREE.Vector2(0.155, 0.23),
    new THREE.Vector2(0.105, 0.31),
    new THREE.Vector2(0.001, 0.35),
  ];
  const torso = new THREE.LatheGeometry(torsoProfile, 12);
  torso.rotateX(Math.PI / 2); // align lathe Y axis along +Z forward
  torso.scale(0.96, 0.86, 1.0);
  torso.translate(0, 0.0, -0.02);
  parts.push(paintVerticalGradient(torso, C_BELLY, C_SHEEN, -0.16, 0.16));

  // 2. Upper back mantle / shoulder saddle for smooth wing-root blending
  const mantle = new THREE.SphereGeometry(0.145, 9, 7);
  mantle.scale(1.18, 0.52, 1.45);
  mantle.translate(0, 0.095, 0.03);
  parts.push(paintVerticalGradient(mantle, C_BODY, C_CROWN, 0.02, 0.18));

  // 3. Feathered neck & puffed corvid throat hackles
  const neck = new THREE.CylinderGeometry(0.088, 0.125, 0.22, 9);
  neck.rotateX(Math.PI * 0.31);
  neck.translate(0, 0.095, 0.245);
  parts.push(paintVerticalGradient(neck, C_BODY, C_SHEEN, -0.02, 0.20));

  const throatRuff = new THREE.ConeGeometry(0.095, 0.16, 7);
  throatRuff.rotateX(-Math.PI * 0.62);
  throatRuff.translate(0, 0.015, 0.28);
  parts.push(paintVerticalGradient(throatRuff, C_BELLY, C_BODY, -0.08, 0.10));

  // 4. Sculpted raven cranium (slightly elongated with brow ridge)
  const head = new THREE.SphereGeometry(0.122, 10, 8);
  head.scale(0.88, 0.86, 1.18);
  head.translate(0, 0.155, 0.365);
  parts.push(paintVerticalGradient(head, C_BODY, C_CROWN, 0.06, 0.26));

  // 5. Expressive 3D eyes (subtle warm-slate rim + glossy dark pupil)
  for (const sx of [-1, 1] as const) {
    const eyeRim = new THREE.SphereGeometry(0.027, 7, 6);
    eyeRim.translate(sx * 0.092, 0.178, 0.415);
    parts.push(paintSolid(eyeRim, C_EYE_RING));

    const pupil = new THREE.SphereGeometry(0.020, 6, 5);
    pupil.translate(sx * 0.103, 0.180, 0.425);
    parts.push(paintSolid(pupil, C_EYE_PUPIL));
  }

  // 6. Heavy sculpted 2-part curved corvid beak (upper arched mandible + lower mandible)
  const upperBeakBase = new THREE.ConeGeometry(0.052, 0.17, 6);
  upperBeakBase.scale(0.76, 1.0, 1.05);
  upperBeakBase.rotateX(Math.PI * 0.50);
  upperBeakBase.translate(0, 0.148, 0.515);
  parts.push(paintVerticalGradient(upperBeakBase, C_BEAK_BASE, C_BEAK_RIDGE, 0.10, 0.20));

  const upperBeakTip = new THREE.ConeGeometry(0.032, 0.12, 5);
  upperBeakTip.scale(0.72, 1.0, 0.95);
  upperBeakTip.rotateX(Math.PI * 0.59); // subtle downward raven hook
  upperBeakTip.translate(0, 0.125, 0.605);
  parts.push(paintVerticalGradient(upperBeakTip, C_BEAK_TIP, C_BEAK_BASE, 0.08, 0.16));

  const lowerBeak = new THREE.ConeGeometry(0.036, 0.17, 5);
  lowerBeak.scale(0.72, 1.0, 0.78);
  lowerBeak.rotateX(Math.PI * 0.47);
  lowerBeak.translate(0, 0.108, 0.525);
  parts.push(paintSolid(lowerBeak, C_BEAK_TIP));

  // 7. Layered 5-feather 3D fanned wedge tail (center feather longest, like a real raven/crow)
  const tailSpecs: Array<{ yaw: number; len: number; width: number; yOff: number }> = [
    { yaw: -0.34, len: 0.34, width: 0.088, yOff: -0.012 },
    { yaw: -0.17, len: 0.40, width: 0.095, yOff: -0.005 },
    { yaw: 0.0, len: 0.44, width: 0.102, yOff: 0.002 },
    { yaw: 0.17, len: 0.40, width: 0.095, yOff: -0.005 },
    { yaw: 0.34, len: 0.34, width: 0.088, yOff: -0.012 },
  ];
  for (const ts of tailSpecs) {
    const f = create3DFeatherBlade(ts.len, ts.width, 0.022);
    f.rotateX(Math.PI + 0.09); // point backward (-Z) with slight downward pitch
    f.rotateY(ts.yaw);
    f.translate(Math.sin(ts.yaw) * 0.05, 0.01 + ts.yOff, -0.31);
    parts.push(f);
  }

  // 8. Tucked 3D legs & splayed talons beneath the belly
  for (const sx of [-1, 1] as const) {
    // Feathered upper thigh
    const thigh = new THREE.ConeGeometry(0.044, 0.11, 6);
    thigh.rotateX(Math.PI);
    thigh.translate(sx * 0.072, -0.115, -0.04);
    parts.push(paintSolid(thigh, C_BELLY));

    // Slender dark tarsus
    const tarsus = new THREE.CylinderGeometry(0.014, 0.012, 0.135, 5);
    tarsus.rotateX(-0.24);
    tarsus.translate(sx * 0.072, -0.19, -0.06);
    parts.push(paintSolid(tarsus, C_LEG));

    // 3 forward toes + 1 rear talon
    for (const toeAng of [-0.38, 0.0, 0.38]) {
      const toe = new THREE.CylinderGeometry(0.008, 0.005, 0.082, 4);
      toe.rotateX(Math.PI / 2 + 0.14);
      toe.rotateY(toeAng);
      toe.translate(
        sx * 0.072 + Math.sin(toeAng) * 0.036,
        -0.252,
        -0.04 + Math.cos(toeAng) * 0.036,
      );
      parts.push(paintSolid(toe, C_LEG));
    }
    const hallux = new THREE.CylinderGeometry(0.008, 0.005, 0.058, 4);
    hallux.rotateX(-Math.PI / 2 - 0.1);
    hallux.translate(sx * 0.072, -0.25, -0.105);
    parts.push(paintSolid(hallux, C_LEG));
  }

  return mergePaintedParts(parts);
}

/**
 * Builds a volumetric, cambered 3D feathered crow wing pivoted at the shoulder
 * (x = 0) so local Z rotation drives smooth wingbeats, outstretched glides,
 * and neatly folded perched wings.
 *
 * @param side 1 for right wing (+X), -1 for left wing (-X)
 */
export function create3DCrowWingGeometry(side: 1 | -1): THREE.BufferGeometry {
  const s = side;
  const parts: THREE.BufferGeometry[] = [];

  // 1. Inner wing cambered 3D airfoil (shoulder x = 0.02 -> elbow/wrist x = 0.46)
  parts.push(
    createAirfoilSegment(
      s,
      0.02, 0.045, 0.175, -0.195, 0.072, 0.026,
      0.46, 0.078, 0.135, -0.205, 0.054, 0.024,
    ),
  );

  // 2. Outer hand-wing cambered 3D airfoil (wrist x = 0.46 -> outer blade x = 0.84)
  parts.push(
    createAirfoilSegment(
      s,
      0.46, 0.078, 0.135, -0.205, 0.054, 0.024,
      0.84, 0.032, 0.015, -0.165, 0.032, 0.012,
    ),
  );

  // 3. Sculpted shoulder & upper covert plumage ridge for crisp directional highlight
  const shoulderCap = new THREE.SphereGeometry(0.115, 7, 5);
  shoulderCap.scale(1.65, 0.42, 1.35);
  shoulderCap.translate(s * 0.19, 0.072, 0.02);
  parts.push(paintVerticalGradient(shoulderCap, C_BODY, C_CROWN, 0.02, 0.13));

  // 4. 5 splayed 3D primary flight feathers ("fingers") fanning from the wingtip
  const primarySpecs: Array<{
    x: number;
    y: number;
    z: number;
    len: number;
    width: number;
    yaw: number;
    pitch: number;
  }> = [
    { x: 0.72, y: 0.044, z: 0.01, len: 0.44, width: 0.064, yaw: 0.14, pitch: -0.04 },
    { x: 0.70, y: 0.038, z: -0.035, len: 0.46, width: 0.068, yaw: 0.30, pitch: -0.05 },
    { x: 0.67, y: 0.032, z: -0.08, len: 0.43, width: 0.068, yaw: 0.48, pitch: -0.06 },
    { x: 0.63, y: 0.026, z: -0.12, len: 0.38, width: 0.066, yaw: 0.66, pitch: -0.06 },
    { x: 0.57, y: 0.022, z: -0.155, len: 0.32, width: 0.066, yaw: 0.85, pitch: -0.05 },
  ];

  for (const ps of primarySpecs) {
    const feather = create3DFeatherBlade(ps.len, ps.width, 0.018);
    // Align feather along outward wing axis (+X for right wing, -X for left wing)
    feather.rotateY(s * (Math.PI / 2 - ps.yaw));
    feather.rotateZ(s * ps.pitch);
    feather.translate(s * ps.x, ps.y, ps.z);
    parts.push(feather);
  }

  // 5. 4 overlapping 3D secondary trailing feathers along the inner wing edge
  const secondarySpecs: Array<{ x: number; len: number; yaw: number }> = [
    { x: 0.14, len: 0.22, yaw: 0.08 },
    { x: 0.26, len: 0.25, yaw: 0.14 },
    { x: 0.38, len: 0.26, yaw: 0.22 },
    { x: 0.50, len: 0.25, yaw: 0.34 },
  ];

  for (const ss of secondarySpecs) {
    const sec = create3DFeatherBlade(ss.len, 0.078, 0.017);
    sec.rotateX(Math.PI + 0.05); // point backward (-Z)
    sec.rotateY(s * ss.yaw);
    sec.translate(s * ss.x, 0.036, -0.14);
    parts.push(sec);
  }

  return mergePaintedParts(parts);
}
