import * as THREE from 'three';

/**
 * Articulated 3D Elder Dragon model (Shamans Rift MOBA boss):
 *  - Procedural deep-emerald scale texture with bone horns/claws and a pale
 *    segmented belly
 *  - Long serpentine neck curve into a horned, fanged head with glowing
 *    teal eyes and an incandescent maw
 *  - Bat-like membrane wings on articulated finger bones, dorsal ice-spike
 *    ridge, four clawed legs, and a long tapering tail with a spade tip
 *  - Built facing +Z, roughly 7 world units long at scale 1
 */

export interface ElderDragon3DModel {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  neckGroup: THREE.Group;
  headGroup: THREE.Group;
  leftWingGroup: THREE.Group;
  rightWingGroup: THREE.Group;
  tailGroup: THREE.Group;
  legGroups: THREE.Group[];
  dispose: () => void;
}

function createScaleTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0d2f28';
  ctx.fillRect(0, 0, size, size);

  const shades = ['#17503f', '#1d5f4a', '#2a7a5e', '#123f36', '#216b53'];
  const scaleR = 22;
  let row = 0;
  for (let y = -scaleR; y < size + scaleR; y += scaleR * 0.72, row++) {
    const offset = row % 2 === 0 ? 0 : scaleR;
    for (let x = -scaleR + offset; x < size + scaleR; x += scaleR * 1.55) {
      const shade = shades[Math.abs(Math.round(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453)) % shades.length];
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.arc(x, y, scaleR, Math.PI * 0.08, Math.PI * 0.92);
      ctx.lineTo(x - scaleR, y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(4, 18, 15, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // Pale rim highlight along the lower scale edge
      ctx.strokeStyle = 'rgba(148, 233, 205, 0.28)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x, y, scaleR - 2.5, Math.PI * 0.25, Math.PI * 0.75);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createWingMembraneGeometry(side: -1 | 1): THREE.BufferGeometry {
  // Fan of membrane panels from the shoulder out along the finger bones,
  // with a scalloped trailing edge.
  const pts: Array<[number, number, number]> = [
    [0, 0, 0.25],
    [side * 1.7, 0.55, 0.45],
    [side * 3.4, 0.95, 0.15],
    [side * 4.7, 1.05, -0.7],
    [side * 4.15, 0.45, -1.9],
    [side * 3.1, 0.05, -2.7],
    [side * 1.9, -0.25, -3.05],
    [side * 0.85, -0.2, -2.55],
    [side * 0.25, -0.1, -1.5],
  ];
  const positions: number[] = [];
  for (let i = 1; i < pts.length - 1; i++) {
    positions.push(...pts[0], ...pts[i], ...pts[i + 1]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function boneBetween(
  from: THREE.Vector3,
  to: THREE.Vector3,
  radius: number,
  mat: THREE.Material,
  radialSegments = 7,
): THREE.Mesh {
  const dir = to.clone().sub(from);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.75, radius, len, radialSegments), mat);
  mesh.position.copy(from).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

export function createElderDragon3DModel(scale = 1.0): ElderDragon3DModel {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const addGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const root = new THREE.Group();
  root.scale.setScalar(scale);
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const scaleMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: createScaleTexture(),
      emissive: 0x063f38,
      emissiveIntensity: 0.35,
      roughness: 0.68,
      metalness: 0.12,
      flatShading: true,
    }),
  );
  const bellyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb9c8a3, roughness: 0.85, flatShading: true }),
  );
  const hornMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd8c9a3, roughness: 0.55, flatShading: true }),
  );
  const membraneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x14532d,
      emissive: 0x0a3d33,
      emissiveIntensity: 0.5,
      roughness: 0.9,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    }),
  );
  const glowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x5eead4 }));
  const mawMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x99f6e4 }));
  const fangMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf3ead2, roughness: 0.35, flatShading: true }),
  );

  // =========================================================================
  // 1. TORSO — elongated scaled barrel with pale segmented belly
  // =========================================================================
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 2.35, 0);
  bodyPivot.add(torsoGroup);

  const chest = new THREE.Mesh(addGeo(new THREE.SphereGeometry(1.55, 12, 10)), scaleMat);
  chest.scale.set(0.95, 1.0, 1.25);
  chest.position.set(0, 0.15, 0.85);
  torsoGroup.add(chest);

  const barrel = new THREE.Mesh(addGeo(new THREE.SphereGeometry(1.42, 12, 10)), scaleMat);
  barrel.scale.set(0.92, 0.95, 1.35);
  barrel.position.set(0, 0.05, -0.9);
  torsoGroup.add(barrel);

  const haunchGeo = addGeo(new THREE.SphereGeometry(1.05, 10, 8));
  for (const side of [-1, 1]) {
    const haunch = new THREE.Mesh(haunchGeo, scaleMat);
    haunch.scale.set(0.72, 1.0, 1.25);
    haunch.position.set(side * 1.05, -0.1, -1.85);
    torsoGroup.add(haunch);
  }

  const belly = new THREE.Mesh(addGeo(new THREE.SphereGeometry(1.28, 12, 10)), bellyMat);
  belly.scale.set(0.78, 0.72, 1.85);
  belly.position.set(0, -0.62, -0.25);
  torsoGroup.add(belly);

  // Belly segment ridges
  const bellyRibGeo = addGeo(new THREE.TorusGeometry(1.02, 0.07, 6, 14));
  for (let i = 0; i < 5; i++) {
    const rib = new THREE.Mesh(bellyRibGeo, bellyMat);
    rib.scale.set(0.82, 0.78, 1);
    rib.position.set(0, -0.42, 1.15 - i * 0.72);
    torsoGroup.add(rib);
  }

  // Dorsal spike ridge along the spine
  const spikeGeo = addGeo(new THREE.ConeGeometry(0.2, 0.85, 5));
  for (let i = 0; i < 7; i++) {
    const spike = new THREE.Mesh(spikeGeo, hornMat);
    const t = i / 6;
    spike.position.set(0, 1.45 - Math.abs(t - 0.35) * 0.7, 1.5 - i * 0.62);
    spike.scale.setScalar(1.15 - Math.abs(t - 0.35) * 0.9);
    spike.rotation.x = -0.25;
    torsoGroup.add(spike);
  }

  // =========================================================================
  // 2. LEGS — four clawed limbs
  // =========================================================================
  const legGroups: THREE.Group[] = [];
  const buildLeg = (side: -1 | 1, front: boolean): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 1.05, 1.85, front ? 1.45 : -1.75);

    const upper = new THREE.Mesh(addGeo(new THREE.CapsuleGeometry(0.42, 0.75, 4, 9)), scaleMat);
    upper.position.set(side * 0.18, -0.5, 0);
    upper.rotation.z = side * 0.22;
    leg.add(upper);

    const lower = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.3, 0.38, 1.0, 8)), scaleMat);
    lower.position.set(side * 0.28, -1.35, front ? 0.1 : -0.05);
    leg.add(lower);

    const foot = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.72, 0.34, 0.95)), scaleMat);
    foot.position.set(side * 0.3, -1.85, (front ? 0.12 : -0.05) + 0.25);
    leg.add(foot);

    const clawGeo = addGeo(new THREE.ConeGeometry(0.09, 0.42, 5));
    for (let c = 0; c < 3; c++) {
      const claw = new THREE.Mesh(clawGeo, hornMat);
      claw.position.set(side * 0.3 + (c - 1) * 0.26, -1.9, (front ? 0.12 : -0.05) + 0.85);
      claw.rotation.x = Math.PI / 2.35;
      leg.add(claw);
    }
    return leg;
  };
  for (const [side, front] of [[-1, true], [1, true], [-1, false], [1, false]] as const) {
    const leg = buildLeg(side, front);
    legGroups.push(leg);
    bodyPivot.add(leg);
  }

  // =========================================================================
  // 3. WINGS — membrane fans on finger bones, mounted at the shoulders
  // =========================================================================
  const buildWing = (side: -1 | 1): THREE.Group => {
    const wing = new THREE.Group();
    wing.position.set(side * 0.9, 1.05, 0.75);

    const membrane = new THREE.Mesh(addGeo(createWingMembraneGeometry(side)), membraneMat);
    membrane.castShadow = true;
    wing.add(membrane);

    const shoulder = new THREE.Vector3(0, 0, 0.2);
    const elbow = new THREE.Vector3(side * 1.7, 0.55, 0.45);
    const tip = new THREE.Vector3(side * 4.7, 1.05, -0.7);
    wing.add(boneBetween(shoulder, elbow, 0.2, scaleMat));
    wing.add(boneBetween(elbow, tip, 0.14, scaleMat));
    const fingerEnds: Array<[number, number, number]> = [
      [side * 4.15, 0.45, -1.9],
      [side * 3.1, 0.05, -2.7],
      [side * 1.9, -0.25, -3.05],
    ];
    for (const end of fingerEnds) {
      wing.add(boneBetween(elbow, new THREE.Vector3(...end), 0.07, hornMat, 5));
    }
    const shoulderSpike = new THREE.Mesh(addGeo(new THREE.ConeGeometry(0.16, 0.7, 5)), hornMat);
    shoulderSpike.position.set(side * 0.35, 0.35, 0.3);
    shoulderSpike.rotation.z = side * -0.5;
    wing.add(shoulderSpike);
    return wing;
  };
  const leftWingGroup = buildWing(-1);
  const rightWingGroup = buildWing(1);
  torsoGroup.add(leftWingGroup, rightWingGroup);

  // =========================================================================
  // 4. NECK + HEAD — rising S-curve neck, horned fanged drake skull
  // =========================================================================
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.95, 1.9);
  torsoGroup.add(neckGroup);

  const neckSegs: Array<{ y: number; z: number; r: number }> = [
    { y: 0.35, z: 0.3, r: 0.78 },
    { y: 1.0, z: 0.55, r: 0.66 },
    { y: 1.65, z: 0.85, r: 0.55 },
    { y: 2.25, z: 1.2, r: 0.46 },
  ];
  for (const [i, seg] of neckSegs.entries()) {
    const part = new THREE.Mesh(addGeo(new THREE.SphereGeometry(seg.r, 10, 8)), scaleMat);
    part.scale.set(0.9, 1.05, 1.05);
    part.position.set(0, seg.y, seg.z);
    neckGroup.add(part);
    const throat = new THREE.Mesh(addGeo(new THREE.SphereGeometry(seg.r * 0.72, 9, 7)), bellyMat);
    throat.scale.set(0.75, 1.0, 0.8);
    throat.position.set(0, seg.y - 0.12, seg.z + 0.38);
    neckGroup.add(throat);
    if (i < neckSegs.length) {
      const spike = new THREE.Mesh(spikeGeo, hornMat);
      spike.position.set(0, seg.y + seg.r * 0.85, seg.z - 0.15);
      spike.scale.setScalar(0.75);
      spike.rotation.x = -0.45;
      neckGroup.add(spike);
    }
  }

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.55, 1.55);
  neckGroup.add(headGroup);

  const skull = new THREE.Mesh(addGeo(new THREE.SphereGeometry(0.72, 11, 9)), scaleMat);
  skull.scale.set(0.88, 0.85, 1.05);
  headGroup.add(skull);

  const snout = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.3, 0.52, 1.15, 8)), scaleMat);
  snout.rotation.x = Math.PI / 2;
  snout.scale.set(1.0, 1.0, 0.78);
  snout.position.set(0, -0.08, 0.85);
  headGroup.add(snout);

  const jaw = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.52, 0.18, 1.05)), bellyMat);
  jaw.position.set(0, -0.42, 0.8);
  jaw.rotation.x = 0.16;
  headGroup.add(jaw);

  const maw = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.44, 0.12, 0.85)), mawMat);
  maw.position.set(0, -0.26, 0.85);
  headGroup.add(maw);

  const fangGeo = addGeo(new THREE.ConeGeometry(0.06, 0.3, 5));
  for (const side of [-1, 1]) {
    const upperFang = new THREE.Mesh(fangGeo, fangMat);
    upperFang.rotation.x = Math.PI;
    upperFang.position.set(side * 0.22, -0.22, 1.25);
    headGroup.add(upperFang);
    const lowerFang = new THREE.Mesh(fangGeo, fangMat);
    lowerFang.position.set(side * 0.18, -0.3, 1.18);
    headGroup.add(lowerFang);
  }
  for (let i = 0; i < 3; i++) {
    const tooth = new THREE.Mesh(fangGeo, fangMat);
    tooth.scale.setScalar(0.6);
    tooth.rotation.x = Math.PI;
    tooth.position.set(0, -0.2, 0.95 - i * 0.3);
    headGroup.add(tooth);
  }

  // Swept-back crown horns + cheek horns + frill fins
  const crownHornGeo = addGeo(new THREE.ConeGeometry(0.16, 1.5, 6));
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(crownHornGeo, hornMat);
    horn.position.set(side * 0.42, 0.42, -0.35);
    horn.rotation.set(-1.15, 0, side * -0.35);
    headGroup.add(horn);

    const cheekHorn = new THREE.Mesh(addGeo(new THREE.ConeGeometry(0.11, 0.75, 5)), hornMat);
    cheekHorn.position.set(side * 0.62, -0.05, -0.25);
    cheekHorn.rotation.set(-0.5, 0, side * -1.25);
    headGroup.add(cheekHorn);

    const fin = new THREE.Mesh(addGeo(new THREE.ConeGeometry(0.3, 0.85, 4)), membraneMat);
    fin.scale.set(0.25, 1.0, 0.8);
    fin.position.set(side * 0.66, 0.18, -0.5);
    fin.rotation.z = side * -0.85;
    headGroup.add(fin);

    const browRidge = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.42, 0.14, 0.3)), scaleMat);
    browRidge.position.set(side * 0.32, 0.3, 0.42);
    browRidge.rotation.set(0.2, 0, side * -0.2);
    headGroup.add(browRidge);

    const eye = new THREE.Mesh(addGeo(new THREE.OctahedronGeometry(0.13, 0)), glowMat);
    eye.scale.set(1.25, 0.6, 0.7);
    eye.position.set(side * 0.34, 0.18, 0.5);
    eye.rotation.z = side * -0.2;
    headGroup.add(eye);

    const nostril = new THREE.Mesh(addGeo(new THREE.SphereGeometry(0.07, 6, 5)), glowMat);
    nostril.position.set(side * 0.16, 0.08, 1.38);
    headGroup.add(nostril);
  }
  const crestSpike = new THREE.Mesh(addGeo(new THREE.ConeGeometry(0.14, 0.65, 5)), hornMat);
  crestSpike.position.set(0, 0.62, -0.15);
  crestSpike.rotation.x = -0.4;
  headGroup.add(crestSpike);

  // =========================================================================
  // 5. TAIL — long tapering curve with a spade tip
  // =========================================================================
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.35, -2.5);
  torsoGroup.add(tailGroup);

  let tailPos = new THREE.Vector3(0, 0, 0);
  for (let i = 0; i < 7; i++) {
    const r = 0.78 - i * 0.09;
    const seg = new THREE.Mesh(addGeo(new THREE.SphereGeometry(r, 10, 8)), scaleMat);
    seg.scale.set(0.9, 0.85, 1.25);
    tailPos = new THREE.Vector3(Math.sin(i * 0.55) * 0.35, -i * 0.16, -i * 0.85);
    seg.position.copy(tailPos);
    tailGroup.add(seg);
    if (i > 0 && i < 5) {
      const spike = new THREE.Mesh(spikeGeo, hornMat);
      spike.scale.setScalar(0.8 - i * 0.08);
      spike.position.set(tailPos.x, tailPos.y + r * 0.85, tailPos.z);
      spike.rotation.x = -0.35;
      tailGroup.add(spike);
    }
  }
  const spade = new THREE.Mesh(addGeo(new THREE.ConeGeometry(0.42, 1.1, 4)), hornMat);
  spade.scale.set(1.0, 1.0, 0.3);
  spade.position.set(Math.sin(6 * 0.55) * 0.35, -6 * 0.16, -6 * 0.85 - 0.7);
  spade.rotation.x = -Math.PI / 2.3;
  tailGroup.add(spade);

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const child of root.children) {
      child.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          const mat = node.material as THREE.MeshStandardMaterial;
          if (mat?.map) mat.map.dispose();
        }
      });
    }
  };

  return {
    root,
    bodyPivot,
    torsoGroup,
    neckGroup,
    headGroup,
    leftWingGroup,
    rightWingGroup,
    tailGroup,
    legGroups,
    dispose,
  };
}

/**
 * Animates the Elder Dragon: slow breathing swell, serpentine neck/head
 * sway, idle wing breathing with an attack flare (wings spread, head lunges)
 * on swingAnim, constant tail sway, and a heavy quadruped shuffle while moving.
 */
export function animateElderDragon3DModel(
  model: ElderDragon3DModel,
  elapsed: number,
  walkPhase: number,
  isMoving: boolean,
  swingAnim: number,
  seed = 0,
): void {
  const t = elapsed + seed;
  const flare = Math.sin(Math.max(0, Math.min(1, swingAnim)) * Math.PI);

  const breath = Math.sin(t * 1.6) * 0.5 + 0.5;
  model.torsoGroup.scale.set(1 + breath * 0.025, 1 + breath * 0.02, 1);
  model.torsoGroup.rotation.x = flare * 0.18 + (isMoving ? Math.sin(walkPhase * 2) * 0.03 : 0);

  // Neck/head: idle sway, lunging bite during the attack flare.
  model.neckGroup.rotation.x = Math.sin(t * 1.3) * 0.06 - flare * 0.34;
  model.neckGroup.rotation.y = Math.sin(t * 0.7) * 0.1;
  model.headGroup.rotation.x = Math.sin(t * 2.1) * 0.05 + flare * 0.42;
  model.headGroup.rotation.y = Math.sin(t * 0.9) * 0.12;
  model.headGroup.position.z = 1.55 + flare * 0.55;

  // Wings: folded breathing at rest, swept wide with a flap on attack.
  const idleFlap = Math.sin(t * 1.6) * 0.08;
  model.leftWingGroup.rotation.z = 0.42 + idleFlap + flare * 0.55;
  model.rightWingGroup.rotation.z = -0.42 - idleFlap - flare * 0.55;
  model.leftWingGroup.rotation.y = flare * 0.25;
  model.rightWingGroup.rotation.y = -flare * 0.25;

  model.tailGroup.rotation.y = Math.sin(t * 1.8) * 0.16 + (isMoving ? Math.sin(walkPhase) * 0.1 : 0);

  const stride = isMoving ? Math.sin(walkPhase) : 0;
  model.legGroups[0].rotation.x = stride * 0.3;
  model.legGroups[3].rotation.x = stride * 0.3;
  model.legGroups[1].rotation.x = -stride * 0.3;
  model.legGroups[2].rotation.x = -stride * 0.3;
  model.bodyPivot.position.y = isMoving ? Math.abs(Math.sin(walkPhase)) * 0.12 : Math.sin(t * 1.6) * 0.04;
}
