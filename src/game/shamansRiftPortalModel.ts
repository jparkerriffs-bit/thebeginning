import * as THREE from 'three';

/**
 * Procedural 3D Shamans Rift Stone Archway Portal.
 *
 * Matches the snowy Nordic portal reference:
 *  - Stacked weathered rough stone monolith pillars & massive cracked lintel
 *  - Glowing emerald-green carved Nordic runes across the lintel face
 *  - Snow caps draped along the top ridge, stone ledges, and ground slab
 *  - Pair of giant curved bull horns lashed to the sides of the lintel
 *  - Small weathered skulls resting on the snowy lintel & base
 *  - Longsword planted into the top-left stone & second sword lying at base
 *  - 4 cracked amber/yellow round wooden Viking shields with bosses on pillars
 *  - Swirling animated pale-icy-blue flame/vortex energy inside the arch
 *  - Grounded flush at y = 0, facing +Z.
 */

export interface ShamansRiftPortalModel {
  group: THREE.Group;
  vortexPlanes: THREE.Mesh[];
  vortexGlow: THREE.Sprite;
  runeMat: THREE.MeshStandardMaterial;
  emberPoints: THREE.Points;
  dispose: () => void;
}

interface PortalSharedTex {
  stoneMap: THREE.CanvasTexture;
  lintelRuneMap: THREE.CanvasTexture;
  lintelRuneEmissive: THREE.CanvasTexture;
  shieldMap: THREE.CanvasTexture;
  vortexMap: THREE.CanvasTexture;
  glowTex: THREE.CanvasTexture;
}

let cachedPortalTex: PortalSharedTex | null = null;

function finalizeTex(canvas: HTMLCanvasElement, srgb = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeStoneTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#8b7e6b';
  ctx.fillRect(0, 0, size, size);

  // Pitted porous stone speckles
  for (let i = 0; i < 420; i++) {
    const x = (i * 53) % size;
    const y = (i * 97) % size;
    const r = 1 + (i % 4);
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(54, 46, 36, 0.35)' : 'rgba(182, 170, 150, 0.25)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTex(c, true);
}

function makeLintelRuneTextures(): {
  map: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 192;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const e = document.createElement('canvas');
  e.width = w;
  e.height = h;
  const etx = e.getContext('2d')!;

  ctx.fillStyle = '#8f816d';
  ctx.fillRect(0, 0, w, h);
  etx.fillStyle = '#000000';
  etx.fillRect(0, 0, w, h);

  // Stone pits
  for (let i = 0; i < 380; i++) {
    const x = (i * 71) % w;
    const y = (i * 43) % h;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(48, 40, 30, 0.35)' : 'rgba(186, 176, 156, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, 1 + (i % 4), 0, Math.PI * 2);
    ctx.fill();
  }

  // Carved glowing Nordic green runes matching image 3
  const drawRunes = (g: CanvasRenderingContext2D, stroke: string, width: number) => {
    g.strokeStyle = stroke;
    g.lineWidth = width;
    g.lineCap = 'round';
    g.lineJoin = 'round';

    const runeXs = [110, 180, 250, 315, 385];
    runeXs.forEach((rx, idx) => {
      g.beginPath();
      g.moveTo(rx, 46);
      g.lineTo(rx, 146);
      if (idx === 0) {
        g.moveTo(rx - 18, 72);
        g.lineTo(rx, 54);
        g.lineTo(rx + 20, 86);
        g.moveTo(rx - 16, 114);
        g.lineTo(rx + 18, 130);
      } else if (idx === 1) {
        g.moveTo(rx - 18, 92);
        g.lineTo(rx + 18, 66);
        g.moveTo(rx - 14, 116);
        g.lineTo(rx + 16, 98);
      } else if (idx === 2) {
        g.moveTo(rx, 58);
        g.lineTo(rx + 22, 72);
        g.moveTo(rx, 94);
        g.lineTo(rx + 18, 108);
      } else if (idx === 3) {
        g.moveTo(rx - 16, 70);
        g.lineTo(rx + 18, 124);
        g.moveTo(rx + 16, 70);
        g.lineTo(rx - 18, 124);
      } else {
        g.moveTo(rx - 18, 68);
        g.lineTo(rx - 18, 134);
        g.moveTo(rx + 18, 64);
        g.lineTo(rx + 18, 134);
        g.moveTo(rx - 18, 98);
        g.lineTo(rx + 18, 98);
      }
      g.stroke();
    });
  };

  drawRunes(ctx, '#1b4735', 11);
  drawRunes(ctx, '#49c88c', 5);
  drawRunes(etx, '#2de094', 7);

  return {
    map: finalizeTex(c, true),
    emissive: finalizeTex(e, true),
  };
}

function makeShieldTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 128);
  grad.addColorStop(0, '#f5c842');
  grad.addColorStop(0.55, '#d69926');
  grad.addColorStop(0.88, '#8a692c');
  grad.addColorStop(1, '#544a34');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle wooden rings
  ctx.strokeStyle = 'rgba(72, 46, 14, 0.35)';
  ctx.lineWidth = 4;
  for (let r = 36; r <= 112; r += 26) {
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cracked gash line across the shield
  ctx.strokeStyle = '#24180b';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(64, 186);
  ctx.lineTo(132, 122);
  ctx.lineTo(192, 62);
  ctx.stroke();

  return finalizeTex(c, true);
}

function makeVortexTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 384;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // Soft icy-blue ethereal flame plumes rising inside the archway
  const baseGrad = ctx.createRadialGradient(128, 250, 12, 128, 230, 148);
  baseGrad.addColorStop(0, 'rgba(220, 248, 255, 0.92)');
  baseGrad.addColorStop(0.45, 'rgba(138, 214, 255, 0.68)');
  baseGrad.addColorStop(0.8, 'rgba(76, 158, 235, 0.28)');
  baseGrad.addColorStop(1, 'rgba(40, 96, 185, 0)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Swirling frost flame tongues
  for (let i = 0; i < 8; i++) {
    const px = 48 + (i / 7) * 160;
    const g = ctx.createLinearGradient(px, h - 10, px, 28 + (i % 3) * 28);
    g.addColorStop(0, 'rgba(218, 246, 255, 0.85)');
    g.addColorStop(0.5, 'rgba(130, 212, 255, 0.55)');
    g.addColorStop(1, 'rgba(110, 190, 255, 0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 18 + (i % 2) * 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px, h - 16);
    ctx.bezierCurveTo(
      px + Math.sin(i * 1.4) * 34,
      240,
      px - Math.cos(i * 1.2) * 28,
      135,
      128 + (px - 128) * 0.65,
      36 + (i % 3) * 26,
    );
    ctx.stroke();
  }

  return finalizeTex(c, true);
}

function makePortalGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(210, 246, 255, 0.82)');
  grad.addColorStop(0.45, 'rgba(110, 200, 255, 0.42)');
  grad.addColorStop(1, 'rgba(56, 130, 225, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return finalizeTex(c, true);
}

function getSharedPortalTextures(): PortalSharedTex {
  if (cachedPortalTex) return cachedPortalTex;
  const lintel = makeLintelRuneTextures();
  cachedPortalTex = {
    stoneMap: makeStoneTexture(),
    lintelRuneMap: lintel.map,
    lintelRuneEmissive: lintel.emissive,
    shieldMap: makeShieldTexture(),
    vortexMap: makeVortexTexture(),
    glowTex: makePortalGlowTexture(),
  };
  return cachedPortalTex;
}

export function createShamansRiftPortal(scale = 1.0): ShamansRiftPortalModel {
  const tex = getSharedPortalTextures();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.stoneMap,
      roughness: 0.92,
      metalness: 0.04,
    }),
  );
  const runeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.lintelRuneMap,
      emissive: 0x35e69a,
      emissiveMap: tex.lintelRuneEmissive,
      emissiveIntensity: 0.72,
      roughness: 0.84,
      metalness: 0.06,
    }),
  );
  const snowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeef5fc,
      roughness: 0.82,
      metalness: 0.02,
    }),
  );
  const hornMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8f6b43,
      roughness: 0.62,
      metalness: 0.08,
    }),
  );
  const wrapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x454a3a,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const skullMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc2b9a5,
      roughness: 0.72,
      metalness: 0.04,
    }),
  );
  const shieldMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.shieldMap,
      roughness: 0.68,
      metalness: 0.14,
    }),
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9aa6b4,
      roughness: 0.34,
      metalness: 0.82,
    }),
  );
  const hiltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4c246,
      roughness: 0.4,
      metalness: 0.72,
    }),
  );
  const gripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x346b4b,
      roughness: 0.78,
      metalness: 0.05,
    }),
  );

  const group = new THREE.Group();
  group.scale.setScalar(scale);

  const addMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(trackGeo(geo), mat);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // Base stone plinth seated flush at y = 0
  const baseSlab = addMesh(group, new THREE.BoxGeometry(5.2, 0.42, 1.9), stoneMat);
  baseSlab.position.set(0, 0.21, 0);
  const baseSnow = addMesh(group, new THREE.BoxGeometry(3.8, 0.12, 1.45), snowMat);
  baseSnow.position.set(0.1, 0.44, 0.05);

  // Stacked rough stone pillars (left & right)
  const buildPillar = (side: -1 | 1) => {
    const stoneSpecs = [
      { y: 0.9, sx: 1.42, sy: 0.96, sz: 1.28, xOff: side * 0.1, rz: side * 0.05 },
      { y: 1.82, sx: 1.28, sy: 0.95, sz: 1.18, xOff: 0, rz: side * -0.06 },
      { y: 2.75, sx: 1.34, sy: 0.96, sz: 1.22, xOff: side * 0.05, rz: side * 0.04 },
      { y: 3.68, sx: 1.22, sy: 0.92, sz: 1.16, xOff: -side * 0.04, rz: side * -0.05 },
    ];
    for (const s of stoneSpecs) {
      const rock = addMesh(
        group,
        new THREE.DodecahedronGeometry(0.68, 1),
        stoneMat,
      );
      rock.scale.set(s.sx, s.sy * 0.78, s.sz);
      rock.position.set(side * 1.78 + s.xOff, s.y, 0);
      rock.rotation.z = s.rz;

      // Snow cap clinging to ledge of each stacked rock
      const cap = addMesh(
        group,
        new THREE.SphereGeometry(0.55, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.45),
        snowMat,
      );
      cap.scale.set(s.sx * 0.85, 0.36, s.sz * 0.82);
      cap.position.set(side * 1.78 + s.xOff, s.y + 0.36, 0.04);
    }
  };
  buildPillar(-1);
  buildPillar(1);

  // Massive rune-carved top lintel arch beam
  const lintel = addMesh(group, new THREE.BoxGeometry(5.1, 1.55, 1.36), runeMat);
  lintel.position.set(0, 4.48, 0);

  // Rounded jagged boulder ends capping the lintel
  for (const side of [-1, 1] as const) {
    const endRock = addMesh(
      group,
      new THREE.DodecahedronGeometry(0.92, 1),
      stoneMat,
    );
    endRock.scale.set(1.05, 0.86, 0.85);
    endRock.position.set(side * 2.25, 4.45, -0.02);
  }

  // Thick snow drift blanketing the top lintel arch
  const topSnow = addMesh(group, new THREE.BoxGeometry(4.65, 0.36, 1.38), snowMat);
  topSnow.position.set(0, 5.26, 0.02);
  for (const sx of [-1.8, -0.9, 0, 0.9, 1.8]) {
    const mound = addMesh(
      group,
      new THREE.SphereGeometry(0.62, 10, 8),
      snowMat,
    );
    mound.scale.set(1.2, 0.46, 0.98);
    mound.position.set(sx, 5.34 + (Math.abs(sx) < 1 ? 0.08 : 0), 0.02);
  }

  // Giant curved bull horns jutting from both ends of the top lintel
  for (const side of [-1, 1] as const) {
    const hornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 2.45, 4.5, 0.0),
      new THREE.Vector3(side * 3.15, 4.65, 0.06),
      new THREE.Vector3(side * 3.5, 5.25, 0.08),
      new THREE.Vector3(side * 3.68, 6.08, 0.04),
    ]);
    addMesh(
      group,
      new THREE.TubeGeometry(hornCurve, 16, 0.16, 8, false),
      hornMat,
    );
    // Horn tip cone
    const tip = addMesh(group, new THREE.ConeGeometry(0.11, 0.56, 8), hornMat);
    tip.position.set(side * 3.72, 6.26, 0.03);
    tip.rotation.z = side * -0.18;

    // Lashed rope wrap collar
    for (let w = 0; w < 2; w++) {
      const collar = addMesh(
        group,
        new THREE.TorusGeometry(0.22, 0.045, 6, 10),
        wrapMat,
      );
      collar.rotation.y = Math.PI / 2;
      collar.position.set(side * (2.58 + w * 0.14), 4.52, 0);
    }
  }

  // Small weathered skulls resting on the snowy lintel & base
  const placeSkull = (x: number, y: number, z: number, ry = 0, sc = 1) => {
    const sGroup = new THREE.Group();
    sGroup.position.set(x, y, z);
    sGroup.rotation.y = ry;
    sGroup.scale.setScalar(sc);
    const cranium = addMesh(
      sGroup,
      new THREE.SphereGeometry(0.18, 8, 8),
      skullMat,
    );
    cranium.scale.set(0.95, 1.0, 1.1);
    const jaw = addMesh(
      sGroup,
      new THREE.BoxGeometry(0.16, 0.12, 0.16),
      skullMat,
    );
    jaw.position.set(0, -0.1, 0.09);
    group.add(sGroup);
  };
  placeSkull(-0.75, 5.56, 0.25, 0.25, 1.0);
  placeSkull(0.15, 5.62, 0.2, -0.15, 0.95);
  placeSkull(1.15, 5.52, 0.18, -0.35, 1.0);
  placeSkull(-0.22, 0.56, 0.62, 0.3, 0.85);
  placeSkull(1.15, 0.68, 0.52, -0.45, 0.82);

  // Two Nordic longswords: one planted into top-left stone, one lying on base
  const buildSword = (pos: THREE.Vector3, rot: THREE.Euler) => {
    const sw = new THREE.Group();
    sw.position.copy(pos);
    sw.rotation.copy(rot);
    const blade = addMesh(
      sw,
      new THREE.BoxGeometry(0.095, 1.38, 0.03),
      steelMat,
    );
    blade.position.y = 0.69;
    const guard = addMesh(
      sw,
      new THREE.BoxGeometry(0.46, 0.075, 0.07),
      hiltMat,
    );
    guard.position.y = 1.4;
    const grip = addMesh(
      sw,
      new THREE.CylinderGeometry(0.042, 0.042, 0.36, 6),
      gripMat,
    );
    grip.position.y = 1.62;
    const pommel = addMesh(
      sw,
      new THREE.SphereGeometry(0.065, 8, 8),
      hiltMat,
    );
    pommel.position.y = 1.84;
    group.add(sw);
  };
  buildSword(
    new THREE.Vector3(-1.42, 3.85, 0.72),
    new THREE.Euler(0.08, 0.1, -0.22),
  );
  buildSword(
    new THREE.Vector3(-0.18, 0.48, 0.42),
    new THREE.Euler(0.0, 0.12, -1.52),
  );

  // 4 cracked amber/yellow round wooden Viking shields mounted to pillar sides
  const shieldPlacements = [
    { x: -1.48, y: 2.68, z: 0.78, ry: 0.18, r: 0.56 },
    { x: -1.96, y: 0.94, z: 0.74, ry: -0.2, r: 0.46 },
    { x: 1.92, y: 1.86, z: 0.74, ry: -0.18, r: 0.52 },
    { x: 2.08, y: 0.92, z: 0.72, ry: 0.2, r: 0.5 },
  ];
  for (const sp of shieldPlacements) {
    const sh = addMesh(
      group,
      new THREE.CylinderGeometry(sp.r, sp.r, 0.1, 18),
      shieldMat,
    );
    sh.rotation.x = Math.PI / 2;
    sh.rotation.z = sp.ry;
    sh.position.set(sp.x, sp.y, sp.z);
    const boss = addMesh(
      group,
      new THREE.SphereGeometry(sp.r * 0.22, 10, 8),
      hiltMat,
    );
    boss.position.set(sp.x, sp.y, sp.z + 0.06);
  }

  // Swirling ethereal icy-blue energy flame veil inside the portal opening
  const vortexPlanes: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const vMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: tex.vortexMap,
        transparent: true,
        opacity: i === 0 ? 0.88 : 0.62,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const plane = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(2.55, 3.38)),
      vMat,
    );
    plane.position.set(0, 2.08, i === 0 ? 0.02 : -0.18);
    group.add(plane);
    vortexPlanes.push(plane);
  }

  const vortexGlowMat = trackMat(
    new THREE.SpriteMaterial({
      map: tex.glowTex,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const vortexGlow = new THREE.Sprite(vortexGlowMat);
  vortexGlow.position.set(0, 2.1, 0.08);
  vortexGlow.scale.set(3.8, 4.4, 1);
  group.add(vortexGlow);

  // Floating icy-blue portal ember particles
  const pCount = 24;
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 2.4;
    pPos[i * 3 + 1] = 0.55 + Math.random() * 3.1;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 0.9;
  }
  const pGeo = trackGeo(new THREE.BufferGeometry());
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xbef0ff,
      size: 0.18,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const emberPoints = new THREE.Points(pGeo, pMat);
  group.add(emberPoints);

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };

  return {
    group,
    vortexPlanes,
    vortexGlow,
    runeMat,
    emberPoints,
    dispose,
  };
}

export function animateShamansRiftPortal(
  model: ShamansRiftPortalModel,
  elapsed: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.4);
  model.runeMat.emissiveIntensity = 0.55 + pulse * 0.55;

  if (model.vortexPlanes[0]) {
    model.vortexPlanes[0].scale.set(
      0.96 + Math.sin(elapsed * 3.1) * 0.05,
      0.97 + Math.cos(elapsed * 2.4) * 0.05,
      1,
    );
  }
  if (model.vortexPlanes[1]) {
    model.vortexPlanes[1].scale.set(
      1.0 + Math.cos(elapsed * 2.7) * 0.07,
      0.94 + Math.sin(elapsed * 3.6) * 0.06,
      1,
    );
  }

  const gScale = 3.55 + pulse * 0.55;
  model.vortexGlow.scale.set(gScale, gScale * 1.15, 1);
  (model.vortexGlow.material as THREE.SpriteMaterial).opacity =
    0.48 + pulse * 0.28;

  const posAttr = model.emberPoints.geometry.getAttribute(
    'position',
  ) as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    let y = posAttr.getY(i) + 0.012;
    if (y > 3.7) y = 0.55;
    posAttr.setY(i, y);
    posAttr.setX(
      i,
      posAttr.getX(i) + Math.sin(elapsed * 1.8 + i * 1.3) * 0.002,
    );
  }
  posAttr.needsUpdate = true;
}
