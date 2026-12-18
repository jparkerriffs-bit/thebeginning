import * as THREE from 'three';
import {
  CELL_WORLD_SIZE_X,
  CELL_WORLD_SIZE_Z,
  GRID_SIZE,
  LevelHeightmap,
  WORLD_HALF,
  WORLD_MIN_Z,
  WORLD_NORTH_SHIFT,
} from './levelData';
import { createCloudCanopyTexture } from './textures';

function hash2(x: number, z: number): number {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function smoothNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a + (a - b - c + d) * ux) * uz;
}

function rockFbm2D(x: number, z: number): number {
  let sum = 0;
  let amp = 0.56;
  let freq = 1.0;
  for (let o = 0; o < 3; o++) {
    sum += smoothNoise2D(x * freq, z * freq) * amp;
    freq *= 2.05;
    amp *= 0.48;
  }
  return sum;
}

/**
 * Rebuilds a solid, continuous, faceted rocky landmass underneath every dry
 * section of the heightmap — smooth stratified cliff walls transitioning into
 * a sculpted low-poly granite/basalt underbelly with zero jagged spikes or gaps.
 */
export function rebuildFloatingIslandUnderside(
  undersideGeo: THREE.BufferGeometry,
  map: LevelHeightmap,
): void {
  const words = map.words;
  const seaWord = map.seaLevelWord;
  const dryCutoff = seaWord - 10;
  const seaY = map.waterY;

  const step = 2;
  const cols = Math.floor((GRID_SIZE - 1) / step) + 1;
  const rows = Math.floor((GRID_SIZE - 1) / step) + 1;
  const count = cols * rows;

  const solid = new Uint8Array(count);
  const worldX = new Float32Array(count);
  const worldZ = new Float32Array(count);
  const rimY = new Float32Array(count);

  // 1. Sample dry mask on coarse grid (covers every rendered terrain rim quad)
  for (let rz = 0; rz < rows; rz++) {
    const gz = Math.min(GRID_SIZE - 1, rz * step);
    const wz = gz * CELL_WORLD_SIZE_Z + WORLD_MIN_Z;
    for (let rx = 0; rx < cols; rx++) {
      const gx = Math.min(GRID_SIZE - 1, rx * step);
      const wx = gx * CELL_WORLD_SIZE_X - WORLD_HALF;
      const idx = rz * cols + rx;
      worldX[idx] = wx;
      worldZ[idx] = wz;

      // Mark solid if this coarse vertex or its immediate 1-cell ring has dry terrain
      let anyDry = false;
      let maxDryWord = 0;
      const zMin = Math.max(0, gz - 1);
      const zMax = Math.min(GRID_SIZE - 1, gz + 1);
      const xMin = Math.max(0, gx - 1);
      const xMax = Math.min(GRID_SIZE - 1, gx + 1);
      for (let sz = zMin; sz <= zMax; sz++) {
        const rowOff = sz * GRID_SIZE;
        for (let sx = xMin; sx <= xMax; sx++) {
          const w = words[rowOff + sx];
          if (w > dryCutoff) {
            anyDry = true;
            if (w > maxDryWord) maxDryWord = w;
          }
        }
      }

      if (anyDry) {
        solid[idx] = 1;
        // Sit just below the rendered cliff edge so rock joins seamlessly without poking through grass
        const centerWord = words[gz * GRID_SIZE + gx];
        const refY =
          centerWord > dryCutoff
            ? Math.min(centerWord * map.heightScale - 0.12, seaY + 0.15)
            : seaY - 1.05;
        rimY[idx] = Math.min(refY, maxDryWord * map.heightScale - 0.08);
      } else {
        rimY[idx] = seaY - 1.35;
      }
    }
  }

  // 2. Two-pass Chamfer distance transform (distance inward from nearest abyss edge)
  const dist = new Float32Array(count);
  const INF = 1e6;
  for (let i = 0; i < count; i++) {
    dist[i] = solid[i] ? INF : 0;
  }
  // Forward pass
  for (let rz = 0; rz < rows; rz++) {
    const rOff = rz * cols;
    for (let rx = 0; rx < cols; rx++) {
      const idx = rOff + rx;
      let d = dist[idx];
      if (d === 0) continue;
      if (rx === 0 || rz === 0 || rx === cols - 1 || rz === rows - 1) {
        d = 0.5;
      }
      if (rx > 0) d = Math.min(d, dist[idx - 1] + 1.0);
      if (rz > 0) d = Math.min(d, dist[idx - cols] + 1.0);
      if (rx > 0 && rz > 0) d = Math.min(d, dist[idx - cols - 1] + 1.414);
      if (rx < cols - 1 && rz > 0) d = Math.min(d, dist[idx - cols + 1] + 1.414);
      dist[idx] = d;
    }
  }
  // Backward pass
  for (let rz = rows - 1; rz >= 0; rz--) {
    const rOff = rz * cols;
    for (let rx = cols - 1; rx >= 0; rx--) {
      const idx = rOff + rx;
      let d = dist[idx];
      if (d === 0) continue;
      if (rx < cols - 1) d = Math.min(d, dist[idx + 1] + 1.0);
      if (rz < rows - 1) d = Math.min(d, dist[idx + cols] + 1.0);
      if (rx < cols - 1 && rz < rows - 1) {
        d = Math.min(d, dist[idx + cols + 1] + 1.414);
      }
      if (rx > 0 && rz < rows - 1) {
        d = Math.min(d, dist[idx + cols - 1] + 1.414);
      }
      dist[idx] = d;
    }
  }

  // Light spatial smoothing on distance field so underside strata curve organically
  const smoothDist = new Float32Array(dist);
  for (let pass = 0; pass < 2; pass++) {
    const src = pass === 0 ? dist : smoothDist;
    const dst = pass === 0 ? smoothDist : dist;
    for (let rz = 1; rz < rows - 1; rz++) {
      const rOff = rz * cols;
      for (let rx = 1; rx < cols - 1; rx++) {
        const idx = rOff + rx;
        if (!solid[idx]) {
          dst[idx] = 0;
          continue;
        }
        dst[idx] =
          (src[idx] * 4 +
            src[idx - 1] +
            src[idx + 1] +
            src[idx - cols] +
            src[idx + cols]) /
          8;
      }
    }
  }
  const finalDist = dist;

  // 3. Precompute shared sculpted rock vertices (mid-shelf & solid rock bottom) per node
  const midX = new Float32Array(count);
  const midY = new Float32Array(count);
  const midZ = new Float32Array(count);
  const botX = new Float32Array(count);
  const botY = new Float32Array(count);
  const botZ = new Float32Array(count);
  const rockTone = new Float32Array(count);

  for (let rz = 0; rz < rows; rz++) {
    const rOff = rz * cols;
    for (let rx = 0; rx < cols; rx++) {
      const idx = rOff + rx;
      const wx = worldX[idx];
      const wz = worldZ[idx];
      if (!solid[idx]) {
        midX[idx] = wx;
        midY[idx] = seaY - 3.0;
        midZ[idx] = wz;
        botX[idx] = wx;
        botY[idx] = seaY - 4.0;
        botZ[idx] = wz;
        continue;
      }

      // Compute smooth inward direction from distance gradient so cliffs bevel naturally inward
      const dL = rx > 0 ? finalDist[idx - 1] : 0;
      const dR = rx < cols - 1 ? finalDist[idx + 1] : 0;
      const dU = rz > 0 ? finalDist[idx - cols] : 0;
      const dD = rz < rows - 1 ? finalDist[idx + cols] : 0;
      let inX = dR - dL;
      let inZ = dD - dU;
      const inLen = Math.hypot(inX, inZ);
      if (inLen > 0.001) {
        inX /= inLen;
        inZ /= inLen;
      } else {
        inX = 0;
        inZ = 0;
      }

      const d = finalDist[idx];
      const t = Math.min(1, d / 13.0);
      const broadNoise = rockFbm2D(wx * 0.042 + 3.7, wz * 0.042 - 5.1);
      const ledgeNoise = rockFbm2D(wx * 0.105 - 8.3, wz * 0.105 + 4.9);
      rockTone[idx] = broadNoise * 0.65 + ledgeNoise * 0.35;

      // Edge rim tapers smoothly inward so cliff walls look like sculpted stone, not vertical sheets
      const edgeMask = Math.max(0, 1 - d / 4.5);
      const midInset = edgeMask * (0.45 + ledgeNoise * 0.55);
      const botInset = edgeMask * (1.55 + broadNoise * 1.15);

      // Smooth chunky bedrock thickness: ~3.8u at outer rim, curving deeply to ~20-25u under broad landmasses
      const rimThickness = 3.4 + broadNoise * 1.4;
      const coreDepth = Math.pow(t, 0.78) * 19.5;
      const cragUndulation = (broadNoise - 0.45) * (2.2 + t * 6.5) + (ledgeNoise - 0.5) * (1.0 + t * 2.4);

      const bY = seaY - 1.15 - rimThickness - coreDepth - cragUndulation;
      const topY = rimY[idx];
      const mY = topY + (bY - topY) * (0.44 + (ledgeNoise - 0.5) * 0.12);

      midX[idx] = wx + inX * midInset;
      midY[idx] = mY;
      midZ[idx] = wz + inZ * midInset;

      botX[idx] = wx + inX * botInset;
      botY[idx] = bY;
      botZ[idx] = wz + inZ * botInset;
    }
  }

  const positions: number[] = [];
  const colors: number[] = [];

  // Layered natural granite / basalt rock palette
  const cRimRock = new THREE.Color(0x6b6054); // Warm weathered upper cliff matching terrain cliff edge
  const cGranite = new THREE.Color(0x52555d); // Mid sunlit stone / slate
  const cDeepRock = new THREE.Color(0x323a48); // Deep shadowed bedrock
  const cAbyssRock = new THREE.Color(0x212938); // Deepest underside crags
  const cA = new THREE.Color();
  const cB = new THREE.Color();
  const cC = new THREE.Color();

  const colorForRock = (y: number, tone: number, isRim: boolean, out: THREE.Color) => {
    if (isRim) {
      out.copy(cRimRock).multiplyScalar(0.88 + tone * 0.24);
      return out;
    }
    const depth = Math.max(0, seaY - 1.2 - y);
    if (depth < 5.0) {
      out.copy(cRimRock).lerp(cGranite, depth / 5.0);
    } else if (depth < 14.0) {
      out.copy(cGranite).lerp(cDeepRock, (depth - 5.0) / 9.0);
    } else {
      out.copy(cDeepRock).lerp(cAbyssRock, Math.min(1, (depth - 14.0) / 11.0));
    }
    // Subtle horizontal sedimentary rock strata shading
    const strata = 0.92 + 0.14 * Math.sin(y * 0.85 + tone * 3.1);
    out.multiplyScalar((0.86 + tone * 0.28) * strata);
    return out;
  };

  const pushTri = (
    ax: number,
    ay: number,
    az: number,
    ca: THREE.Color,
    bx: number,
    by: number,
    bz: number,
    cb: THREE.Color,
    cx: number,
    cy: number,
    cz: number,
    cc: THREE.Color,
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    colors.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
  };

  const pushQuad = (
    ax: number,
    ay: number,
    az: number,
    ca: THREE.Color,
    bx: number,
    by: number,
    bz: number,
    cb: THREE.Color,
    cx: number,
    cy: number,
    cz: number,
    cc: THREE.Color,
    dx: number,
    dy: number,
    dz: number,
    cd: THREE.Color,
  ) => {
    pushTri(ax, ay, az, ca, bx, by, bz, cb, cx, cy, cz, cc);
    pushTri(bx, by, bz, cb, dx, dy, dz, cd, cx, cy, cz, cc);
  };

  const emitCliffSegment = (i0: number, i1: number) => {
    const cTop0 = colorForRock(rimY[i0], rockTone[i0], true, cA).clone();
    const cTop1 = colorForRock(rimY[i1], rockTone[i1], true, cB).clone();
    const cMid0 = colorForRock(midY[i0], rockTone[i0], false, cC).clone();
    const cMid1 = colorForRock(midY[i1], rockTone[i1], false, cA).clone();
    const cBot0 = colorForRock(botY[i0], rockTone[i0], false, cB).clone();
    const cBot1 = colorForRock(botY[i1], rockTone[i1], false, cC).clone();

    // Tier 1: Upper rocky cliff rim -> mid stratified rock ledge
    pushQuad(
      worldX[i0],
      rimY[i0],
      worldZ[i0],
      cTop0,
      worldX[i1],
      rimY[i1],
      worldZ[i1],
      cTop1,
      midX[i0],
      midY[i0],
      midZ[i0],
      cMid0,
      midX[i1],
      midY[i1],
      midZ[i1],
      cMid1,
    );

    // Tier 2: Mid rock ledge -> continuous solid rock underbelly edge
    pushQuad(
      midX[i0],
      midY[i0],
      midZ[i0],
      cMid0,
      midX[i1],
      midY[i1],
      midZ[i1],
      cMid1,
      botX[i0],
      botY[i0],
      botZ[i0],
      cBot0,
      botX[i1],
      botY[i1],
      botZ[i1],
      cBot1,
    );
  };

  // 4. Emit continuous solid rock underbelly & seamless perimeter rock cliff walls
  for (let rz = 0; rz < rows - 1; rz++) {
    const rOff = rz * cols;
    for (let rx = 0; rx < cols - 1; rx++) {
      const i00 = rOff + rx;
      const i10 = i00 + 1;
      const i01 = i00 + cols;
      const i11 = i01 + 1;

      const s00 = solid[i00];
      const s10 = solid[i10];
      const s01 = solid[i01];
      const s11 = solid[i11];
      const sCount = s00 + s10 + s01 + s11;
      if (sCount === 0) continue;

      if (sCount === 4) {
        // Full solid underbelly rock quad (facing downward)
        const cb00 = colorForRock(botY[i00], rockTone[i00], false, cA).clone();
        const cb10 = colorForRock(botY[i10], rockTone[i10], false, cB).clone();
        const cb01 = colorForRock(botY[i01], rockTone[i01], false, cC).clone();
        const cb11 = colorForRock(botY[i11], rockTone[i11], false, cA).clone();

        pushTri(
          botX[i00],
          botY[i00],
          botZ[i00],
          cb00,
          botX[i10],
          botY[i10],
          botZ[i10],
          cb10,
          botX[i01],
          botY[i01],
          botZ[i01],
          cb01,
        );
        pushTri(
          botX[i10],
          botY[i10],
          botZ[i10],
          cb10,
          botX[i11],
          botY[i11],
          botZ[i11],
          cb11,
          botX[i01],
          botY[i01],
          botZ[i01],
          cb01,
        );

        // Emit outer map boundary cliffs if this solid quad sits on the world border
        if (rz === 0) emitCliffSegment(i10, i00);
        if (rz === rows - 2) emitCliffSegment(i01, i11);
        if (rx === 0) emitCliffSegment(i00, i01);
        if (rx === cols - 2) emitCliffSegment(i11, i10);
      } else if (sCount === 3) {
        // Diagonal coastline corner: fill rock triangle AND emit clean diagonal rock cliff wall!
        let a = 0;
        let b = 0;
        let c = 0;
        if (!s00) {
          a = i10;
          b = i11;
          c = i01;
          emitCliffSegment(i01, i10);
        } else if (!s10) {
          a = i00;
          b = i11;
          c = i01;
          emitCliffSegment(i00, i11);
        } else if (!s11) {
          a = i00;
          b = i10;
          c = i01;
          emitCliffSegment(i10, i01);
        } else {
          // !s01
          a = i00;
          b = i10;
          c = i11;
          emitCliffSegment(i11, i00);
        }
        const ca = colorForRock(botY[a], rockTone[a], false, cA).clone();
        const cb = colorForRock(botY[b], rockTone[b], false, cB).clone();
        const cc = colorForRock(botY[c], rockTone[c], false, cC).clone();
        pushTri(
          botX[a],
          botY[a],
          botZ[a],
          ca,
          botX[b],
          botY[b],
          botZ[b],
          cb,
          botX[c],
          botY[c],
          botZ[c],
          cc,
        );
      } else if (sCount === 2) {
        // Orthogonal cliff edge along this cell
        if (s00 && s10 && !s01 && !s11) {
          emitCliffSegment(i00, i10);
        } else if (s01 && s11 && !s00 && !s10) {
          emitCliffSegment(i11, i01);
        } else if (s00 && s01 && !s10 && !s11) {
          emitCliffSegment(i01, i00);
        } else if (s10 && s11 && !s00 && !s01) {
          emitCliffSegment(i10, i11);
        }
      }
    }
  }

  undersideGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  undersideGeo.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(colors, 3),
  );
  undersideGeo.computeVertexNormals();
  undersideGeo.computeBoundingSphere();
}

/**
 * Scans the outer floating-island cliff rims and builds shimmering animated
 * waterfall curtains spilling off the ends into the cloud abyss below.
 */
export function rebuildEdgeWaterfalls(
  waterfallGroup: THREE.Group,
  map: LevelHeightmap,
  waterfallMat: THREE.MeshBasicMaterial,
  mistMat: THREE.MeshBasicMaterial,
): void {
  // Dispose previous dynamic waterfall meshes
  while (waterfallGroup.children.length > 0) {
    const child = waterfallGroup.children[0];
    waterfallGroup.remove(child);
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
    }
  }

  const words = map.words;
  const dryCutoff = map.seaLevelWord + 4;
  const abyssCutoff = map.seaLevelWord - 10;
  const seaY = map.waterY;

  interface EdgeSpot {
    x: number;
    y: number;
    z: number;
    ox: number;
    oz: number;
    radialDist: number;
  }

  const candidates: EdgeSpot[] = [];
  const step = 4;

  for (let gz = step * 2; gz < GRID_SIZE - step * 2; gz += step) {
    for (let gx = step * 2; gx < GRID_SIZE - step * 2; gx += step) {
      const w = words[gz * GRID_SIZE + gx];
      if (w < dryCutoff) continue;

      // Check 4 cardinal neighbors 2 cells away to see if this rim drops sharply off the island
      const checks: ReadonlyArray<readonly [number, number]> = [
        [2, 0],
        [-2, 0],
        [0, 2],
        [0, -2],
      ];
      let ox = 0;
      let oz = 0;
      for (const [dx, dz] of checks) {
        const nw = words[(gz + dz) * GRID_SIZE + (gx + dx)];
        if (nw <= abyssCutoff) {
          ox += dx;
          oz += dz;
        }
      }
      const oLen = Math.hypot(ox, oz);
      if (oLen < 0.5) continue;
      ox /= oLen;
      oz /= oLen;

      // Ensure clear abyss 6 cells further outward so waterfalls spill off the ENDS into open sky
      const farGx = Math.round(gx + ox * 6);
      const farGz = Math.round(gz + oz * 6);
      if (
        farGx >= 0 &&
        farGx < GRID_SIZE &&
        farGz >= 0 &&
        farGz < GRID_SIZE &&
        words[farGz * GRID_SIZE + farGx] > abyssCutoff
      ) {
        continue;
      }

      const wx = gx * CELL_WORLD_SIZE_X - WORLD_HALF;
      const wz = gz * CELL_WORLD_SIZE_Z + WORLD_MIN_Z;
      const wy = Math.max(seaY + 0.15, w * map.heightScale);
      candidates.push({
        x: wx,
        y: wy,
        z: wz,
        ox,
        oz,
        radialDist: Math.hypot(wx, wz + WORLD_NORTH_SHIFT),
      });
    }
  }

  // Prefer outer ends of the floating island first, spaced cleanly around the perimeter
  candidates.sort((a, b) => b.radialDist - a.radialDist);
  const chosen: EdgeSpot[] = [];
  const minSpacing = 22;
  const maxWaterfalls = 12;

  for (const cand of candidates) {
    if (chosen.length >= maxWaterfalls) break;
    let tooClose = false;
    for (const prev of chosen) {
      if (Math.hypot(cand.x - prev.x, cand.z - prev.z) < minSpacing) {
        tooClose = true;
        break;
      }
    }
    if (!tooClose) {
      chosen.push(cand);
    }
  }

  for (let idx = 0; idx < chosen.length; idx++) {
    const spot = chosen[idx];
    const width = 2.8 + hash2(spot.x, spot.z) * 1.9;
    const dropDepth = 26 + hash2(spot.z, spot.x) * 8;
    const arcOut = 2.0 + hash2(idx, spot.x) * 0.8;

    // Curved parabolic waterfall curtain arching off the cliff rim & tumbling down into clouds
    const segU = 4;
    const segV = 12;
    const geo = new THREE.PlaneGeometry(width, 1, segU, segV);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    const cCrest = new THREE.Color(0xe6fbff);
    const cCascade = new THREE.Color(0x52c8f5);
    const cMist = new THREE.Color(0x9bdfff);
    const cCur = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      // PlaneGeometry y is in [-0.5, +0.5]; convert to t = 0 at cliff top, 1 at cloud abyss bottom
      const t = 0.5 - pos.getY(i);
      const localX = pos.getX(i);
      // Slight fan-out spray as water plunges downward
      const fanWidth = 1.0 + t * 0.45;
      const forwardArc = Math.sin(Math.min(1, t * 2.4) * (Math.PI * 0.5)) * arcOut + t * 0.8;
      const yDrop = -Math.pow(t, 1.38) * dropDepth;

      pos.setXYZ(i, localX * fanWidth, yDrop, forwardArc);
      uv.setY(i, (1 - t) * 4.2);

      if (t < 0.18) {
        cCur.lerpColors(cCrest, cCascade, t / 0.18);
      } else if (t < 0.72) {
        cCur.copy(cCascade);
      } else {
        // Fade into mist at bottom of fall
        cCur.lerpColors(cCascade, cMist, (t - 0.72) / 0.28);
      }
      // Dim bottom tip softly so it dissolves into clouds
      const edgeFade = t > 0.78 ? 1 - (t - 0.78) / 0.22 : 1;
      colors[i * 3] = cCur.r * (0.45 + 0.55 * edgeFade);
      colors[i * 3 + 1] = cCur.g * (0.45 + 0.55 * edgeFade);
      colors[i * 3 + 2] = cCur.b * (0.45 + 0.55 * edgeFade);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mesh = new THREE.Mesh(geo, waterfallMat);
    mesh.position.set(spot.x + spot.ox * 0.65, spot.y + 0.08, spot.z + spot.oz * 0.65);
    mesh.rotation.y = Math.atan2(spot.ox, spot.oz);
    mesh.renderOrder = 4;
    waterfallGroup.add(mesh);

    // Foamy water lip pool feeding the cascade at the island rim
    const lipGeo = new THREE.CircleGeometry(width * 0.55, 10);
    lipGeo.rotateX(-Math.PI / 2);
    const lipMesh = new THREE.Mesh(lipGeo, mistMat);
    lipMesh.position.set(spot.x - spot.ox * 0.25, spot.y + 0.09, spot.z - spot.oz * 0.25);
    lipMesh.scale.set(1.0, 1.0, 1.35);
    lipMesh.rotation.y = Math.atan2(spot.ox, spot.oz);
    lipMesh.renderOrder = 4;
    waterfallGroup.add(lipMesh);
  }
}

export interface SkyAbyssBackdrop {
  group: THREE.Group;
  update: (elapsed: number) => void;
  dispose: () => void;
}

/**
 * Builds the sunlit-storm floating sky realm below & around the playable island:
 *  - Two vast drifting cloud-sea layers far beneath the island (replacing the ocean!)
 *  - 34 puffy low-poly 3D floating cloud clusters drifting beneath & around the island
 *  - 16 distant floating sky-island monoliths hovering in horizon mist
 */
export function createSkyAbyssBackdrop(waterY: number): SkyAbyssBackdrop {
  const group = new THREE.Group();
  group.name = 'SkyRealmBackdrop';
  group.position.set(0, 0, -WORLD_NORTH_SHIFT);

  // 1. Vast lower cloud-sea layers far below the floating island
  const lowerCloudTexA = createCloudCanopyTexture(true, 6113);
  lowerCloudTexA.repeat.set(5.5, 5.5);
  const lowerCloudTexB = createCloudCanopyTexture(false, 9209);
  lowerCloudTexB.repeat.set(4.0, 4.0);

  const cloudSeaGeo = new THREE.PlaneGeometry(1700, 1700);
  cloudSeaGeo.rotateX(-Math.PI / 2);

  const cloudSeaMatTop = new THREE.MeshBasicMaterial({
    map: lowerCloudTexA,
    color: 0xb7d4f2,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    fog: true,
  });
  const cloudSeaTop = new THREE.Mesh(cloudSeaGeo, cloudSeaMatTop);
  cloudSeaTop.position.y = waterY - 16;
  cloudSeaTop.renderOrder = 1;
  group.add(cloudSeaTop);

  const cloudSeaMatDeep = new THREE.MeshBasicMaterial({
    map: lowerCloudTexB,
    color: 0x7aa4d4,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    fog: true,
  });
  const cloudSeaDeep = new THREE.Mesh(cloudSeaGeo, cloudSeaMatDeep);
  cloudSeaDeep.position.y = waterY - 30;
  cloudSeaDeep.renderOrder = 0;
  group.add(cloudSeaDeep);

  // 2. 3D Low-Poly Drifting Sky Cloud Clusters underneath & around the island
  const puffGeo = new THREE.IcosahedronGeometry(1.0, 1);
  const puffMat = new THREE.MeshStandardMaterial({
    color: 0xdcecff,
    emissive: 0x3b5882,
    emissiveIntensity: 0.42,
    roughness: 0.95,
    metalness: 0.0,
    transparent: true,
    opacity: 0.86,
    flatShading: true,
  });

  const CLOUD_COUNT = 34;
  const cloudClusters: Array<{
    grp: THREE.Group;
    baseX: number;
    baseY: number;
    baseZ: number;
    speed: number;
    phase: number;
  }> = [];

  for (let i = 0; i < CLOUD_COUNT; i++) {
    const grp = new THREE.Group();
    const angle = (i / CLOUD_COUNT) * Math.PI * 2 + hash2(i, 1.3) * 0.5;
    // Mix clouds directly under the island abyss and floating around the sky perimeter
    const underIsland = i < 14;
    const dist = underIsland
      ? 24 + hash2(i, 2.7) * 110
      : 145 + hash2(i, 3.9) * 175;
    const baseX = Math.cos(angle) * dist;
    const baseZ = Math.sin(angle) * dist;
    const baseY = underIsland
      ? waterY - 8 - hash2(i, 5.1) * 10
      : waterY - 4 + hash2(i, 6.2) * 20;

    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const m = new THREE.Mesh(puffGeo, puffMat);
      const sx = 8 + hash2(i * 7 + p, 1.1) * 12;
      const sy = 3.2 + hash2(i * 7 + p, 2.2) * 3.8;
      const sz = 7 + hash2(i * 7 + p, 3.3) * 10;
      m.scale.set(sx, sy, sz);
      m.position.set(
        (p - (puffs - 1) * 0.5) * 8.5,
        (hash2(i + p, 4.4) - 0.5) * 2.2,
        (hash2(i + p, 5.5) - 0.5) * 5.0,
      );
      grp.add(m);
    }
    grp.position.set(baseX, baseY, baseZ);
    group.add(grp);
    cloudClusters.push({
      grp,
      baseX,
      baseY,
      baseZ,
      speed: 0.7 + hash2(i, 8.8) * 1.1,
      phase: hash2(i, 9.9) * Math.PI * 2,
    });
  }

  // 3. Distant Floating Sky-Island Monoliths hovering in the horizon sky
  const rockRootGeo = new THREE.ConeGeometry(1.0, 2.4, 6);
  rockRootGeo.rotateX(Math.PI);
  const rockTopGeo = new THREE.CylinderGeometry(1.0, 0.92, 0.35, 6);

  const skyRockMat = new THREE.MeshStandardMaterial({
    color: 0x455066,
    roughness: 0.92,
    metalness: 0.04,
    flatShading: true,
  });
  const skyGrassMat = new THREE.MeshStandardMaterial({
    color: 0x4c7c56,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });

  const floatingIsles: Array<{
    grp: THREE.Group;
    baseY: number;
    phase: number;
  }> = [];

  const ISLE_COUNT = 16;
  for (let i = 0; i < ISLE_COUNT; i++) {
    const grp = new THREE.Group();
    const ang = (i / ISLE_COUNT) * Math.PI * 2 + hash2(i, 12.1) * 0.35;
    const rad = 215 + hash2(i, 14.3) * 155;
    const scaleXZ = 14 + hash2(i, 16.5) * 22;
    const scaleY = 12 + hash2(i, 18.7) * 18;
    const baseY = waterY - 8 + hash2(i, 20.9) * 32;

    const rootMesh = new THREE.Mesh(rockRootGeo, skyRockMat);
    rootMesh.scale.set(scaleXZ, scaleY, scaleXZ * (0.75 + hash2(i, 22.1) * 0.5));
    rootMesh.position.y = -scaleY * 1.15;
    grp.add(rootMesh);

    const topMesh = new THREE.Mesh(rockTopGeo, skyGrassMat);
    topMesh.scale.set(scaleXZ * 1.02, scaleY * 0.22, scaleXZ * (0.75 + hash2(i, 22.1) * 0.5));
    topMesh.position.y = 0;
    grp.add(topMesh);

    grp.position.set(Math.cos(ang) * rad, baseY, Math.sin(ang) * rad);
    grp.rotation.y = hash2(i, 25.3) * Math.PI * 2;
    group.add(grp);
    floatingIsles.push({ grp, baseY, phase: hash2(i, 27.5) * Math.PI * 2 });
  }

  const update = (elapsed: number) => {
    lowerCloudTexA.offset.set((elapsed * 0.0045) % 1, (elapsed * 0.0022) % 1);
    lowerCloudTexB.offset.set((-elapsed * 0.003) % 1, (elapsed * 0.0018) % 1);

    for (let i = 0; i < cloudClusters.length; i++) {
      const c = cloudClusters[i];
      c.grp.position.x = c.baseX + Math.sin(elapsed * 0.05 * c.speed + c.phase) * 18;
      c.grp.position.y = c.baseY + Math.sin(elapsed * 0.25 + c.phase) * 0.9;
    }

    for (let i = 0; i < floatingIsles.length; i++) {
      const isle = floatingIsles[i];
      isle.grp.position.y = isle.baseY + Math.sin(elapsed * 0.32 + isle.phase) * 1.15;
    }
  };

  const dispose = () => {
    cloudSeaGeo.dispose();
    cloudSeaMatTop.dispose();
    cloudSeaMatDeep.dispose();
    lowerCloudTexA.dispose();
    lowerCloudTexB.dispose();
    puffGeo.dispose();
    puffMat.dispose();
    rockRootGeo.dispose();
    rockTopGeo.dispose();
    skyRockMat.dispose();
    skyGrassMat.dispose();
  };

  return { group, update, dispose };
}
