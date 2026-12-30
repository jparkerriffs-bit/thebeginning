import * as THREE from 'three';

/**
 * General spawn-point monolith ring + its carved/stone pillar textures,
 * extracted from the retired matchmaker hut/terrain stack. Only used by
 * RoundWorldEngine for Reincarnation Circle spawn markers.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export type SpawnPillarTeam =
  | 'team1'
  | 'team2'
  | 'team3'
  | 'team4'
  | 'team5'
  | 'team6'
  | 'team7'
  | 'team8';

const SPAWN_PILLAR_PALETTES: Record<
  SpawnPillarTeam,
  { seed: number; stoneSeed: number; deep: string; mid: string; glow: string }
> = {
  team1: { seed: 9103, stoneSeed: 9203, deep: '#13279c', mid: '#2145d6', glow: '#3968ff' },
  team2: { seed: 9127, stoneSeed: 9227, deep: '#7a1118', mid: '#b81d29', glow: '#e03542' },
  team3: { seed: 9151, stoneSeed: 9251, deep: '#8c4c06', mid: '#d4870f', glow: '#ffd23f' },
  team4: { seed: 9173, stoneSeed: 9277, deep: '#0b4f26', mid: '#199447', glow: '#4ef289' },
  team5: { seed: 9199, stoneSeed: 9293, deep: '#8f2509', mid: '#d95b14', glow: '#ffaa2b' },
  team6: { seed: 9209, stoneSeed: 9311, deep: '#085447', mid: '#149e84', glow: '#38f0c8' },
  team7: { seed: 9221, stoneSeed: 9319, deep: '#5c103b', mid: '#a82068', glow: '#f25ca2' },
  team8: { seed: 9239, stoneSeed: 9337, deep: '#0c4678', mid: '#1f8ec9', glow: '#78e8ff' },
};
export function createSpawnPillarReliefTexture(
  team: SpawnPillarTeam,
): THREE.CanvasTexture {
  const width = 256;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const palette = SPAWN_PILLAR_PALETTES[team] ?? SPAWN_PILLAR_PALETTES.team1;
  const rand = mulberry32(palette.seed);

  const recessDeep = palette.deep;
  const recessMid = palette.mid;
  const recessGlow = palette.glow;

  const stoneHi = '#d3c894';
  const stoneMid = '#afa474';
  const stoneShadow = '#6c664a';
  const edgeMoss = '#6f785c';

  // Vibrant recessed tribal pigment base
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, recessGlow);
  bgGrad.addColorStop(0.5, recessMid);
  bgGrad.addColorStop(1, recessDeep);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle recessed pigment mottling
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(8,10,24,0.16)';
    ctx.fillRect(rand() * width, rand() * height, 4 + rand() * 14, 3 + rand() * 10);
  }

  // Helper to draw a beveled carved sandstone glyph polygon
  const drawCarvedBlock = (
    x: number,
    y: number,
    w: number,
    h: number,
    cutLeft = false,
  ) => {
    // Deep recessed drop shadow
    ctx.fillStyle = 'rgba(8, 12, 34, 0.52)';
    ctx.fillRect(x + 4, y + 5, w, h);

    // Main sandstone raised surface
    ctx.fillStyle = stoneMid;
    ctx.fillRect(x, y, w, h);

    // Upper-left chisel highlight
    ctx.fillStyle = stoneHi;
    ctx.fillRect(x, y, w, Math.max(4, h * 0.28));
    if (!cutLeft) {
      ctx.fillRect(x, y, Math.max(4, w * 0.16), h);
    }

    // Lower-right weathered shadow bevel
    ctx.fillStyle = stoneShadow;
    ctx.fillRect(x, y + h - Math.max(4, h * 0.22), w, Math.max(4, h * 0.22));
    ctx.fillRect(x + w - Math.max(3, w * 0.12), y, Math.max(3, w * 0.12), h);
  };

  // Stacked interlocking tribal relief bands (5 tiers down the pillar face)
  const tierCount = 5;
  const tierH = height / tierCount;
  const marginX = 20;
  const innerW = width - marginX * 2;

  for (let t = 0; t < tierCount; t++) {
    const ty = t * tierH + 8;
    const th = tierH - 14;
    const flip = t % 2 === 1;

    // Carved horizontal hooked bar / tribal key ledge (signature motif in reference)
    const barY = ty + th * 0.62;
    const barH = th * 0.24;
    drawCarvedBlock(marginX + 6, barY, innerW - 12, barH);

    // Recessed blue/red dots punched into the carved bar
    ctx.fillStyle = recessDeep;
    ctx.fillRect(marginX + 22, barY + barH * 0.28, 14, barH * 0.44);
    ctx.fillRect(width - marginX - 40, barY + barH * 0.28, 14, barH * 0.44);

    // Upper stepped angular spiral & hooked horn glyphs
    if (!flip) {
      // Left triangular/hooked motif
      drawCarvedBlock(marginX + 8, ty + 6, innerW * 0.44, th * 0.44);
      ctx.fillStyle = recessMid;
      ctx.fillRect(marginX + 22, ty + 18, innerW * 0.2, th * 0.18);
      ctx.fillStyle = stoneHi;
      ctx.fillRect(marginX + 28, ty + 23, 12, 10);

      // Right stepped L-hook
      drawCarvedBlock(marginX + innerW * 0.58, ty + 4, innerW * 0.38, th * 0.2);
      drawCarvedBlock(
        marginX + innerW * 0.76,
        ty + 4,
        innerW * 0.2,
        th * 0.48,
        true,
      );
      // Small carved stud inside hook
      drawCarvedBlock(marginX + innerW * 0.56, ty + th * 0.3, 22, 18);
    } else {
      // Mirrored tier for dynamic ancient carved rhythm
      drawCarvedBlock(marginX + 6, ty + 4, innerW * 0.38, th * 0.2);
      drawCarvedBlock(marginX + 6, ty + 4, innerW * 0.2, th * 0.48);
      drawCarvedBlock(marginX + innerW * 0.34, ty + th * 0.3, 22, 18);

      drawCarvedBlock(marginX + innerW * 0.48, ty + 6, innerW * 0.46, th * 0.44);
      ctx.fillStyle = recessMid;
      ctx.fillRect(marginX + innerW * 0.6, ty + 18, innerW * 0.2, th * 0.18);
      ctx.fillStyle = stoneHi;
      ctx.fillRect(marginX + innerW * 0.66, ty + 23, 12, 10);
    }
  }

  // Narrow weathered stone bevel frames along the left & right vertical rims
  for (const ex of [0, width - 16]) {
    ctx.fillStyle = stoneMid;
    ctx.fillRect(ex, 0, 16, height);
    for (let y = 0; y < height; y += 18) {
      ctx.fillStyle = rand() > 0.45 ? edgeMoss : stoneShadow;
      ctx.globalAlpha = 0.45;
      ctx.fillRect(ex, y, 16, 8 + rand() * 10);
    }
    ctx.globalAlpha = 1;
  }

  // Fine mineral grain & weathering across carved stone
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(255,250,230,0.09)' : 'rgba(20,18,12,0.12)';
    ctx.fillRect(rand() * width, rand() * height, 3, 3);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}
export function createSpawnPillarStoneTexture(
  team: SpawnPillarTeam,
): THREE.CanvasTexture {
  const width = 256;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const palette = SPAWN_PILLAR_PALETTES[team] ?? SPAWN_PILLAR_PALETTES.team1;
  const rand = mulberry32(palette.stoneSeed);

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0.0, '#a6a17e');
  grad.addColorStop(0.35, '#8c8d71');
  grad.addColorStop(0.75, '#7e8166');
  grad.addColorStop(1.0, '#5a5846');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Horizontal weathered sedimentary bands & carved stone seams
  const blockRows = 9;
  const rowH = height / blockRows;
  const stoneTones = ['#9d9878', '#898b6f', '#787e64', '#aba280', '#6d7058'];
  for (let r = 0; r < blockRows; r++) {
    const y = r * rowH;
    ctx.fillStyle = stoneTones[Math.floor(rand() * stoneTones.length)];
    ctx.globalAlpha = 0.65;
    ctx.fillRect(0, y + 3, width, rowH - 5);

    // Chisel highlight & crack shadow between strata
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#ddd4a8';
    ctx.fillRect(0, y + 3, width, 4);
    ctx.fillStyle = '#2d2c22';
    ctx.fillRect(0, y, width, 3);
  }

  // Mossy lichen patches & dark earthen weathering near base
  ctx.globalAlpha = 1;
  for (let i = 0; i < 65; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const rw = 10 + rand() * 34;
    const rh = 6 + rand() * 18;
    ctx.fillStyle =
      rand() > 0.45 ? 'rgba(84, 114, 72, 0.32)' : 'rgba(54, 48, 34, 0.28)';
    ctx.fillRect(x, y, rw, rh);
  }

  // Ground dirt/moss darkening at the very bottom foot
  const footGrad = ctx.createLinearGradient(0, height - 64, 0, height);
  footGrad.addColorStop(0, 'rgba(42, 34, 22, 0)');
  footGrad.addColorStop(1, 'rgba(42, 30, 18, 0.68)');
  ctx.fillStyle = footGrad;
  ctx.fillRect(0, height - 64, width, 64);

  // Fine mineral grain
  for (let i = 0; i < 1000; i++) {
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(255,250,235,0.08)' : 'rgba(20,18,14,0.14)';
    ctx.fillRect(rand() * width, rand() * height, 2.5, 2.5);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}
// CURVED CARVED STONE MONOLITH RING FOR GENERAL SPAWN POINT (REINCARNATION SITE)
// No brown/stone ground disc underneath — surrounds the General directly on the
// terrain with 8 inward-arching carved tribal stone monolith pillars.
// ============================================================================
function createCurvedMonolithPillarGeometry(): THREE.BufferGeometry {
  // Lower-profile curved tribal monolith profile (shorter height so the General stands clearly inside)
  const slices: Array<{
    y: number;
    zIn: number;
    zOut: number;
    hw: number;
    v: number;
  }> = [
    { y: -0.05, zIn: -0.16, zOut: 0.28, hw: 0.42, v: 0.0 },
    { y: 0.18, zIn: -0.11, zOut: 0.31, hw: 0.41, v: 0.16 },
    { y: 0.40, zIn: -0.09, zOut: 0.32, hw: 0.40, v: 0.34 },
    { y: 0.62, zIn: -0.14, zOut: 0.26, hw: 0.38, v: 0.52 },
    { y: 0.84, zIn: -0.25, zOut: 0.15, hw: 0.35, v: 0.70 },
    { y: 1.04, zIn: -0.38, zOut: 0.01, hw: 0.32, v: 0.86 },
    { y: 1.22, zIn: -0.52, zOut: -0.16, hw: 0.28, v: 1.0 },
  ];

  const positions: number[] = [];
  const uvs: number[] = [];
  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    uv0: [number, number],
    uv1: [number, number],
    uv2: [number, number],
    uv3: [number, number],
  ) => {
    positions.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
    uvs.push(...uv0, ...uv1, ...uv2, ...uv0, ...uv2, ...uv3);
  };

  // Group 0: Inner curved face (facing -Z toward the General at center) -> carved tribal relief
  const group0Start = 0;
  for (let i = 0; i < slices.length - 1; i++) {
    const a = slices[i];
    const b = slices[i + 1];
    // Outward normal points toward -Z (right-hand rule: +X -> -X at bottom, then up to top)
    pushQuad(
      [a.hw, a.y, a.zIn],
      [-a.hw, a.y, a.zIn],
      [-b.hw, b.y, b.zIn],
      [b.hw, b.y, b.zIn],
      [0, a.v],
      [1, a.v],
      [1, b.v],
      [0, b.v],
    );
  }
  const group0Count = positions.length / 3 - group0Start;

  // Group 1: Outer back face, left & right sides, top cap, and bottom cap -> weathered mossy stone
  const group1Start = positions.length / 3;
  for (let i = 0; i < slices.length - 1; i++) {
    const a = slices[i];
    const b = slices[i + 1];
    // Outer back face (+Z)
    pushQuad(
      [-a.hw, a.y, a.zOut],
      [a.hw, a.y, a.zOut],
      [b.hw, b.y, b.zOut],
      [-b.hw, b.y, b.zOut],
      [0, a.v],
      [1, a.v],
      [1, b.v],
      [0, b.v],
    );
    // Left side face (-X)
    pushQuad(
      [-a.hw, a.y, a.zIn],
      [-a.hw, a.y, a.zOut],
      [-b.hw, b.y, b.zOut],
      [-b.hw, b.y, b.zIn],
      [0, a.v],
      [0.55, a.v],
      [0.55, b.v],
      [0, b.v],
    );
    // Right side face (+X)
    pushQuad(
      [a.hw, a.y, a.zOut],
      [a.hw, a.y, a.zIn],
      [b.hw, b.y, b.zIn],
      [b.hw, b.y, b.zOut],
      [0, a.v],
      [0.55, a.v],
      [0.55, b.v],
      [0, b.v],
    );
  }

  // Top beveled cap (+Y)
  const top = slices[slices.length - 1];
  pushQuad(
    [-top.hw, top.y, top.zOut],
    [top.hw, top.y, top.zOut],
    [top.hw, top.y, top.zIn],
    [-top.hw, top.y, top.zIn],
    [0, 0.82],
    [1, 0.82],
    [1, 1],
    [0, 1],
  );

  // Bottom cap (-Y)
  const bot = slices[0];
  pushQuad(
    [-bot.hw, bot.y, bot.zIn],
    [bot.hw, bot.y, bot.zIn],
    [bot.hw, bot.y, bot.zOut],
    [-bot.hw, bot.y, bot.zOut],
    [0, 0],
    [1, 0],
    [1, 0.18],
    [0, 0.18],
  );

  const group1Count = positions.length / 3 - group1Start;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.addGroup(group0Start, group0Count, 0);
  geo.addGroup(group1Start, group1Count, 1);
  geo.computeVertexNormals();
  return geo;
}
export function createGeneralSpawnPointMesh(
  team:
    | 'team1'
    | 'team2'
    | 'team3'
    | 'team4'
    | 'team5'
    | 'team6'
    | 'team7'
    | 'team8' = 'team1',
): {
  group: THREE.Group;
} {
  const root = new THREE.Group();

  const reliefTex = createSpawnPillarReliefTexture(team);
  const stoneTex = createSpawnPillarStoneTexture(team);

  const reliefMat = new THREE.MeshStandardMaterial({
    map: reliefTex,
    roughness: 0.78,
    metalness: 0.08,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    roughness: 0.9,
    metalness: 0.04,
  });

  // Ring of 8 shorter inward-arching carved stone monolith totems surrounding the General
  const pillarGeo = createCurvedMonolithPillarGeometry();
  const pillarMats = [reliefMat, stoneMat];
  const pillarCount = 8;
  const ringRadius = 3.45;

  for (let i = 0; i < pillarCount; i++) {
    const angle = (i / pillarCount) * Math.PI * 2 + Math.PI / 8;
    const px = Math.cos(angle) * ringRadius;
    const pz = Math.sin(angle) * ringRadius;

    const pillar = new THREE.Mesh(pillarGeo, pillarMats);
    pillar.position.set(px, 0, pz);
    pillar.scale.set(1.04, 0.92, 1.04);
    // Rotate so local -Z (carved relief face & inward curve) faces straight toward (0, 0)
    pillar.rotation.y = Math.PI / 2 - angle;
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    root.add(pillar);
  }

  // Ring of weathered stones encircling the outside of the General Spawn totems
  const outerBoulderGeo = new THREE.DodecahedronGeometry(0.42, 0);
  const outerSlabGeo = new THREE.DodecahedronGeometry(0.32, 0);
  const outerStoneCount = 16;
  const outerRadius = ringRadius + 0.88;
  for (let i = 0; i < outerStoneCount; i++) {
    const angle = (i / outerStoneCount) * Math.PI * 2 + (i % 2 === 0 ? 0.04 : -0.05);
    const radialJitter = i % 2 === 0 ? 0.06 : 0.22;
    const r = outerRadius + radialJitter;
    const sx = Math.cos(angle) * r;
    const sz = Math.sin(angle) * r;

    const useLarger = i % 2 === 0;
    const stone = new THREE.Mesh(
      useLarger ? outerBoulderGeo : outerSlabGeo,
      stoneMat,
    );
    const scaleX = useLarger ? 1.15 + (i % 3) * 0.14 : 0.92 + (i % 3) * 0.12;
    const scaleY = useLarger ? 0.56 + (i % 3) * 0.08 : 0.44 + (i % 2) * 0.09;
    const scaleZ = useLarger ? 0.96 + ((i + 1) % 3) * 0.12 : 0.85 + (i % 3) * 0.1;
    stone.scale.set(scaleX, scaleY, scaleZ);
    stone.position.set(sx, scaleY * 0.24 - 0.04, sz);
    stone.rotation.set(
      ((i * 19) % 7) * 0.06 - 0.18,
      angle + ((i * 13) % 5) * 0.22,
      ((i * 11) % 5) * 0.05 - 0.12,
    );
    stone.castShadow = true;
    stone.receiveShadow = true;
    root.add(stone);
  }

  return { group: root };
}
