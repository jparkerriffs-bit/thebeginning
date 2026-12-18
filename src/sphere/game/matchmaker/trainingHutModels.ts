import * as THREE from 'three';

/**
 * Procedural 3D architectural builders for the Firewarrior Training Hut
 * (twin flaming brazier pillars, elevated central tribal emblem pavilion,
 * scalloped-skirt palisade wings, conical thatched side turrets) and the
 * Warrior Training Hut (U-shaped thatched barracks, tall left corner
 * watchtower with team spire, dark lattice windows, bronze buckler shields
 * & crossed spears on palisade wings) across all 4 tribes.
 */

export type TrainingHutTeam = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface TrainingHutMaterialsInput {
  thatchMat: THREE.MeshStandardMaterial;
  wallMat: THREE.MeshStandardMaterial;
  timberMat: THREE.MeshStandardMaterial;
  fenceWoodMat: THREE.MeshStandardMaterial;
  stoneMat: THREE.MeshStandardMaterial;
  stuccoMat: THREE.MeshStandardMaterial;
  roofSkirtMat: THREE.MeshStandardMaterial;
  mossyRoofMat: THREE.MeshStandardMaterial;
  palisadeMat: THREE.MeshStandardMaterial;
  doorDarkMat: THREE.MeshStandardMaterial;
  goldTrimMat: THREE.MeshStandardMaterial;
  contactShadowMat: THREE.MeshBasicMaterial;
  fireOuterMat: THREE.MeshBasicMaterial;
  fireInnerMat: THREE.MeshBasicMaterial;
  blueBandMat: THREE.MeshStandardMaterial;
  redBandMat: THREE.MeshStandardMaterial;
  sunBandMat: THREE.MeshStandardMaterial;
  greenBandMat: THREE.MeshStandardMaterial;
  solarBandMat: THREE.MeshStandardMaterial;
  jadeBandMat: THREE.MeshStandardMaterial;
  dreadBandMat: THREE.MeshStandardMaterial;
  glacierBandMat: THREE.MeshStandardMaterial;
  hutSpireMat1: THREE.MeshStandardMaterial;
  hutSpireMat2: THREE.MeshStandardMaterial;
  hutSpireMat3: THREE.MeshStandardMaterial;
  hutSpireMat4: THREE.MeshStandardMaterial;
  hutSpireMat5: THREE.MeshStandardMaterial;
  hutSpireMat6: THREE.MeshStandardMaterial;
  hutSpireMat7: THREE.MeshStandardMaterial;
  hutSpireMat8: THREE.MeshStandardMaterial;
  guardTowerRootMat: THREE.MeshStandardMaterial;
}

export interface TrainingHutSharedResources {
  scallopedPalisadeMat: THREE.MeshStandardMaterial;
  darkBarracksPalisadeMat: THREE.MeshStandardMaterial;
  bronzeShieldMat: THREE.MeshStandardMaterial;
  ironSpearMat: THREE.MeshStandardMaterial;
  latticeWindowMat: THREE.MeshStandardMaterial;
  emblemDiscMats: Record<TrainingHutTeam, THREE.MeshStandardMaterial>;
  dispose: () => void;
}

const TEAM_EMBLEM_COLORS: Record<
  TrainingHutTeam,
  { stroke: string; glow: string; bg: string }
> = {
  1: { stroke: '#2258d9', glow: '#5fa4ff', bg: '#8a957e' },
  2: { stroke: '#cc2229', glow: '#ff6464', bg: '#90887b' },
  3: { stroke: '#d99e16', glow: '#ffe15a', bg: '#8c8c78' },
  4: { stroke: '#198c44', glow: '#4ce683', bg: '#85917a' },
  5: { stroke: '#e87a10', glow: '#ffb84d', bg: '#968773' },
  6: { stroke: '#12c299', glow: '#54f2cc', bg: '#7c948c' },
  7: { stroke: '#d4367c', glow: '#ff7db5', bg: '#8e8089' },
  8: { stroke: '#28b8e8', glow: '#85e6ff', bg: '#8496a0' },
};

function createScallopedPalisadeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  // Dark charred timber palisade background
  ctx.fillStyle = '#24140d';
  ctx.fillRect(0, 0, 256, 128);

  // Vertical dark wooden stakes across upper section
  for (let x = 0; x < 256; x += 8) {
    const shade = 26 + ((x * 17) % 24);
    ctx.fillStyle = `rgb(${shade + 22}, ${shade + 7}, ${shade - 4})`;
    ctx.fillRect(x + 1, 6 + ((x * 7) % 10), 6, 98);
    ctx.fillStyle = `rgb(${shade + 38}, ${shade + 18}, ${shade + 4})`;
    ctx.fillRect(x + 2, 10 + ((x * 7) % 10), 2, 86);
  }
  // Horizontal dark timber binding rail
  ctx.fillStyle = '#3b2416';
  ctx.fillRect(0, 68, 256, 7);

  // Iconic light cream/tan scalloped stucco lower skirt (Image 1 & Image 4)
  ctx.beginPath();
  ctx.moveTo(0, 128);
  for (let x = 0; x <= 256; x += 4) {
    const wave =
      90 -
      Math.abs(Math.sin((x / 256) * Math.PI * 4)) * 28 +
      Math.sin((x / 256) * Math.PI * 12) * 3;
    ctx.lineTo(x, wave);
  }
  ctx.lineTo(256, 128);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, 64, 0, 128);
  grad.addColorStop(0, '#c8c0a2');
  grad.addColorStop(0.65, '#a89f80');
  grad.addColorStop(1, '#584e3c');
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle clay speckles along scalloped skirt
  for (let i = 0; i < 160; i++) {
    const sx = (i * 53) % 256;
    const sy = 76 + ((i * 29) % 48);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(60,48,34,0.18)' : 'rgba(240,235,212,0.16)';
    ctx.fillRect(sx, sy, 3, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createDarkBarracksPalisadeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#22130b';
  ctx.fillRect(0, 0, 256, 128);

  for (let x = 0; x < 256; x += 9) {
    const v = 32 + ((x * 13) % 22);
    ctx.fillStyle = `rgb(${v + 28}, ${v + 12}, ${v - 2})`;
    ctx.fillRect(x + 1, 2, 7, 124);
    ctx.fillStyle = `rgb(${v + 44}, ${v + 24}, ${v + 6})`;
    ctx.fillRect(x + 2, 4, 2, 120);
  }
  ctx.fillStyle = '#180d07';
  ctx.fillRect(0, 24, 256, 5);
  ctx.fillRect(0, 96, 256, 6);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createTeamEmblemDiscTexture(team: TrainingHutTeam): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const pal = TEAM_EMBLEM_COLORS[team];

  // Mottled stone-clay circular medallion base
  ctx.clearRect(0, 0, 128, 128);
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fillStyle = pal.bg;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#3b2e20';
  ctx.stroke();

  // Painted tribal glyph inside medallion
  ctx.strokeStyle = pal.stroke;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(40, 32);
  ctx.lineTo(86, 32);
  ctx.lineTo(48, 62);
  ctx.lineTo(88, 62);
  ctx.lineTo(44, 96);
  ctx.lineTo(84, 96);
  ctx.stroke();

  ctx.strokeStyle = pal.glow;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(64, 64, 42, 0.3, Math.PI * 1.85);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createLatticeWindowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#120d0a';
  ctx.fillRect(0, 0, 64, 64);

  ctx.strokeStyle = '#5a4430';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(32, 32, 27, 0, Math.PI * 2);
  ctx.stroke();

  // Inner ring & spokes (matching Image 2 & Image 3 circular dark windows!)
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(32, 32, 11, 0, Math.PI * 2);
  ctx.moveTo(32, 5);
  ctx.lineTo(32, 59);
  ctx.moveTo(5, 32);
  ctx.lineTo(59, 32);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createTrainingHutSharedResources(): TrainingHutSharedResources {
  const scallopedTex = createScallopedPalisadeTexture();
  const barracksPalisadeTex = createDarkBarracksPalisadeTexture();
  const latticeTex = createLatticeWindowTexture();

  const emblemTex1 = createTeamEmblemDiscTexture(1);
  const emblemTex2 = createTeamEmblemDiscTexture(2);
  const emblemTex3 = createTeamEmblemDiscTexture(3);
  const emblemTex4 = createTeamEmblemDiscTexture(4);
  const emblemTex5 = createTeamEmblemDiscTexture(5);
  const emblemTex6 = createTeamEmblemDiscTexture(6);
  const emblemTex7 = createTeamEmblemDiscTexture(7);
  const emblemTex8 = createTeamEmblemDiscTexture(8);

  const scallopedPalisadeMat = new THREE.MeshStandardMaterial({
    map: scallopedTex,
    roughness: 0.88,
    metalness: 0.04,
  });
  const darkBarracksPalisadeMat = new THREE.MeshStandardMaterial({
    map: barracksPalisadeTex,
    roughness: 0.86,
    metalness: 0.06,
  });
  const bronzeShieldMat = new THREE.MeshStandardMaterial({
    color: 0x8f3422,
    roughness: 0.36,
    metalness: 0.48,
  });
  const ironSpearMat = new THREE.MeshStandardMaterial({
    color: 0xaab4bf,
    roughness: 0.32,
    metalness: 0.72,
  });
  const latticeWindowMat = new THREE.MeshStandardMaterial({
    map: latticeTex,
    roughness: 0.92,
    metalness: 0.05,
  });

  const makeEmblemMat = (tex: THREE.CanvasTexture) =>
    new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.2,
      roughness: 0.75,
      metalness: 0.08,
    });

  const emblemDiscMats: Record<TrainingHutTeam, THREE.MeshStandardMaterial> = {
    1: makeEmblemMat(emblemTex1),
    2: makeEmblemMat(emblemTex2),
    3: makeEmblemMat(emblemTex3),
    4: makeEmblemMat(emblemTex4),
    5: makeEmblemMat(emblemTex5),
    6: makeEmblemMat(emblemTex6),
    7: makeEmblemMat(emblemTex7),
    8: makeEmblemMat(emblemTex8),
  };

  return {
    scallopedPalisadeMat,
    darkBarracksPalisadeMat,
    bronzeShieldMat,
    ironSpearMat,
    latticeWindowMat,
    emblemDiscMats,
    dispose: () => {
      scallopedTex.dispose();
      barracksPalisadeTex.dispose();
      latticeTex.dispose();
      emblemTex1.dispose();
      emblemTex2.dispose();
      emblemTex3.dispose();
      emblemTex4.dispose();
      emblemTex5.dispose();
      emblemTex6.dispose();
      emblemTex7.dispose();
      emblemTex8.dispose();
      scallopedPalisadeMat.dispose();
      darkBarracksPalisadeMat.dispose();
      bronzeShieldMat.dispose();
      ironSpearMat.dispose();
      latticeWindowMat.dispose();
      emblemDiscMats[1].dispose();
      emblemDiscMats[2].dispose();
      emblemDiscMats[3].dispose();
      emblemDiscMats[4].dispose();
      emblemDiscMats[5].dispose();
      emblemDiscMats[6].dispose();
      emblemDiscMats[7].dispose();
      emblemDiscMats[8].dispose();
    },
  };
}

function getTeamBandMat(
  team: TrainingHutTeam,
  mats: TrainingHutMaterialsInput,
): THREE.MeshStandardMaterial {
  if (team === 8) return mats.glacierBandMat;
  if (team === 7) return mats.dreadBandMat;
  if (team === 6) return mats.jadeBandMat;
  if (team === 5) return mats.solarBandMat;
  if (team === 4) return mats.greenBandMat;
  if (team === 3) return mats.sunBandMat;
  if (team === 2) return mats.redBandMat;
  return mats.blueBandMat;
}

function getTeamSpireMat(
  team: TrainingHutTeam,
  mats: TrainingHutMaterialsInput,
): THREE.MeshStandardMaterial {
  if (team === 8) return mats.hutSpireMat8;
  if (team === 7) return mats.hutSpireMat7;
  if (team === 6) return mats.hutSpireMat6;
  if (team === 5) return mats.hutSpireMat5;
  if (team === 4) return mats.hutSpireMat4;
  if (team === 3) return mats.hutSpireMat3;
  if (team === 2) return mats.hutSpireMat2;
  return mats.hutSpireMat1;
}

/**
 * Builds Stage 0 (plan) or Stage 1 (built) Firewarrior Training Hut
 * faithfully modeled after Image 1 & Image 4.
 */
export function buildFirewarriorHutStageVisual(
  stage: number,
  woodDelivered: number,
  team: TrainingHutTeam,
  mats: TrainingHutMaterialsInput,
  res: TrainingHutSharedResources,
): { group: THREE.Group; brazierFlames: THREE.Mesh[] } {
  const g = new THREE.Group();
  // Firewarrior Training Huts occupy a grand 4x4 tile footprint (8.0 x 8.0 world units)
  g.scale.set(1.32, 1.24, 1.32);
  const brazierFlames: THREE.Mesh[] = [];
  const bandMat = getTeamBandMat(team, mats);
  const emblemMat = res.emblemDiscMats[team];
  const roofMat = team === 2 || team === 4 ? mats.mossyRoofMat : mats.roofSkirtMat;

  if (stage === 0) {
    // Stage 0 Construction Plan: stone brazier pads + timber stakes rising with delivered logs
    const corners: Array<[number, number]> = [
      [-2.35, -1.95],
      [2.35, -1.95],
      [2.35, 1.95],
      [-2.35, 1.95],
    ];
    for (const [cx, cz] of corners) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.14, 0.8 + woodDelivered * 0.26, 6),
        mats.timberMat,
      );
      post.position.set(cx, (0.8 + woodDelivered * 0.26) * 0.5, cz);
      post.castShadow = true;
      g.add(post);
    }
    // Twin front brazier footings
    for (const sx of [-1.12, 1.12]) {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.58, 0.35 + woodDelivered * 0.22, 7),
        mats.stoneMat,
      );
      pad.position.set(sx, (0.35 + woodDelivered * 0.22) * 0.5, 1.65);
      pad.castShadow = true;
      g.add(pad);
    }
    // Perimeter ribbon
    for (let i = 0; i < 4; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % 4];
      const len = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(
          Math.abs(a[0] - b[0]) > 0.2 ? len : 0.09,
          0.09,
          Math.abs(a[1] - b[1]) > 0.2 ? len : 0.09,
        ),
        bandMat,
      );
      bar.position.set((a[0] + b[0]) * 0.5, 0.45, (a[1] + b[1]) * 0.5);
      g.add(bar);
    }
    if (woodDelivered >= 3) {
      const frame = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 0.9, 1.75, 6),
        mats.timberMat,
      );
      frame.position.set(0, 0.9, -0.35);
      frame.castShadow = true;
      g.add(frame);
    }
    return { group: g, brazierFlames };
  }

  // Contact grounding shadow
  const shadowGeo = new THREE.PlaneGeometry(5.8, 5.4);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMesh = new THREE.Mesh(shadowGeo, mats.contactShadowMat);
  shadowMesh.position.y = 0.04;
  g.add(shadowMesh);

  // 1. Flanking Scalloped Stucco + Dark Palisade Courtyard Wings (left, right, rear)
  const leftWall = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 1.55, 2.85),
    res.scallopedPalisadeMat,
  );
  leftWall.position.set(-1.68, 0.77, 0.25);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  g.add(leftWall);

  const rightWall = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 1.55, 2.85),
    res.scallopedPalisadeMat,
  );
  rightWall.position.set(1.68, 0.77, 0.25);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  g.add(rightWall);

  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 1.48, 1.15),
    res.scallopedPalisadeMat,
  );
  backWall.position.set(0, 0.74, -1.28);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  g.add(backWall);

  // 2. Two Conical Thatched Side Turrets (left & right flanks with team emblems)
  for (const side of [-1, 1]) {
    const turretBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.68, 1.65, 7),
      mats.guardTowerRootMat,
    );
    turretBase.position.set(side * 2.38, 0.82, 0.55);
    turretBase.castShadow = true;
    turretBase.receiveShadow = true;
    g.add(turretBase);

    const turretRoof = new THREE.Mesh(
      new THREE.ConeGeometry(0.84, 1.18, 7),
      roofMat,
    );
    turretRoof.position.set(side * 2.38, 2.18, 0.55);
    turretRoof.castShadow = true;
    g.add(turretRoof);

    const sideEmblem = new THREE.Mesh(
      new THREE.CircleGeometry(0.46, 16),
      emblemMat,
    );
    sideEmblem.position.set(side * 2.98, 0.96, 0.55);
    sideEmblem.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.add(sideEmblem);
  }

  // 3. Elevated Central Inverted-Tapered Timber Pavilion (the iconic center tower in Image 1!)
  const centerPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.12, 1.32, 1.55, 6),
    mats.guardTowerRootMat,
  );
  centerPlinth.position.set(0, 0.78, -0.25);
  centerPlinth.rotation.y = Math.PI / 6;
  centerPlinth.castShadow = true;
  centerPlinth.receiveShadow = true;
  g.add(centerPlinth);

  // Dark arched doorway cut into the front of the central hall
  const doorway = new THREE.Mesh(
    new THREE.BoxGeometry(1.02, 1.48, 0.55),
    mats.doorDarkMat,
  );
  doorway.position.set(0, 0.74, 0.95);
  g.add(doorway);

  // Upper flared hexagonal/trapezoidal pavilion body
  const upperPavilion = new THREE.Mesh(
    new THREE.CylinderGeometry(1.62, 1.04, 2.25, 6),
    mats.timberMat,
  );
  upperPavilion.position.set(0, 2.65, -0.25);
  upperPavilion.rotation.y = Math.PI / 6;
  upperPavilion.castShadow = true;
  upperPavilion.receiveShadow = true;
  g.add(upperPavilion);

  // Diagonal dark timber frame struts along upper pavilion
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const strut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 2.38, 5),
      mats.fenceWoodMat,
    );
    strut.position.set(
      Math.cos(ang) * 1.28,
      2.65,
      -0.25 + Math.sin(ang) * 1.28,
    );
    strut.rotation.z = -Math.cos(ang) * 0.24;
    strut.rotation.x = Math.sin(ang) * 0.24;
    g.add(strut);
  }

  // Pitched hexagonal thatched roof cap atop central pavilion
  const pavilionRoof = new THREE.Mesh(
    new THREE.ConeGeometry(1.88, 0.95, 6),
    roofMat,
  );
  pavilionRoof.position.set(0, 4.22, -0.25);
  pavilionRoof.rotation.y = Math.PI / 6;
  pavilionRoof.castShadow = true;
  pavilionRoof.receiveShadow = true;
  g.add(pavilionRoof);

  // Prominent Team-Colored Tribal Emblem Medallions on Central Pavilion (front & sides)
  const frontEmblem = new THREE.Mesh(
    new THREE.CircleGeometry(0.74, 18),
    emblemMat,
  );
  frontEmblem.position.set(0, 2.78, 1.16);
  frontEmblem.rotation.x = -0.18;
  g.add(frontEmblem);

  for (const side of [-1, 1]) {
    const flankEmblem = new THREE.Mesh(
      new THREE.CircleGeometry(0.62, 16),
      emblemMat,
    );
    flankEmblem.position.set(side * 1.32, 2.75, -0.22);
    flankEmblem.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.add(flankEmblem);
  }

  // 4. Twin Front Tapered Timber Brazier Pillars with Roaring Flames! (Image 1 & Image 4 signature!)
  for (const side of [-1, 1]) {
    const px = side * 1.12;
    const pz = 1.65;

    // Tapered root-braced bark pillar
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.56, 1.98, 7),
      mats.guardTowerRootMat,
    );
    pillar.position.set(px, 0.99, pz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    g.add(pillar);

    // Flared stone/timber collar bowl at pillar top
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.54, 0.36, 0.38, 7),
      mats.stoneMat,
    );
    bowl.position.set(px, 2.08, pz);
    bowl.castShadow = true;
    g.add(bowl);

    // Glowing dark charcoal rim inside bowl
    const emberBed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.38, 0.08, 7),
      mats.fireOuterMat,
    );
    emberBed.position.set(px, 2.27, pz);
    g.add(emberBed);

    // Tall Roaring Outer Flame Cone
    const flameOuter = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 1.55, 7),
      mats.fireOuterMat,
    );
    flameOuter.position.set(px, 2.98, pz);
    flameOuter.userData = { phase: side > 0 ? 1.7 : 0.2, isInner: false };
    g.add(flameOuter);
    brazierFlames.push(flameOuter);

    // Bright White-Gold Inner Flame Core
    const flameInner = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 1.05, 6),
      mats.fireInnerMat,
    );
    flameInner.position.set(px, 2.8, pz);
    flameInner.userData = { phase: side > 0 ? 2.4 : 0.9, isInner: true };
    g.add(flameInner);
    brazierFlames.push(flameInner);
  }

  return { group: g, brazierFlames };
}

/**
 * Builds Stage 0 (plan) or Stage 1 (built) Warrior Training Hut
 * faithfully modeled after Image 2 & Image 3.
 */
export function buildWarriorHutStageVisual(
  stage: number,
  woodDelivered: number,
  team: TrainingHutTeam,
  mats: TrainingHutMaterialsInput,
  res: TrainingHutSharedResources,
): { group: THREE.Group } {
  const g = new THREE.Group();
  const bandMat = getTeamBandMat(team, mats);
  const spireMat = getTeamSpireMat(team, mats);
  const emblemMat = res.emblemDiscMats[team];
  const roofMat = team === 2 || team === 4 ? mats.mossyRoofMat : mats.roofSkirtMat;

  if (stage === 0) {
    // Stage 0 Construction Plan: corner posts + watchtower frame rising with wood delivered
    const corners: Array<[number, number]> = [
      [-2.35, -1.9],
      [2.35, -1.9],
      [2.35, 1.9],
      [-2.35, 1.9],
    ];
    for (const [cx, cz] of corners) {
      const h = 0.8 + woodDelivered * 0.3;
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.14, h, 6),
        mats.timberMat,
      );
      post.position.set(cx, h * 0.5, cz);
      post.castShadow = true;
      g.add(post);
    }
    for (let i = 0; i < 4; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % 4];
      const len = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(
          Math.abs(a[0] - b[0]) > 0.2 ? len : 0.09,
          0.09,
          Math.abs(a[1] - b[1]) > 0.2 ? len : 0.09,
        ),
        bandMat,
      );
      bar.position.set((a[0] + b[0]) * 0.5, 0.45, (a[1] + b[1]) * 0.5);
      g.add(bar);
    }
    if (woodDelivered >= 2) {
      const towerFrame = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 0.85, 2.2, 7),
        mats.timberMat,
      );
      towerFrame.position.set(-1.95, 1.1, -0.68);
      towerFrame.castShadow = true;
      g.add(towerFrame);
    }
    return { group: g };
  }

  // Contact shadow grounding
  const shadowGeo = new THREE.PlaneGeometry(5.8, 5.2);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMesh = new THREE.Mesh(shadowGeo, mats.contactShadowMat);
  shadowMesh.position.y = 0.04;
  g.add(shadowMesh);

  // 1. Central Mottled Stucco Longhouse Hall (recessed between front wings)
  const mainHall = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.85, 2.4),
    mats.stuccoMat,
  );
  mainHall.position.set(0.15, 0.92, -0.35);
  mainHall.castShadow = true;
  mainHall.receiveShadow = true;
  g.add(mainHall);

  // Dark arched central doorway
  const doorway = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 1.42, 0.24),
    mats.doorDarkMat,
  );
  doorway.position.set(0.15, 0.71, 0.84);
  g.add(doorway);

  // Two dark circular shield-lattice windows flanking the doorway (Image 2 & Image 3!)
  for (const wx of [-0.72, 1.02]) {
    const win = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 14),
      res.latticeWindowMat,
    );
    win.position.set(wx, 1.22, 0.87);
    g.add(win);
  }

  // Central ridged thatched roof over main longhouse
  const mainRoof = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 2.15, 0.92, 4),
    roofMat,
  );
  mainRoof.position.set(0.15, 2.22, -0.35);
  mainRoof.rotation.y = Math.PI / 4;
  mainRoof.scale.set(1.22, 1, 0.96);
  mainRoof.castShadow = true;
  mainRoof.receiveShadow = true;
  g.add(mainRoof);

  // Spiked dark timber parapet fence along top ridge of main roof (Image 2 detail!)
  const roofParapet = new THREE.Mesh(
    new THREE.BoxGeometry(2.75, 0.42, 0.16),
    res.darkBarracksPalisadeMat,
  );
  roofParapet.position.set(0.2, 2.48, 0.32);
  roofParapet.castShadow = true;
  g.add(roofParapet);

  // 2. Projecting Left & Right Front Palisade Barracks Wings (U-shaped courtyard!)
  for (const side of [-1, 1]) {
    const wx = side * 1.68;
    const wz = 1.05;

    const wingBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 1.65, 1.72),
      res.darkBarracksPalisadeMat,
    );
    wingBody.position.set(wx, 0.82, wz);
    wingBody.castShadow = true;
    wingBody.receiveShadow = true;
    g.add(wingBody);

    const wingRoof = new THREE.Mesh(
      new THREE.ConeGeometry(1.18, 0.78, 4),
      roofMat,
    );
    wingRoof.position.set(wx, 2.02, wz);
    wingRoof.rotation.y = Math.PI / 4;
    wingRoof.scale.set(1.0, 1, 1.18);
    wingRoof.castShadow = true;
    g.add(wingRoof);

    // Crossed Iron Spears + Bronze-Red Round Buckler Shield mounted on front of each wing!
    for (const tilt of [-0.45, 0.45]) {
      const spear = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, 1.25, 5),
        res.ironSpearMat,
      );
      spear.position.set(wx, 0.98, wz + 0.89);
      spear.rotation.z = tilt;
      g.add(spear);
    }
    const buckler = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
      res.bronzeShieldMat,
    );
    buckler.position.set(wx, 0.88, wz + 0.88);
    buckler.rotation.x = Math.PI / 2;
    buckler.scale.set(1, 0.42, 1);
    g.add(buckler);

    // Team-colored tribal emblem medallion on outer flank of each wing
    const sideEmblem = new THREE.Mesh(
      new THREE.CircleGeometry(0.58, 16),
      emblemMat,
    );
    sideEmblem.position.set(wx + side * 0.71, 0.88, wz);
    sideEmblem.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.add(sideEmblem);
  }

  // 3. Tall Conical-Roofed Left-Rear Watchtower with Team-Colored Spire Peak (Image 2 signature!)
  const tx = -1.92;
  const tz = -0.68;

  const towerBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 1.05, 1.45, 8),
    mats.timberMat,
  );
  towerBase.position.set(tx, 0.72, tz);
  towerBase.castShadow = true;
  towerBase.receiveShadow = true;
  g.add(towerBase);

  const towerDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(1.02, 0.92, 1.95, 8),
    mats.stuccoMat,
  );
  towerDrum.position.set(tx, 2.38, tz);
  towerDrum.castShadow = true;
  towerDrum.receiveShadow = true;
  g.add(towerDrum);

  const towerRoof = new THREE.Mesh(
    new THREE.ConeGeometry(1.42, 1.15, 8),
    roofMat,
  );
  towerRoof.position.set(tx, 3.88, tz);
  towerRoof.castShadow = true;
  towerRoof.receiveShadow = true;
  g.add(towerRoof);

  // Team-colored painted peak cone atop the corner watchtower!
  const towerSpire = new THREE.Mesh(
    new THREE.ConeGeometry(0.56, 0.72, 8),
    spireMat,
  );
  towerSpire.position.set(tx, 4.65, tz);
  towerSpire.castShadow = true;
  g.add(towerSpire);

  // Team emblem on tower drum
  const towerEmblem = new THREE.Mesh(
    new THREE.CircleGeometry(0.54, 16),
    emblemMat,
  );
  towerEmblem.position.set(tx, 2.38, tz + 1.03);
  g.add(towerEmblem);

  return { group: g };
}
