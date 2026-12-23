import * as THREE from 'three';

/**
 * Procedural 3D Tribal Stick-Built & Bamboo Hut models across all 3 hut stages
 * (1 = Small Bamboo Hut, 2 = Medium Stacked-Log Hut, 3 = Large Chief's Log &
 * Bamboo Lodge) and all 8 tribe teams.
 *
 * Designed directly from the tribal bamboo & log hut reference:
 *  - Stage 1: Vertical golden-green bamboo pole walls, team-accented bamboo
 *    corner posts, doorway frame & heavy ridge beam, sloped overhanging thatch
 *    & stick gable roof with jagged eaves, recessed dark doorway & side window.
 *  - Stage 2: Stacked horizontal round timber logs with notched corner joints,
 *    heavy timber doorway & ridge beam, protruding gable cross-poles, layered
 *    thatch/stick roof, rope X-lashings, side window & glowing hearth doorway.
 *  - Stage 3: Grand two-tier tribal lodge combining stacked log ground walls
 *    with a bamboo upper loft, double overhanging thatch roofs, carved horn/totem
 *    ridge finials, twin tribe cloth banners, flanking stick pillars & warm glow.
 *
 * Grounded at y = 0 with doorway facing +Z to match HutSystem doorPosition.
 */

const TEAM_ACCENT_HEX: Record<number, number> = {
  1: 0x3b86e0, // Blue
  2: 0xb82b2b, // Red
  3: 0xd9a828, // Yellow
  4: 0x5da832, // Green (matches bamboo green accent!)
  5: 0xe67c22, // Solar
  6: 0x2ca686, // Jade
  7: 0x7b3fb8, // Dread
  8: 0x7ac5e0, // Glacier
};

interface SharedTribalHutTextures {
  bambooMap: THREE.CanvasTexture;
  bambooBump: THREE.CanvasTexture;
  logMap: THREE.CanvasTexture;
  logBump: THREE.CanvasTexture;
  thatchMap: THREE.CanvasTexture;
  thatchBump: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
}

let cachedHutTex: SharedTribalHutTextures | null = null;

function finalizeColor(
  c: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = 4;
  return t;
}

function finalizeData(
  c: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = 4;
  return t;
}

function makeBambooTextures(): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const btx = b.getContext('2d')!;
  btx.fillStyle = '#808080';
  btx.fillRect(0, 0, size, size);

  const poles = 8;
  const pw = size / poles;
  for (let i = 0; i < poles; i++) {
    const x = i * pw;
    const toneShift = (i % 3) * 10 - 10;
    const g = ctx.createLinearGradient(x, 0, x + pw, 0);
    g.addColorStop(0, '#5d6331');
    g.addColorStop(0.25, `rgb(${182 + toneShift}, ${172 + toneShift}, 94)`);
    g.addColorStop(0.55, `rgb(${198 + toneShift}, ${188 + toneShift}, 106)`);
    g.addColorStop(0.85, `rgb(${132 + toneShift}, ${134 + toneShift}, 68)`);
    g.addColorStop(1, '#4c5226');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, pw, size);

    // Bump roundness per pole
    const bg = btx.createLinearGradient(x, 0, x + pw, 0);
    bg.addColorStop(0, '#282828');
    bg.addColorStop(0.5, '#eaeaea');
    bg.addColorStop(1, '#282828');
    btx.fillStyle = bg;
    btx.fillRect(x, 0, pw, size);

    // Bamboo internode rings staggered per stalk
    const offset = ((i * 37) % 64);
    for (let y = offset; y < size; y += 64) {
      ctx.fillStyle = 'rgba(56, 62, 24, 0.72)';
      ctx.fillRect(x, y, pw, 4);
      ctx.fillStyle = 'rgba(232, 224, 152, 0.45)';
      ctx.fillRect(x, y + 4, pw, 2);

      btx.fillStyle = '#363636';
      btx.fillRect(x, y, pw, 4);
      btx.fillStyle = '#f8f8f8';
      btx.fillRect(x, y + 4, pw, 3);
    }
  }

  return { map: finalizeColor(c), bump: finalizeData(b) };
}

function makeLogTextures(): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const btx = b.getContext('2d')!;
  btx.fillStyle = '#808080';
  btx.fillRect(0, 0, size, size);

  const logs = 7;
  const lh = size / logs;
  for (let i = 0; i < logs; i++) {
    const y = i * lh;
    const shift = ((i * 19) % 24) - 12;
    const g = ctx.createLinearGradient(0, y, 0, y + lh);
    g.addColorStop(0, '#3a2414');
    g.addColorStop(0.22, `rgb(${132 + shift}, ${90 + Math.round(shift * 0.6)}, 52)`);
    g.addColorStop(0.5, `rgb(${152 + shift}, ${106 + Math.round(shift * 0.6)}, 62)`);
    g.addColorStop(0.84, `rgb(${102 + shift}, ${68 + Math.round(shift * 0.5)}, 38)`);
    g.addColorStop(1, '#2b180b');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, size, lh);

    // Subtle bark grain lines
    ctx.strokeStyle = 'rgba(42, 24, 12, 0.25)';
    ctx.lineWidth = 1.5;
    for (let s = 0; s < 5; s++) {
      const sy = y + 6 + (s / 5) * (lh - 12);
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.bezierCurveTo(85, sy + ((s % 2) * 4 - 2), 170, sy - ((s % 2) * 3 - 1.5), size, sy);
      ctx.stroke();
    }

    const bg = btx.createLinearGradient(0, y, 0, y + lh);
    bg.addColorStop(0, '#222222');
    bg.addColorStop(0.5, '#efefef');
    bg.addColorStop(1, '#222222');
    btx.fillStyle = bg;
    btx.fillRect(0, y, size, lh);
  }

  return { map: finalizeColor(c), bump: finalizeData(b) };
}

function makeThatchTextures(): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const btx = b.getContext('2d')!;
  btx.fillStyle = '#808080';
  btx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#7d6237';
  ctx.fillRect(0, 0, size, size);

  // Horizontal overlapping stick/thatch bundle courses (matches reference roof!)
  const rows = 10;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    // Shadow line under each course
    ctx.fillStyle = 'rgba(38, 26, 12, 0.56)';
    ctx.fillRect(0, y + rh - 5, size, 5);
    btx.fillStyle = '#383838';
    btx.fillRect(0, y + rh - 5, size, 5);

    for (let x = 0; x < size; x += 6) {
      const shade = ((x * 13 + r * 31) % 36) - 18;
      ctx.fillStyle = `rgb(${176 + shade}, ${148 + Math.round(shade * 0.8)}, ${82 + Math.round(shade * 0.5)})`;
      ctx.fillRect(x, y, 4, rh - 3 + ((x + r) % 4));

      btx.fillStyle = x % 12 === 0 ? '#d8d8d8' : '#a4a4a4';
      btx.fillRect(x, y, 4, rh - 4);
    }

    // Occasional horizontal stick lash pole across the thatch
    if (r % 3 === 1) {
      ctx.fillStyle = 'rgba(72, 48, 24, 0.72)';
      ctx.fillRect(0, y + 2, size, 4);
    }
  }

  return { map: finalizeColor(c, 1.5, 1.2), bump: finalizeData(b, 1.5, 1.2) };
}

function makeBarkTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#6b4928';
  ctx.fillRect(0, 0, size, size);
  for (let x = 0; x < size; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? '#4d3219' : '#855e36';
    ctx.fillRect(x, 0, 3, size);
  }
  return finalizeColor(c);
}

function getSharedTribalHutTextures(): SharedTribalHutTextures {
  if (cachedHutTex) return cachedHutTex;
  const bamboo = makeBambooTextures();
  const log = makeLogTextures();
  const thatch = makeThatchTextures();
  cachedHutTex = {
    bambooMap: bamboo.map,
    bambooBump: bamboo.bump,
    logMap: log.map,
    logBump: log.bump,
    thatchMap: thatch.map,
    thatchBump: thatch.bump,
    barkMap: makeBarkTexture(),
  };
  return cachedHutTex;
}

/**
 * Builds a procedural stick-built tribal hut for the given stage (1, 2, or 3)
 * and team (1..8). Doorway always faces +Z.
 */
export function createTribalHutModel(
  stage: 1 | 2 | 3,
  team: number,
): THREE.Group {
  const tex = getSharedTribalHutTextures();
  const accentHex = TEAM_ACCENT_HEX[team] ?? TEAM_ACCENT_HEX[4];
  const group = new THREE.Group();

  const bambooWallMat = new THREE.MeshStandardMaterial({
    map: tex.bambooMap,
    bumpMap: tex.bambooBump,
    bumpScale: 0.06,
    roughness: 0.78,
    metalness: 0.04,
  });
  const logWallMat = new THREE.MeshStandardMaterial({
    map: tex.logMap,
    bumpMap: tex.logBump,
    bumpScale: 0.08,
    roughness: 0.86,
    metalness: 0.03,
  });
  const thatchMat = new THREE.MeshStandardMaterial({
    map: tex.thatchMap,
    bumpMap: tex.thatchBump,
    bumpScale: 0.09,
    roughness: 0.92,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const poleMat = new THREE.MeshStandardMaterial({
    map: tex.barkMap,
    roughness: 0.84,
    metalness: 0.04,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.62,
    metalness: 0.08,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0xc8a46e,
    roughness: 0.9,
    metalness: 0.02,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x6c675e,
    roughness: 0.94,
    metalness: 0.02,
  });
  const darkInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x160f09,
    roughness: 1.0,
    metalness: 0.0,
  });
  const hearthGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff9b38,
    transparent: true,
    opacity: 0.72,
  });

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    parent: THREE.Object3D = group,
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  const addPole = (
    rTop: number,
    rBot: number,
    len: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rx = 0,
    ry = 0,
    rz = 0,
    parent: THREE.Object3D = group,
  ) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 7), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  /**
   * Builds a sloped stick-and-thatch gable roof with overhanging eaves,
   * jagged individual thatch/stick rafters, and a prominent ridge beam!
   */
  const addStickGableRoof = (
    width: number,
    depth: number,
    baseY: number,
    peakH: number,
    overhangX: number,
    overhangZ: number,
    ridgeMat: THREE.Material,
    rafterMat: THREE.Material,
    parent: THREE.Object3D = group,
  ) => {
    const halfD = depth * 0.5 + overhangZ;
    const slopeLen = Math.hypot(halfD, peakH);
    const slopeAngle = Math.atan2(peakH, halfD);
    const roofW = width + overhangX * 2;

    // Two pitched thatch roof planes
    for (const side of [-1, 1] as const) {
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(roofW, 0.14, slopeLen),
        thatchMat,
      );
      panel.position.set(0, baseY + peakH * 0.5, side * (halfD * 0.5));
      panel.rotation.x = side * slopeAngle;
      panel.castShadow = true;
      panel.receiveShadow = true;
      parent.add(panel);

      // Individual projecting stick/bamboo rafters resting along the roof slope
      const rafterCount = Math.max(5, Math.round(roofW * 2.1));
      for (let i = 0; i < rafterCount; i++) {
        const rx = -roofW * 0.46 + (i / (rafterCount - 1)) * (roofW * 0.92);
        const stick = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.068, slopeLen + 0.16, 6),
          rafterMat,
        );
        stick.position.set(rx, baseY + peakH * 0.5 + 0.09, side * (halfD * 0.5));
        stick.rotation.x = Math.PI / 2 + side * slopeAngle;
        stick.castShadow = true;
        parent.add(stick);
      }

      // Jagged overhanging stick/thatch eave fringe blocks
      const eaveCount = Math.max(6, Math.round(roofW * 2.5));
      for (let i = 0; i < eaveCount; i++) {
        const ex = -roofW * 0.46 + (i / (eaveCount - 1)) * (roofW * 0.92);
        const toothLen = 0.14 + (i % 3) * 0.07;
        const tooth = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.11, toothLen),
          thatchMat,
        );
        tooth.position.set(ex, baseY + 0.02, side * (halfD + toothLen * 0.25));
        tooth.rotation.x = side * slopeAngle;
        tooth.castShadow = true;
        parent.add(tooth);
      }

      // Horizontal rope-lashed bamboo purlin pole across each slope
      const purlin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.048, roofW + 0.24, 6),
        poleMat,
      );
      purlin.rotation.z = Math.PI / 2;
      purlin.position.set(0, baseY + peakH * 0.45 + 0.13, side * (halfD * 0.55));
      purlin.castShadow = true;
      parent.add(purlin);
    }

    // Thick team-colored / carved ridge beam along peak
    const ridge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, roofW + 0.42, 7),
      ridgeMat,
    );
    ridge.rotation.z = Math.PI / 2;
    ridge.position.set(0, baseY + peakH + 0.07, 0);
    ridge.castShadow = true;
    parent.add(ridge);

    // Gable crossed stick horns at left & right ends
    for (const sx of [-1, 1] as const) {
      const gx = sx * (width * 0.5 + 0.06);
      for (const tilt of [-0.42, 0.42] as const) {
        addPole(0.055, 0.07, 0.72, gx, baseY + peakH + 0.22, tilt * 0.28, poleMat, tilt, 0, 0, parent);
      }
      // Rope lashing knot binding gable X-poles
      const knot = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.028, 6, 8), ropeMat);
      knot.rotation.y = Math.PI / 2;
      knot.position.set(gx, baseY + peakH + 0.08, 0);
      parent.add(knot);
    }
  };

  /**
   * Builds a recessed doorway on the +Z front wall with framed posts, lintel,
   * stone threshold step, and subtle warm interior ember glow.
   */
  const addDoorway = (
    frontZ: number,
    doorW: number,
    doorH: number,
    frameMat: THREE.Material,
  ) => {
    // Deep recessed dark doorway interior
    addBox(doorW, doorH, 0.24, 0, doorH * 0.5, frontZ + 0.02, darkInteriorMat);
    // Warm cozy hearth glow inside doorway
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(doorW * 0.72, doorH * 0.52),
      hearthGlowMat,
    );
    glow.position.set(0, doorH * 0.36, frontZ + 0.05);
    group.add(glow);

    // Thick side posts & lintel frame
    for (const sx of [-1, 1] as const) {
      addPole(0.09, 0.1, doorH + 0.18, sx * (doorW * 0.5 + 0.08), (doorH + 0.18) * 0.5, frontZ + 0.12, frameMat);
    }
    const lintel = addPole(
      0.095,
      0.095,
      doorW + 0.44,
      0,
      doorH + 0.12,
      frontZ + 0.13,
      frameMat,
      0,
      0,
      Math.PI / 2,
    );
    void lintel;

    // Flat weathered stone threshold step
    addBox(doorW + 0.46, 0.12, 0.42, 0, 0.06, frontZ + 0.28, stoneMat);
  };

  /**
   * Builds a recessed stick-framed side window with crossbars.
   */
  const addSideWindow = (x: number, y: number, z: number, sideDir: -1 | 1) => {
    addBox(0.14, 0.56, 0.62, x + sideDir * 0.02, y, z, darkInteriorMat);
    addBox(0.18, 0.08, 0.76, x + sideDir * 0.06, y + 0.3, z, poleMat);
    addBox(0.18, 0.08, 0.76, x + sideDir * 0.06, y - 0.3, z, poleMat);
    addBox(0.18, 0.62, 0.08, x + sideDir * 0.06, y, z - 0.33, poleMat);
    addBox(0.18, 0.62, 0.08, x + sideDir * 0.06, y, z + 0.33, poleMat);
    addBox(0.16, 0.56, 0.055, x + sideDir * 0.07, y, z, poleMat);
  };

  /**
   * Adds triangular gable fill walls on left & right ends under the pitched roof.
   */
  const addGableEnds = (
    w: number,
    d: number,
    baseY: number,
    peakH: number,
    mat: THREE.Material,
  ) => {
    const shape = new THREE.Shape();
    shape.moveTo(-d * 0.5, 0);
    shape.lineTo(d * 0.5, 0);
    shape.lineTo(0, peakH);
    shape.closePath();

    const gGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false });
    gGeo.rotateY(Math.PI / 2);
    for (const sx of [-1, 1] as const) {
      const gable = new THREE.Mesh(gGeo, mat);
      gable.position.set(sx * (w * 0.5) - (sx === -1 ? 0.08 : 0.08), baseY, 0);
      gable.castShadow = true;
      gable.receiveShadow = true;
      group.add(gable);
    }
  };

  // =========================================================================
  // STAGE 1: SMALL TRIBAL BAMBOO & STICK HUT (matches left hut in image!)
  // =========================================================================
  if (stage === 1) {
    const w = 2.45;
    const h = 1.56;
    const d = 2.08;

    // Grounded stone skirt base so hut sits cleanly on sloped terrain
    addBox(w + 0.24, 0.26, d + 0.24, 0, 0.04, 0, stoneMat);
    // Main vertical bamboo wall body
    addBox(w, h, d, 0, h * 0.5 + 0.06, 0, bambooWallMat);
    addGableEnds(w, d, h + 0.06, 1.15, bambooWallMat);

    // Individual protruding vertical bamboo stalks along corners & front accents
    for (const sx of [-1, 1] as const) {
      for (const sz of [-1, 1] as const) {
        addPole(
          0.11,
          0.125,
          h + 0.26,
          sx * (w * 0.5 + 0.04),
          h * 0.5 + 0.12,
          sz * (d * 0.5 + 0.04),
          accentMat,
        );
        // Rope lashing ring at top corner
        const lash = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 6, 8), ropeMat);
        lash.rotation.x = Math.PI / 2;
        lash.position.set(sx * (w * 0.5 + 0.04), h - 0.05, sz * (d * 0.5 + 0.04));
        group.add(lash);
      }
    }

    // Thick tribe-colored bamboo doorway & stone step facing +Z
    addDoorway(d * 0.5, 0.86, 1.16, accentMat);
    // Recessed stick-framed side windows
    addSideWindow(-w * 0.5, 0.92, 0.0, -1);
    addSideWindow(w * 0.5, 0.92, 0.0, 1);

    // Overhanging stick & thatch gable roof with tribe-colored bamboo ridge beam
    addStickGableRoof(w, d, h + 0.06, 1.15, 0.36, 0.42, accentMat, poleMat);
    return group;
  }

  // =========================================================================
  // STAGE 2: MEDIUM STACKED-LOG TRIBAL HUT (matches right hut in image!)
  // =========================================================================
  if (stage === 2) {
    const w = 2.96;
    const h = 1.88;
    const d = 2.48;

    addBox(w + 0.28, 0.3, d + 0.28, 0, 0.05, 0, stoneMat);
    addBox(w, h, d, 0, h * 0.5 + 0.08, 0, logWallMat);
    addGableEnds(w, d, h + 0.08, 1.38, logWallMat);

    // Authentic interlocking stacked round log corners poking out past walls!
    for (const sx of [-1, 1] as const) {
      for (const sz of [-1, 1] as const) {
        addPole(
          0.115,
          0.13,
          h + 0.26,
          sx * (w * 0.5 + 0.05),
          h * 0.5 + 0.14,
          sz * (d * 0.5 + 0.05),
          poleMat,
        );
        // Protruding notched log ends staggered up each corner
        for (let r = 0; r < 5; r++) {
          const ly = 0.28 + r * 0.36;
          addPole(
            0.09,
            0.09,
            0.42,
            sx * (w * 0.5 + 0.12),
            ly,
            sz * (d * 0.5 - 0.02),
            poleMat,
            0,
            0,
            Math.PI / 2,
          );
          addPole(
            0.09,
            0.09,
            0.42,
            sx * (w * 0.5 - 0.02),
            ly + 0.16,
            sz * (d * 0.5 + 0.12),
            poleMat,
            Math.PI / 2,
            0,
            0,
          );
        }
      }
    }

    // Porch awning sticks flanking the front door
    for (const sx of [-1, 1] as const) {
      addPole(0.08, 0.095, 1.48, sx * 0.72, 0.74, d * 0.5 + 0.52, poleMat);
      const brace = addPole(
        0.06,
        0.06,
        0.72,
        sx * 0.72,
        1.48,
        d * 0.5 + 0.26,
        accentMat,
        Math.PI / 2 - 0.22,
        0,
        0,
      );
      void brace;
    }

    // Framed front doorway with team-colored accent lintel
    addDoorway(d * 0.5, 0.98, 1.32, accentMat);
    addSideWindow(-w * 0.5, 1.05, 0.0, -1);
    addSideWindow(w * 0.5, 1.05, 0.0, 1);

    // Overhanging stick & thatch gable roof
    addStickGableRoof(w, d, h + 0.08, 1.38, 0.42, 0.48, accentMat, poleMat);
    return group;
  }

  // =========================================================================
  // STAGE 3: LARGE CHIEF'S TRIBAL LOG & BAMBOO LODGE
  // =========================================================================
  const w = 3.48;
  const h1 = 1.65;
  const d = 2.86;

  // Solid stone foundation
  addBox(w + 0.34, 0.36, d + 0.34, 0, 0.08, 0, stoneMat);
  // Lower stacked log hall
  addBox(w, h1, d, 0, h1 * 0.5 + 0.14, 0, logWallMat);

  // Corner stacked timber logs
  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      addPole(
        0.135,
        0.15,
        h1 + 0.22,
        sx * (w * 0.5 + 0.06),
        h1 * 0.5 + 0.18,
        sz * (d * 0.5 + 0.06),
        poleMat,
      );
      for (let r = 0; r < 4; r++) {
        const ly = 0.38 + r * 0.36;
        addPole(0.095, 0.095, 0.46, sx * (w * 0.5 + 0.14), ly, sz * (d * 0.5), poleMat, 0, 0, Math.PI / 2);
      }
    }
  }

  // Lower flared overhanging stick skirt eaves
  addStickGableRoof(w + 0.12, d + 0.1, h1 + 0.06, 0.72, 0.48, 0.52, poleMat, poleMat);

  // Upper bamboo loft clerestory
  const uw = 2.48;
  const uh = 1.08;
  const ud = 2.02;
  addBox(uw, uh, ud, 0, h1 + 0.56 + uh * 0.5, 0, bambooWallMat);
  addGableEnds(uw, ud, h1 + 0.56 + uh, 1.32, bambooWallMat);
  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      addPole(
        0.1,
        0.11,
        uh + 0.14,
        sx * (uw * 0.5 + 0.03),
        h1 + 0.56 + uh * 0.5,
        sz * (ud * 0.5 + 0.03),
        accentMat,
      );
    }
  }

  // Upper chief's peaked thatch & stick roof with tribe-colored ridge beam
  addStickGableRoof(uw, ud, h1 + 0.56 + uh, 1.32, 0.42, 0.48, accentMat, poleMat);

  // Front doorway & twin carved tribe banners hanging beside entrance
  addDoorway(d * 0.5, 1.12, 1.44, accentMat);
  for (const sx of [-1, 1] as const) {
    // Banner hanging pole
    addPole(0.065, 0.075, 1.85, sx * 1.12, 0.92, d * 0.5 + 0.34, poleMat);
    const banner = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.88, 0.04), accentMat);
    banner.position.set(sx * 1.12, 1.26, d * 0.5 + 0.42);
    banner.castShadow = true;
    group.add(banner);
    // Decorative round bamboo tribal shield mounted on side wall
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 12), accentMat);
    shield.rotation.z = Math.PI / 2;
    shield.position.set(sx * (w * 0.5 + 0.09), 1.05, 0.0);
    group.add(shield);
  }

  return group;
}
