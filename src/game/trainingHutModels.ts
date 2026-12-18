import * as THREE from 'three';
import { drawTribeEmblemGlyph } from './textures';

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

  // Carved stone-bronze medallion base with beveled rim
  ctx.clearRect(0, 0, 128, 128);
  const bgGrad = ctx.createRadialGradient(54, 48, 8, 64, 64, 58);
  bgGrad.addColorStop(0, pal.bg);
  bgGrad.addColorStop(0.76, '#3f382d');
  bgGrad.addColorStop(1, '#201b14');
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fillStyle = bgGrad;
  ctx.fill();

  // Outer carved bronze-stone bezel & team-color ring
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#33271a';
  ctx.stroke();

  ctx.lineWidth = 3.5;
  ctx.strokeStyle = pal.stroke;
  ctx.beginPath();
  ctx.arc(64, 64, 50, 0, Math.PI * 2);
  ctx.stroke();

  // Unique per-tribe heraldic emblem glyph
  drawTribeEmblemGlyph(ctx, team, 64, 64, 38, pal.stroke, pal.glow);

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
    // STAGE 0: Firewarrior Training Hut Wood-Pattern Construction Scaffolding (0..5 logs),
    // matching Regular Hut stakes, stone footings, team rope, and rising timber rafters.
    const hexOffset = Math.PI / 6;
    const upAxis = new THREE.Vector3(0, 1, 0);

    const addStrut = (
      from: THREE.Vector3,
      to: THREE.Vector3,
      rTop: number,
      rBot: number,
      mat: THREE.Material = mats.timberMat,
    ) => {
      const len = from.distanceTo(to);
      if (len < 1e-4) return;
      const dir = to.clone().sub(from).normalize();
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, len, 6),
        mat,
      );
      mesh.position.copy(from).add(to).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(upAxis, dir);
      mesh.castShadow = true;
      g.add(mesh);
    };

    const addRing = (
      x: number,
      y: number,
      z: number,
      radius: number,
      tube: number,
      segments: number,
      rotZ = 0,
      mat: THREE.Material = mats.timberMat,
    ) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius, tube, 6, segments),
        mat,
      );
      ring.rotation.x = Math.PI / 2;
      ring.rotation.z = rotZ;
      ring.position.set(x, y, z);
      g.add(ring);
    };

    const addFootingStake = (x: number, z: number, h = 1.24) => {
      const footing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.22, 0.18, 6),
        mats.stoneMat,
      );
      footing.position.set(x, 0.07, z);
      footing.receiveShadow = true;
      g.add(footing);

      const stake = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.085, h, 6),
        mats.timberMat,
      );
      stake.position.set(x, h * 0.5, z);
      stake.castShadow = true;
      g.add(stake);
    };

    const addRectFrame = (
      cx: number,
      cz: number,
      w: number,
      d: number,
      y: number,
      thick = 0.095,
      mat: THREE.Material = mats.timberMat,
    ) => {
      for (const sz of [-1, 1]) {
        const beamX = new THREE.Mesh(
          new THREE.BoxGeometry(w, thick, thick),
          mat,
        );
        beamX.position.set(cx, y, cz + sz * (d * 0.5));
        beamX.castShadow = true;
        g.add(beamX);
      }
      for (const sx of [-1, 1]) {
        const beamZ = new THREE.Mesh(
          new THREE.BoxGeometry(thick, thick, d),
          mat,
        );
        beamZ.position.set(cx + sx * (w * 0.5), y, cz);
        beamZ.castShadow = true;
        g.add(beamZ);
      }
    };

    // 0+ logs: Courtyard perimeter stakes + central hexagonal stakes + stone footings + team rope
    const perimeterStakes: Array<[number, number]> = [
      [-2.42, -1.86],
      [0, -1.86],
      [2.42, -1.86],
      [2.42, 0.25],
      [2.42, 1.72],
      [-2.42, 1.72],
      [-2.42, 0.25],
    ];
    for (const [sx, sz] of perimeterStakes) {
      addFootingStake(sx, sz, 1.32);
    }

    // Perimeter team-colored construction rope
    addRectFrame(0, -0.07, 4.84, 3.58, 0.44, 0.075, bandMat);

    // Central hexagonal pavilion base stakes around (0, -0.25)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + hexOffset;
      addFootingStake(Math.cos(a) * 1.28, -0.25 + Math.sin(a) * 1.28, 1.38);
    }
    addRing(0, 0.44, -0.25, 1.28, 0.045, 6, hexOffset, bandMat);

    // Front entry stone step
    const entryStep = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.14, 0.58),
      mats.stoneMat,
    );
    entryStep.position.set(0, 0.07, 1.98);
    entryStep.receiveShadow = true;
    g.add(entryStep);

    // Twin front brazier stone base footings + marker stakes
    for (const side of [-1, 1]) {
      const px = side * 1.12;
      const pz = 1.65;
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.58, 0.24, 7),
        mats.stoneMat,
      );
      pad.position.set(px, 0.12, pz);
      pad.receiveShadow = true;
      g.add(pad);

      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const stakeH = woodDelivered >= 2 ? 1.92 : 0.78;
        const stake = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.068, stakeH, 5),
          mats.timberMat,
        );
        stake.position.set(
          px + Math.cos(a) * 0.36,
          stakeH * 0.5 + 0.1,
          pz + Math.sin(a) * 0.36,
        );
        stake.castShadow = true;
        g.add(stake);
      }
    }

    if (woodDelivered >= 1) {
      // 1/5 logs: Courtyard wings lower & upper timber framing + doorway frame
      addRectFrame(-1.68, 0.25, 1.52, 2.8, 0.32);
      addRectFrame(-1.68, 0.25, 1.52, 2.8, 1.48);
      addRectFrame(1.68, 0.25, 1.52, 2.8, 0.32);
      addRectFrame(1.68, 0.25, 1.52, 2.8, 1.48);
      addRectFrame(0, -1.28, 3.56, 1.12, 0.32);
      addRectFrame(0, -1.28, 3.56, 1.12, 1.42);

      // Partial low dark timber base walls along courtyard flanks
      for (const side of [-1, 1]) {
        const lowWall = new THREE.Mesh(
          new THREE.BoxGeometry(1.42, 0.72, 2.68),
          mats.guardTowerRootMat,
        );
        lowWall.position.set(side * 1.68, 0.36, 0.25);
        lowWall.castShadow = true;
        lowWall.receiveShadow = true;
        g.add(lowWall);
      }
      const lowBack = new THREE.Mesh(
        new THREE.BoxGeometry(3.46, 0.7, 1.04),
        mats.guardTowerRootMat,
      );
      lowBack.position.set(0, 0.35, -1.28);
      lowBack.castShadow = true;
      lowBack.receiveShadow = true;
      g.add(lowBack);

      // Central front doorway timber posts & lintel
      for (const dx of [-0.54, 0.54]) {
        const dPost = new THREE.Mesh(
          new THREE.CylinderGeometry(0.075, 0.09, 1.52, 6),
          mats.timberMat,
        );
        dPost.position.set(dx, 0.76, 0.96);
        dPost.castShadow = true;
        g.add(dPost);
      }
      const dLintel = new THREE.Mesh(
        new THREE.BoxGeometry(1.22, 0.12, 0.16),
        mats.timberMat,
      );
      dLintel.position.set(0, 1.5, 0.96);
      dLintel.castShadow = true;
      g.add(dLintel);
    }

    if (woodDelivered >= 2) {
      // 2/5 logs: Side-turret stake cages + central hexagonal plinth frame + brazier pillar shafts
      for (const side of [-1, 1]) {
        const tx = side * 2.38;
        const tz = 0.55;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.055, 0.07, 1.62, 6),
            mats.timberMat,
          );
          post.position.set(tx + Math.cos(a) * 0.62, 0.81, tz + Math.sin(a) * 0.62);
          post.castShadow = true;
          g.add(post);
        }
        addRing(tx, 0.86, tz, 0.62, 0.045, 6);
        addRing(tx, 1.6, tz, 0.58, 0.05, 6);

        // Rising tapered timber brazier shaft core + upper collar ring
        const px = side * 1.12;
        const pz = 1.65;
        const shaft = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.48, 1.78, 7),
          mats.guardTowerRootMat,
        );
        shaft.position.set(px, 0.95, pz);
        shaft.castShadow = true;
        g.add(shaft);
        addRing(px, 1.88, pz, 0.4, 0.05, 7);
      }

      // Central hexagonal plinth partial core & top collar ring
      const plinthCore = new THREE.Mesh(
        new THREE.CylinderGeometry(1.06, 1.24, 1.18, 6),
        mats.guardTowerRootMat,
      );
      plinthCore.position.set(0, 0.59, -0.25);
      plinthCore.rotation.y = hexOffset;
      plinthCore.castShadow = true;
      plinthCore.receiveShadow = true;
      g.add(plinthCore);
      addRing(0, 1.54, -0.25, 1.1, 0.055, 6, hexOffset);
    }

    if (woodDelivered >= 3) {
      // 3/5 logs: Central mast pole + flared hexagonal upper pavilion timber frame
      const centerMast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.095, 4.65, 6),
        mats.timberMat,
      );
      centerMast.position.set(0, 2.33, -0.25);
      centerMast.castShadow = true;
      g.add(centerMast);

      addRing(0, 2.64, -0.25, 1.36, 0.055, 6, hexOffset);
      addRing(0, 3.74, -0.25, 1.64, 0.06, 6, hexOffset);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + hexOffset;
        const cosA = Math.cos(a);
        const sinA = Math.sin(a);
        addStrut(
          new THREE.Vector3(cosA * 1.08, 1.54, -0.25 + sinA * 1.08),
          new THREE.Vector3(cosA * 1.62, 3.74, -0.25 + sinA * 1.62),
          0.065,
          0.075,
        );
      }
    }

    if (woodDelivered >= 4) {
      // 4/5 logs: Conical timber roof rafters capping central pavilion and both side turrets
      const pavApex = new THREE.Vector3(0, 4.68, -0.25);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + hexOffset;
        addStrut(
          new THREE.Vector3(
            Math.cos(a) * 1.86,
            3.72,
            -0.25 + Math.sin(a) * 1.86,
          ),
          pavApex,
          0.055,
          0.065,
        );
      }

      for (const side of [-1, 1]) {
        const tx = side * 2.38;
        const tz = 0.55;
        const tApex = new THREE.Vector3(tx, 2.74, tz);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          addStrut(
            new THREE.Vector3(tx + Math.cos(a) * 0.82, 1.58, tz + Math.sin(a) * 0.82),
            tApex,
            0.045,
            0.055,
          );
        }
      }
    }

    if (woodDelivered >= 5) {
      // 5/5 logs: Upper purlin rings + wing timber rafters + twin stone brazier bowls (ready to hammer!)
      addRing(0, 4.18, -0.25, 0.96, 0.05, 6, hexOffset);
      for (const side of [-1, 1]) {
        addRing(side * 2.38, 2.18, 0.55, 0.42, 0.04, 6);

        // Cross rafters spanning the side courtyard wings
        for (const zOff of [-0.72, 0.25, 1.18]) {
          const beam = new THREE.Mesh(
            new THREE.BoxGeometry(1.52, 0.09, 0.09),
            mats.fenceWoodMat,
          );
          beam.position.set(side * 1.68, 1.54, zOff);
          beam.castShadow = true;
          g.add(beam);
        }

        // Stone brazier bowl placed atop each front pillar
        const bowl = new THREE.Mesh(
          new THREE.CylinderGeometry(0.52, 0.35, 0.36, 7),
          mats.stoneMat,
        );
        bowl.position.set(side * 1.12, 2.04, 1.65);
        bowl.castShadow = true;
        g.add(bowl);
      }
    }

    return { group: g, brazierFlames };
  }

  // Contact grounding shadow + carved stone sanctuary plinth (2026 foundation depth)
  const shadowGeo = new THREE.PlaneGeometry(6.0, 5.6);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMesh = new THREE.Mesh(shadowGeo, mats.contactShadowMat);
  shadowMesh.position.y = 0.04;
  g.add(shadowMesh);

  const stonePlinth = new THREE.Mesh(
    new THREE.BoxGeometry(5.1, 0.16, 4.05),
    mats.stoneMat,
  );
  stonePlinth.position.set(0, 0.08, 0.02);
  stonePlinth.receiveShadow = true;
  g.add(stonePlinth);

  const entrySteps = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.14, 0.72),
    mats.stoneMat,
  );
  entrySteps.position.set(0, 0.07, 1.98);
  entrySteps.receiveShadow = true;
  g.add(entrySteps);

  // 1. Flanking Scalloped Stucco + Dark Palisade Courtyard Wings with overhanging timber eaves
  const leftWall = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 1.55, 2.85),
    res.scallopedPalisadeMat,
  );
  leftWall.position.set(-1.68, 0.82, 0.25);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  g.add(leftWall);

  const rightWall = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 1.55, 2.85),
    res.scallopedPalisadeMat,
  );
  rightWall.position.set(1.68, 0.82, 0.25);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  g.add(rightWall);

  for (const side of [-1, 1]) {
    const wingCap = new THREE.Mesh(
      new THREE.BoxGeometry(1.74, 0.14, 3.04),
      mats.timberMat,
    );
    wingCap.position.set(side * 1.68, 1.63, 0.25);
    wingCap.castShadow = true;
    g.add(wingCap);

    // Team-colored cornice trim band along wing roofline
    const wingTrim = new THREE.Mesh(
      new THREE.BoxGeometry(1.66, 0.11, 2.94),
      bandMat,
    );
    wingTrim.position.set(side * 1.68, 1.48, 0.25);
    g.add(wingTrim);
  }

  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 1.52, 1.15),
    res.scallopedPalisadeMat,
  );
  backWall.position.set(0, 0.8, -1.28);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  g.add(backWall);

  // 2. Two Conical Thatched Side Turrets with bronze collar rings & tribe emblems
  for (const side of [-1, 1]) {
    const turretPlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.84, 0.22, 7),
      mats.stoneMat,
    );
    turretPlinth.position.set(side * 2.38, 0.11, 0.55);
    turretPlinth.receiveShadow = true;
    g.add(turretPlinth);

    const turretBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.7, 1.68, 7),
      mats.guardTowerRootMat,
    );
    turretBase.position.set(side * 2.38, 0.9, 0.55);
    turretBase.castShadow = true;
    turretBase.receiveShadow = true;
    g.add(turretBase);

    const turretBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.055, 6, 12),
      bandMat,
    );
    turretBand.rotation.x = Math.PI / 2;
    turretBand.position.set(side * 2.38, 1.68, 0.55);
    g.add(turretBand);

    const turretRoof = new THREE.Mesh(
      new THREE.ConeGeometry(0.92, 1.24, 7),
      roofMat,
    );
    turretRoof.position.set(side * 2.38, 2.28, 0.55);
    turretRoof.castShadow = true;
    g.add(turretRoof);

    const turretFinial = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.36, 6),
      mats.goldTrimMat,
    );
    turretFinial.position.set(side * 2.38, 2.98, 0.55);
    g.add(turretFinial);

    const sideEmblem = new THREE.Mesh(
      new THREE.CircleGeometry(0.5, 18),
      emblemMat,
    );
    sideEmblem.position.set(side * 3.01, 1.02, 0.55);
    sideEmblem.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.add(sideEmblem);
  }

  // 3. Elevated Central Inverted-Tapered Timber Pavilion (2026 detailed hearth + multi-tier roof)
  const centerStoneBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.36, 1.5, 0.24, 6),
    mats.stoneMat,
  );
  centerStoneBase.position.set(0, 0.14, -0.25);
  centerStoneBase.rotation.y = Math.PI / 6;
  centerStoneBase.receiveShadow = true;
  g.add(centerStoneBase);

  const centerPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.14, 1.34, 1.58, 6),
    mats.guardTowerRootMat,
  );
  centerPlinth.position.set(0, 0.86, -0.25);
  centerPlinth.rotation.y = Math.PI / 6;
  centerPlinth.castShadow = true;
  centerPlinth.receiveShadow = true;
  g.add(centerPlinth);

  // Dark arched doorway framed by carved timber posts, lintel, and warm furnace ember depth
  const doorway = new THREE.Mesh(
    new THREE.BoxGeometry(1.02, 1.48, 0.55),
    mats.doorDarkMat,
  );
  doorway.position.set(0, 0.78, 0.95);
  g.add(doorway);

  const hearthGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.82),
    mats.fireOuterMat,
  );
  hearthGlow.position.set(0, 0.54, 1.04);
  g.add(hearthGlow);

  for (const dx of [-0.56, 0.56]) {
    const doorPost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.085, 1.62, 6),
      mats.timberMat,
    );
    doorPost.position.set(dx, 0.82, 1.24);
    doorPost.castShadow = true;
    g.add(doorPost);
  }
  const doorLintel = new THREE.Mesh(
    new THREE.BoxGeometry(1.34, 0.16, 0.24),
    mats.timberMat,
  );
  doorLintel.position.set(0, 1.58, 1.24);
  doorLintel.castShadow = true;
  g.add(doorLintel);

  // Upper flared hexagonal/trapezoidal pavilion body + carved timber balcony collar
  const pavilionCollar = new THREE.Mesh(
    new THREE.TorusGeometry(1.16, 0.085, 6, 6),
    bandMat,
  );
  pavilionCollar.rotation.x = Math.PI / 2;
  pavilionCollar.rotation.z = Math.PI / 6;
  pavilionCollar.position.set(0, 1.62, -0.25);
  g.add(pavilionCollar);

  const upperPavilion = new THREE.Mesh(
    new THREE.CylinderGeometry(1.66, 1.06, 2.28, 6),
    mats.timberMat,
  );
  upperPavilion.position.set(0, 2.72, -0.25);
  upperPavilion.rotation.y = Math.PI / 6;
  upperPavilion.castShadow = true;
  upperPavilion.receiveShadow = true;
  g.add(upperPavilion);

  // Diagonal dark timber frame struts + bronze rivets along upper pavilion
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const strut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.105, 2.42, 5),
      mats.fenceWoodMat,
    );
    strut.position.set(
      Math.cos(ang) * 1.32,
      2.72,
      -0.25 + Math.sin(ang) * 1.32,
    );
    strut.rotation.z = -Math.cos(ang) * 0.24;
    strut.rotation.x = Math.sin(ang) * 0.24;
    strut.castShadow = true;
    g.add(strut);

    // Sculpted overhanging roof-ridge rafter beam
    const ridgeRib = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.055, 1.98, 5),
      mats.timberMat,
    );
    ridgeRib.position.set(
      Math.cos(ang) * 0.96,
      4.34,
      -0.25 + Math.sin(ang) * 0.96,
    );
    ridgeRib.rotation.z = Math.cos(ang) * 1.08;
    ridgeRib.rotation.x = -Math.sin(ang) * 1.08;
    g.add(ridgeRib);
  }

  // Two-tiered pitched hexagonal thatched roof cap + bronze tribal spire finial
  const roofEaveRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.74, 0.08, 6, 6),
    bandMat,
  );
  roofEaveRing.rotation.x = Math.PI / 2;
  roofEaveRing.rotation.z = Math.PI / 6;
  roofEaveRing.position.set(0, 3.84, -0.25);
  g.add(roofEaveRing);

  const pavilionRoof = new THREE.Mesh(
    new THREE.ConeGeometry(1.98, 1.02, 6),
    roofMat,
  );
  pavilionRoof.position.set(0, 4.32, -0.25);
  pavilionRoof.rotation.y = Math.PI / 6;
  pavilionRoof.castShadow = true;
  pavilionRoof.receiveShadow = true;
  g.add(pavilionRoof);

  const spireCrown = new THREE.Mesh(
    new THREE.ConeGeometry(0.46, 0.68, 6),
    getTeamSpireMat(team, mats),
  );
  spireCrown.position.set(0, 4.98, -0.25);
  spireCrown.rotation.y = Math.PI / 6;
  spireCrown.castShadow = true;
  g.add(spireCrown);

  const spireTip = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.14, 0),
    mats.goldTrimMat,
  );
  spireTip.position.set(0, 5.4, -0.25);
  g.add(spireTip);

  // Prominent Team-Colored Tribal Emblem Medallions on Central Pavilion (front & sides)
  const frontEmblem = new THREE.Mesh(
    new THREE.CircleGeometry(0.78, 20),
    emblemMat,
  );
  frontEmblem.position.set(0, 2.86, 1.22);
  frontEmblem.rotation.x = -0.18;
  g.add(frontEmblem);

  for (const side of [-1, 1]) {
    const flankEmblem = new THREE.Mesh(
      new THREE.CircleGeometry(0.66, 18),
      emblemMat,
    );
    flankEmblem.position.set(side * 1.38, 2.82, -0.22);
    flankEmblem.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.add(flankEmblem);
  }

  // 4. Twin Front Tapered Timber Brazier Pillars with Stone Footings, Bronze Bands & Roaring Flames!
  for (const side of [-1, 1]) {
    const px = side * 1.12;
    const pz = 1.65;

    const pillarFooting = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.68, 0.24, 7),
      mats.stoneMat,
    );
    pillarFooting.position.set(px, 0.12, pz);
    pillarFooting.receiveShadow = true;
    g.add(pillarFooting);

    // Tapered root-braced bark pillar
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.37, 0.56, 2.0, 7),
      mats.guardTowerRootMat,
    );
    pillar.position.set(px, 1.04, pz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    g.add(pillar);

    // Decorative bronze + team color collar bands on pillar
    const midBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.045, 6, 10),
      mats.goldTrimMat,
    );
    midBand.rotation.x = Math.PI / 2;
    midBand.position.set(px, 1.22, pz);
    g.add(midBand);

    const upperBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.05, 6, 10),
      bandMat,
    );
    upperBand.rotation.x = Math.PI / 2;
    upperBand.position.set(px, 1.88, pz);
    g.add(upperBand);

    // Flared stone/timber collar bowl at pillar top
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.38, 0.4, 7),
      mats.stoneMat,
    );
    bowl.position.set(px, 2.12, pz);
    bowl.castShadow = true;
    g.add(bowl);

    // Glowing dark charcoal rim inside bowl
    const emberBed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.4, 0.09, 7),
      mats.fireOuterMat,
    );
    emberBed.position.set(px, 2.33, pz);
    g.add(emberBed);

    // Tall Roaring Outer Flame Cone
    const flameOuter = new THREE.Mesh(
      new THREE.ConeGeometry(0.44, 1.62, 7),
      mats.fireOuterMat,
    );
    flameOuter.position.set(px, 3.06, pz);
    flameOuter.userData = { phase: side > 0 ? 1.7 : 0.2, isInner: false };
    g.add(flameOuter);
    brazierFlames.push(flameOuter);

    // Bright White-Gold Inner Flame Core
    const flameInner = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 1.12, 6),
      mats.fireInnerMat,
    );
    flameInner.position.set(px, 2.88, pz);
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
    // STAGE 0: Warrior Training Hut Wood-Pattern Construction Scaffolding (0..5 logs),
    // matching Regular Hut stakes, stone footings, team rope, and rising barracks/watchtower timber framing.
    const upAxis = new THREE.Vector3(0, 1, 0);
    const tx = -1.92;
    const tz = -0.68;

    const addStrut = (
      from: THREE.Vector3,
      to: THREE.Vector3,
      rTop: number,
      rBot: number,
      mat: THREE.Material = mats.timberMat,
    ) => {
      const len = from.distanceTo(to);
      if (len < 1e-4) return;
      const dir = to.clone().sub(from).normalize();
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, len, 6),
        mat,
      );
      mesh.position.copy(from).add(to).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(upAxis, dir);
      mesh.castShadow = true;
      g.add(mesh);
    };

    const addRing = (
      x: number,
      y: number,
      z: number,
      radius: number,
      tube: number,
      segments: number,
      mat: THREE.Material = mats.timberMat,
    ) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius, tube, 6, segments),
        mat,
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, y, z);
      g.add(ring);
    };

    const addFootingStake = (x: number, z: number, h = 1.28) => {
      const footing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.22, 0.18, 6),
        mats.stoneMat,
      );
      footing.position.set(x, 0.07, z);
      footing.receiveShadow = true;
      g.add(footing);

      const stake = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.085, h, 6),
        mats.timberMat,
      );
      stake.position.set(x, h * 0.5, z);
      stake.castShadow = true;
      g.add(stake);
    };

    const addRectFrame = (
      cx: number,
      cz: number,
      w: number,
      d: number,
      y: number,
      thick = 0.095,
      mat: THREE.Material = mats.timberMat,
    ) => {
      for (const sz of [-1, 1]) {
        const beamX = new THREE.Mesh(
          new THREE.BoxGeometry(w, thick, thick),
          mat,
        );
        beamX.position.set(cx, y, cz + sz * (d * 0.5));
        beamX.castShadow = true;
        g.add(beamX);
      }
      for (const sx of [-1, 1]) {
        const beamZ = new THREE.Mesh(
          new THREE.BoxGeometry(thick, thick, d),
          mat,
        );
        beamZ.position.set(cx + sx * (w * 0.5), y, cz);
        beamZ.castShadow = true;
        g.add(beamZ);
      }
    };

    // 0+ logs: Perimeter barracks stakes + left-rear watchtower circular stakes + team rope + entry step
    const perimeterStakes: Array<[number, number]> = [
      [-1.45, -1.55],
      [0.15, -1.55],
      [1.75, -1.55],
      [2.36, -0.35],
      [2.36, 1.9],
      [1.0, 1.9],
      [-1.0, 1.9],
      [-2.36, 1.9],
      [-2.36, 0.45],
    ];
    for (const [sx, sz] of perimeterStakes) {
      addFootingStake(sx, sz, 1.32);
    }

    // Perimeter team-colored construction rope
    addRectFrame(0, 0.16, 4.72, 3.48, 0.44, 0.075, bandMat);

    // Watchtower base circular stone footings & timber stakes
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addFootingStake(tx + Math.cos(a) * 1.0, tz + Math.sin(a) * 1.0, 1.38);
    }
    addRing(tx, 0.44, tz, 1.0, 0.045, 8, bandMat);

    // Central courtyard stone entry step
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(1.14, 0.14, 0.58),
      mats.stoneMat,
    );
    step.position.set(0.15, 0.07, 1.15);
    step.receiveShadow = true;
    g.add(step);

    if (woodDelivered >= 1) {
      // 1/5 logs: Main longhouse & front wing lower timber sills + partial lower walls + doorway frame
      addRectFrame(0.15, -0.35, 3.16, 2.36, 0.3);
      addRectFrame(0.15, -0.35, 3.16, 2.36, 1.05);
      for (const side of [-1, 1]) {
        addRectFrame(side * 1.68, 1.05, 1.36, 1.7, 0.3);
        addRectFrame(side * 1.68, 1.05, 1.36, 1.7, 0.96);
      }

      const lowHall = new THREE.Mesh(
        new THREE.BoxGeometry(3.04, 0.78, 2.24),
        mats.guardTowerRootMat,
      );
      lowHall.position.set(0.15, 0.39, -0.35);
      lowHall.castShadow = true;
      lowHall.receiveShadow = true;
      g.add(lowHall);

      const lowTowerBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9, 1.02, 0.96, 8),
        mats.guardTowerRootMat,
      );
      lowTowerBase.position.set(tx, 0.48, tz);
      lowTowerBase.castShadow = true;
      lowTowerBase.receiveShadow = true;
      g.add(lowTowerBase);

      // Central hall doorway posts & lintel
      for (const dx of [-0.46, 0.46]) {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.07, 0.085, 1.48, 6),
          mats.timberMat,
        );
        post.position.set(0.15 + dx, 0.74, 0.85);
        post.castShadow = true;
        g.add(post);
      }
      const lintel = new THREE.Mesh(
        new THREE.BoxGeometry(1.06, 0.12, 0.16),
        mats.timberMat,
      );
      lintel.position.set(0.15, 1.46, 0.85);
      lintel.castShadow = true;
      g.add(lintel);
    }

    if (woodDelivered >= 2) {
      // 2/5 logs: Tall left-rear watchtower timber frame & mast pole + main hall upper eaves ring
      const towerMast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.095, 4.95, 6),
        mats.timberMat,
      );
      towerMast.position.set(tx, 2.48, tz);
      towerMast.castShadow = true;
      g.add(towerMast);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const upright = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.075, 3.34, 6),
          mats.timberMat,
        );
        upright.position.set(tx + Math.cos(a) * 0.96, 1.67, tz + Math.sin(a) * 0.96);
        upright.castShadow = true;
        g.add(upright);
      }
      addRing(tx, 1.44, tz, 0.95, 0.055, 8);
      addRing(tx, 2.38, tz, 0.98, 0.055, 8);
      addRing(tx, 3.34, tz, 1.02, 0.06, 8);

      // Main longhouse corner wall studs & top eaves beam ring
      const hallCorners: Array<[number, number]> = [
        [-1.42, -1.52],
        [1.72, -1.52],
        [1.72, 0.82],
        [-1.42, 0.82],
      ];
      for (const [hx, hz] of hallCorners) {
        const stud = new THREE.Mesh(
          new THREE.CylinderGeometry(0.07, 0.085, 1.84, 6),
          mats.timberMat,
        );
        stud.position.set(hx, 0.92, hz);
        stud.castShadow = true;
        g.add(stud);
      }
      addRectFrame(0.15, -0.35, 3.16, 2.36, 1.82);
    }

    if (woodDelivered >= 3) {
      // 3/5 logs: Projecting front wing upper wall cages + main longhouse ridge pole & pitched rafters
      for (const side of [-1, 1]) {
        const wx = side * 1.68;
        const wz = 1.05;
        addRectFrame(wx, wz, 1.36, 1.7, 1.62);
        for (const sx of [-0.66, 0.66]) {
          for (const sz of [-0.83, 0.83]) {
            const stud = new THREE.Mesh(
              new THREE.CylinderGeometry(0.065, 0.08, 1.64, 6),
              mats.timberMat,
            );
            stud.position.set(wx + sx, 0.82, wz + sz);
            stud.castShadow = true;
            g.add(stud);
          }
        }
      }

      // Main longhouse roof ridge pole + gable posts + pitched timber rafters
      const ridge = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.11, 0.11),
        mats.timberMat,
      );
      ridge.position.set(0.15, 2.66, -0.35);
      ridge.castShadow = true;
      g.add(ridge);

      for (const rx of [-1.05, 0.15, 1.35]) {
        const kingPost = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.065, 0.86, 6),
          mats.timberMat,
        );
        kingPost.position.set(rx, 2.24, -0.35);
        kingPost.castShadow = true;
        g.add(kingPost);
      }

      for (const rx of [-1.15, -0.28, 0.58, 1.45]) {
        const ridgePt = new THREE.Vector3(rx, 2.66, -0.35);
        addStrut(new THREE.Vector3(rx, 1.8, -1.68), ridgePt, 0.05, 0.06);
        addStrut(new THREE.Vector3(rx, 1.8, 0.98), ridgePt, 0.05, 0.06);
      }
    }

    if (woodDelivered >= 4) {
      // 4/5 logs: Conical watchtower roof rafters & front wing hipped timber roof rafters
      const towerApex = new THREE.Vector3(tx, 4.95, tz);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addStrut(
          new THREE.Vector3(tx + Math.cos(a) * 1.38, 3.3, tz + Math.sin(a) * 1.38),
          towerApex,
          0.05,
          0.065,
        );
      }

      for (const side of [-1, 1]) {
        const wx = side * 1.68;
        const wz = 1.05;
        const wApex = new THREE.Vector3(wx, 2.4, wz);
        for (const sx of [-0.76, 0.76]) {
          for (const sz of [-0.94, 0.94]) {
            addStrut(
              new THREE.Vector3(wx + sx, 1.62, wz + sz),
              wApex,
              0.048,
              0.058,
            );
          }
        }
      }
    }

    if (woodDelivered >= 5) {
      // 5/5 logs: Watchtower roof purlin rings + main roof purlins + ridge parapet stakes (ready to hammer!)
      addRing(tx, 3.88, tz, 0.9, 0.05, 8);
      addRing(tx, 4.44, tz, 0.46, 0.045, 8);

      // Horizontal purlins along front & rear main longhouse roof slopes
      for (const zOff of [-0.98, 0.28]) {
        const purlin = new THREE.Mesh(
          new THREE.BoxGeometry(2.96, 0.08, 0.08),
          mats.fenceWoodMat,
        );
        purlin.position.set(0.15, 2.24, zOff);
        purlin.castShadow = true;
        g.add(purlin);
      }

      // Roof ridge timber parapet rail & stakes
      const parapetRail = new THREE.Mesh(
        new THREE.BoxGeometry(2.7, 0.08, 0.09),
        mats.fenceWoodMat,
      );
      parapetRail.position.set(0.2, 2.54, 0.32);
      parapetRail.castShadow = true;
      g.add(parapetRail);

      for (let i = 0; i < 7; i++) {
        const px = -1.08 + (i / 6) * 2.56;
        const picket = new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.048, 0.44, 5),
          mats.timberMat,
        );
        picket.position.set(px, 2.48, 0.32);
        picket.castShadow = true;
        g.add(picket);
      }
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
