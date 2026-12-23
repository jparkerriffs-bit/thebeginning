import * as THREE from 'three';
import { createDugoutCanoeMesh, getSharedRetroTextures } from '../../game/buildingDecor';

/**
 * Curved-planet Living World ecosystem mounted onto RoundWorldEngine's planetRoot:
 *  1. Reactive Ground Critters: Deer, Rabbits, and Foxes grazing/hopping/prowling
 *     in open clearings that scatter from tree-chopping & units and flee in panic
 *     right before Volcanoes or Earthquakes hit.
 *  2. Water Surface Life: Jumping fish + expanding surface ripples, shoreline reeds
 *     with hovering dragonflies (day) / glowing fireflies (dusk/night), lapping
 *     shoreline waves, and gently bobbing anchored cedar canoes.
 *  3. Ancient Ruins & Terrain Landmarks: Non-interactive petroglyph boulders,
 *     moss-covered stone cairns, weathered totem markers, and old charred campfires
 *     scattered across unused hills.
 */

export interface LivingWorldSampleContext {
  planetRadius: number;
  heightScale: number;
  faceCount: number;
  faceN: number;
  faceHeights: Float32Array[];
  faceDirs: Float32Array[];
  faceNormals: Float32Array[];
  facePaths: Float32Array[];
  sampleHeightAtDir: (dir: THREE.Vector3) => number;
  isBlocked: (dir: THREE.Vector3) => boolean;
  isSoftwareGl: boolean;
  propScale: number;
  rand: () => number;
}

type CritterKind = 'deer' | 'rabbit' | 'fox';

interface CritterState {
  kind: CritterKind;
  group: THREE.Group;
  headPivot?: THREE.Object3D;
  dir: THREE.Vector3;
  heading: THREE.Vector3;
  targetHeading: THREE.Vector3;
  state: 'graze' | 'roam' | 'flee';
  stateTimer: number;
  panicTimer: number;
  phase: number;
  baseScale: number;
  speed: number;
}

interface FishJumpSpot {
  dir: THREE.Vector3;
  tangentU: THREE.Vector3;
  tangentV: THREE.Vector3;
  fishGroup: THREE.Group;
  rippleA: THREE.Mesh;
  rippleB: THREE.Mesh;
  cycleLen: number;
  timer: number;
  active: boolean;
  jumpAge: number;
  jumpDuration: number;
}

interface ReedHoverer {
  basePos: THREE.Vector3;
  up: THREE.Vector3;
  tu: THREE.Vector3;
  tv: THREE.Vector3;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  phase: number;
  radius: number;
  speed: number;
  isFirefly: boolean;
}

interface ShoreWaveState {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  baseDir: THREE.Vector3;
  inwardDir: THREE.Vector3;
  phase: number;
  speed: number;
}

interface AnchoredCanoeState {
  group: THREE.Group;
  baseDir: THREE.Vector3;
  baseQuat: THREE.Quaternion;
  phase: number;
}

const UP = new THREE.Vector3(0, 1, 0);
const _tmpV1 = new THREE.Vector3();
const _tmpV2 = new THREE.Vector3();
const _tmpV3 = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpRot = new THREE.Quaternion();
const _tmpMat = new THREE.Matrix4();

function makeTangentBasis(dir: THREE.Vector3): [THREE.Vector3, THREE.Vector3] {
  const ref = Math.abs(dir.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const tu = new THREE.Vector3().crossVectors(ref, dir).normalize();
  const tv = new THREE.Vector3().crossVectors(dir, tu).normalize();
  return [tu, tv];
}

export class LivingWorldSystem {
  public readonly root = new THREE.Group();
  private critters: CritterState[] = [];
  private fishSpots: FishJumpSpot[] = [];
  private reedHoverers: ReedHoverer[] = [];
  private shoreWaves: ShoreWaveState[] = [];
  private anchoredCanoes: AnchoredCanoeState[] = [];

  private planetRadius = 210;
  private heightScale = 0.055;
  private sampleHeightAtDir: ((dir: THREE.Vector3) => number) | null = null;
  private propScale = 1;

  // Shared materials (disposed on dispose())
  private readonly sharedMaterials: THREE.Material[] = [];
  private readonly sharedGeometries: THREE.BufferGeometry[] = [];

  private readonly matDeerCoat: THREE.MeshStandardMaterial;
  private readonly matDeerBelly: THREE.MeshStandardMaterial;
  private readonly matAntler: THREE.MeshStandardMaterial;
  private readonly matRabbit: THREE.MeshStandardMaterial;
  private readonly matWhiteTail: THREE.MeshStandardMaterial;
  private readonly matFoxCoat: THREE.MeshStandardMaterial;
  private readonly matFoxDark: THREE.MeshStandardMaterial;
  private readonly matFishSilver: THREE.MeshStandardMaterial;
  private readonly matReedStem: THREE.MeshStandardMaterial;
  private readonly matCattail: THREE.MeshStandardMaterial;
  private readonly matGreyStone: THREE.MeshStandardMaterial;
  private readonly matDarkStone: THREE.MeshStandardMaterial;
  private readonly matMoss: THREE.MeshStandardMaterial;
  private readonly matCedar: THREE.MeshStandardMaterial;
  private readonly matCharred: THREE.MeshStandardMaterial;
  private readonly matAsh: THREE.MeshStandardMaterial;
  private readonly matGlyphChalk: THREE.MeshStandardMaterial;
  private readonly matGlyphOchre: THREE.MeshStandardMaterial;

  constructor() {
    this.root.name = 'LivingWorldRoot';

    const retroTex = getSharedRetroTextures();
    const regMat = <T extends THREE.Material>(m: T): T => {
      this.sharedMaterials.push(m);
      return m;
    };

    // Retro pixelated matte Populous materials matching existing 3D buildings & pixel sprites
    this.matDeerCoat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xdccbb8,
        map: retroTex.deerFur,
        roughness: 0.95,
        metalness: 0.02,
        flatShading: true,
      }),
    );
    this.matDeerBelly = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xc4b39a,
        map: retroTex.cloth,
        roughness: 0.95,
        flatShading: true,
      }),
    );
    this.matAntler = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xb3a288,
        map: retroTex.cloth,
        roughness: 0.92,
        flatShading: true,
      }),
    );
    this.matRabbit = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xd8d0c6,
        map: retroTex.rabbitFur,
        roughness: 0.95,
        flatShading: true,
      }),
    );
    this.matWhiteTail = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xd9d5cc,
        map: retroTex.cloth,
        roughness: 0.94,
        flatShading: true,
      }),
    );
    this.matFoxCoat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xdcc5b4,
        map: retroTex.foxFur,
        roughness: 0.94,
        flatShading: true,
      }),
    );
    this.matFoxDark = regMat(
      new THREE.MeshStandardMaterial({
        color: 0x453d38,
        map: retroTex.charred,
        roughness: 0.96,
        flatShading: true,
      }),
    );
    this.matFishSilver = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xaabcc6,
        map: retroTex.cloth,
        roughness: 0.48,
        metalness: 0.28,
        flatShading: true,
      }),
    );
    this.matReedStem = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xb9c7a8,
        map: retroTex.moss,
        roughness: 0.94,
        flatShading: true,
      }),
    );
    this.matCattail = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xbda892,
        map: retroTex.darkBark,
        roughness: 0.96,
        flatShading: true,
      }),
    );
    this.matGreyStone = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xd5d8d4,
        map: retroTex.stone,
        roughness: 0.95,
        flatShading: true,
      }),
    );
    this.matDarkStone = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xc4c8ca,
        map: retroTex.darkStone,
        roughness: 0.96,
        flatShading: true,
      }),
    );
    this.matMoss = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xc2ccb5,
        map: retroTex.moss,
        roughness: 0.95,
        flatShading: true,
      }),
    );
    this.matCedar = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xd8c6b2,
        map: retroTex.carvedCedar,
        roughness: 0.94,
        flatShading: true,
      }),
    );
    this.matCharred = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xc2beba,
        map: retroTex.charred,
        roughness: 0.97,
        flatShading: true,
      }),
    );
    this.matAsh = regMat(
      new THREE.MeshStandardMaterial({
        color: 0x82817d,
        map: retroTex.darkStone,
        roughness: 0.98,
        flatShading: true,
      }),
    );
    this.matGlyphChalk = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xcac0aa,
        map: retroTex.cloth,
        roughness: 0.9,
      }),
    );
    this.matGlyphOchre = regMat(
      new THREE.MeshStandardMaterial({
        color: 0x9e5c3b,
        map: retroTex.clay,
        roughness: 0.9,
      }),
    );
  }

  private clear(): void {
    while (this.root.children.length > 0) {
      const child = this.root.children[0];
      this.root.remove(child);
      child.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          if (!this.sharedGeometries.includes(node.geometry)) {
            node.geometry.dispose();
          }
          const m = node.material;
          if (Array.isArray(m)) {
            m.forEach((one) => {
              if (!this.sharedMaterials.includes(one) && !one.userData?.sharedDecorMaterial) {
                one.dispose();
              }
            });
          } else if (!this.sharedMaterials.includes(m) && !m.userData?.sharedDecorMaterial) {
            m.dispose();
          }
        }
      });
    }
    this.critters = [];
    this.fishSpots = [];
    this.reedHoverers = [];
    this.shoreWaves = [];
    this.anchoredCanoes = [];
  }

  private buildCritterMesh(kind: CritterKind): { group: THREE.Group; headPivot: THREE.Object3D } {
    const g = new THREE.Group();
    const headPivot = new THREE.Group();

    if (kind === 'deer') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.92), this.matDeerCoat);
      body.position.set(0, 0.62, 0);
      body.castShadow = true;
      g.add(body);

      const belly = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.72), this.matDeerBelly);
      belly.position.set(0, 0.44, 0);
      g.add(belly);

      // 4 slender legs
      const legGeo = new THREE.CylinderGeometry(0.04, 0.032, 0.56, 5);
      for (const [lx, lz] of [
        [-0.14, 0.32],
        [0.14, 0.32],
        [-0.14, -0.32],
        [0.14, -0.32],
      ] as const) {
        const leg = new THREE.Mesh(legGeo, this.matDeerCoat);
        leg.position.set(lx, 0.28, lz);
        g.add(leg);
      }

      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 5), this.matWhiteTail);
      tail.position.set(0, 0.68, -0.5);
      tail.rotation.x = -0.6;
      g.add(tail);

      // Neck + head + antlers
      headPivot.position.set(0, 0.76, 0.42);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.42, 6), this.matDeerCoat);
      neck.position.set(0, 0.16, 0.1);
      neck.rotation.x = 0.35;
      headPivot.add(neck);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.34), this.matDeerCoat);
      head.position.set(0, 0.36, 0.24);
      headPivot.add(head);

      for (const sx of [-1, 1]) {
        const antler = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.025, 0.34, 4),
          this.matAntler,
        );
        antler.position.set(sx * 0.11, 0.56, 0.16);
        antler.rotation.z = -sx * 0.38;
        antler.rotation.x = -0.2;
        headPivot.add(antler);
      }
      g.add(headPivot);
    } else if (kind === 'fox') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.68), this.matFoxCoat);
      body.position.set(0, 0.34, 0);
      body.castShadow = true;
      g.add(body);

      const legGeo = new THREE.CylinderGeometry(0.032, 0.026, 0.28, 5);
      for (const [lx, lz] of [
        [-0.1, 0.22],
        [0.1, 0.22],
        [-0.1, -0.22],
        [0.1, -0.22],
      ] as const) {
        const leg = new THREE.Mesh(legGeo, this.matFoxDark);
        leg.position.set(lx, 0.14, lz);
        g.add(leg);
      }

      // Bushy russet tail with white tip
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.48, 6), this.matFoxCoat);
      tail.rotation.x = -Math.PI * 0.44;
      tail.position.set(0, 0.36, -0.52);
      g.add(tail);
      const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.18, 5), this.matWhiteTail);
      tailTip.rotation.x = -Math.PI * 0.44;
      tailTip.position.set(0, 0.39, -0.74);
      g.add(tailTip);

      headPivot.position.set(0, 0.42, 0.34);
      const snout = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 5), this.matFoxCoat);
      snout.rotation.x = Math.PI / 2;
      snout.position.set(0, 0.02, 0.14);
      headPivot.add(snout);
      for (const sx of [-0.08, 0.08]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 4), this.matFoxDark);
        ear.position.set(sx, 0.14, 0.02);
        headPivot.add(ear);
      }
      g.add(headPivot);
    } else {
      // Rabbit: plump body, tall ears, cotton puff tail
      const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.19, 0), this.matRabbit);
      body.scale.set(0.88, 0.82, 1.24);
      body.position.set(0, 0.17, 0);
      body.castShadow = true;
      g.add(body);

      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.075, 5, 4), this.matWhiteTail);
      tail.position.set(0, 0.18, -0.22);
      g.add(tail);

      headPivot.position.set(0, 0.24, 0.18);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), this.matRabbit);
      headPivot.add(head);
      for (const sx of [-0.055, 0.055]) {
        const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.22, 5), this.matRabbit);
        ear.position.set(sx, 0.18, -0.02);
        ear.rotation.z = -sx * 2.2;
        headPivot.add(ear);
      }
      g.add(headPivot);
    }

    return { group: g, headPivot };
  }

  private buildLandmark(
    kind: 'petroglyph' | 'cairn' | 'totem' | 'charred_fire',
    rand: () => number,
  ): THREE.Group {
    const g = new THREE.Group();

    if (kind === 'petroglyph') {
      const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), this.matGreyStone);
      boulder.scale.set(1.25, 0.88, 0.72);
      boulder.position.y = 0.58;
      boulder.castShadow = true;
      boulder.receiveShadow = true;
      g.add(boulder);

      const moss = new THREE.Mesh(new THREE.SphereGeometry(0.46, 6, 5), this.matMoss);
      moss.scale.set(1.3, 0.35, 0.9);
      moss.position.set(-0.22, 1.12, 0);
      g.add(moss);

      // Carved spiral + sun petroglyph relief on rock face
      const sun = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.038, 5, 10), this.matGlyphChalk);
      sun.position.set(0.08, 0.68, 0.64);
      g.add(sun);

      const spiral = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.032, 5, 9), this.matGlyphOchre);
      spiral.position.set(-0.36, 0.56, 0.62);
      g.add(spiral);
    } else if (kind === 'cairn') {
      // Moss-covered stacked balanced stone cairn
      const radii = [0.62, 0.48, 0.36, 0.25, 0.16];
      let y = 0.14;
      for (let i = 0; i < radii.length; i++) {
        const r = radii[i];
        const stone = new THREE.Mesh(
          new THREE.DodecahedronGeometry(r, 0),
          i % 2 === 0 ? this.matGreyStone : this.matDarkStone,
        );
        stone.scale.set(1.15, 0.48, 0.98);
        stone.position.set((rand() - 0.5) * 0.05, y, (rand() - 0.5) * 0.05);
        stone.rotation.y = rand() * Math.PI * 2;
        stone.castShadow = true;
        stone.receiveShadow = true;
        g.add(stone);
        if (i === 0 || i === 2) {
          const moss = new THREE.Mesh(
            new THREE.CylinderGeometry(r * 0.72, r * 0.8, 0.05, 7),
            this.matMoss,
          );
          moss.position.y = y + r * 0.32;
          g.add(moss);
        }
        y += r * 0.58;
      }
    } else if (kind === 'totem') {
      // Weathered tilted cedar totem marker post
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 2.35, 7), this.matCedar);
      post.position.y = 1.15;
      post.rotation.z = (rand() - 0.5) * 0.16;
      post.castShadow = true;
      post.receiveShadow = true;
      g.add(post);

      const wings = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 0.12), this.matCedar);
      wings.position.set(0, 1.92, 0);
      wings.rotation.z = post.rotation.z;
      g.add(wings);

      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.18, 7), this.matGlyphOchre);
      band.position.y = 1.38;
      band.rotation.z = post.rotation.z;
      g.add(band);

      const baseRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), this.matGreyStone);
      baseRock.scale.set(1.2, 0.5, 1.1);
      baseRock.position.set(0.25, 0.14, 0.15);
      g.add(baseRock);
    } else {
      // Old abandoned charred campfire (stone ring, cold grey ash bed, blackened logs)
      const ash = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.06, 9), this.matAsh);
      ash.position.y = 0.03;
      g.add(ash);

      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 0), this.matDarkStone);
        st.scale.set(1.1, 0.65, 0.9);
        st.position.set(Math.cos(a) * 0.62, 0.09, Math.sin(a) * 0.62);
        st.rotation.y = a;
        g.add(st);
      }

      for (let i = 0; i < 3; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.85, 5), this.matCharred);
        log.position.y = 0.11;
        log.rotation.z = Math.PI / 2 - 0.14;
        log.rotation.y = i * 1.1 + 0.3;
        g.add(log);
      }
    }

    return g;
  }

  public populate(ctx: LivingWorldSampleContext): void {
    this.clear();
    this.planetRadius = ctx.planetRadius;
    this.heightScale = ctx.heightScale;
    this.sampleHeightAtDir = ctx.sampleHeightAtDir;
    this.propScale = ctx.propScale;

    const { rand, faceN, faceHeights, faceDirs, faceNormals, facePaths, isBlocked } = ctx;
    const R = ctx.planetRadius;
    const hs = ctx.heightScale;
    const scale = ctx.propScale;

    const placeOnSphere = (obj: THREE.Object3D, dir: THREE.Vector3, radius: number, yaw: number) => {
      obj.position.copy(dir).multiplyScalar(radius);
      _tmpQuat.setFromUnitVectors(UP, dir);
      _tmpRot.setFromAxisAngle(UP, yaw);
      obj.quaternion.copy(_tmpQuat).multiply(_tmpRot);
    };

    // -----------------------------------------------------------------------
    // 1. REACTIVE GROUND CRITTERS (Sparse deer, rabbits, and foxes in clearings)
    // -----------------------------------------------------------------------
    const deerTarget = 5;
    const rabbitTarget = 6;
    const foxTarget = 3;
    const critterPlan: CritterKind[] = [
      ...Array<CritterKind>(deerTarget).fill('deer'),
      ...Array<CritterKind>(rabbitTarget).fill('rabbit'),
      ...Array<CritterKind>(foxTarget).fill('fox'),
    ];

    let placedCritters = 0;
    const critterDirs: THREE.Vector3[] = [];
    for (let a = 0; a < 9000 && placedCritters < critterPlan.length; a++) {
      const f = Math.floor(rand() * 6);
      const ix = Math.floor(rand() * faceN);
      const iy = Math.floor(rand() * faceN);
      const idx = iy * faceN + ix;
      const h = faceHeights[f][idx];
      if (h < 22 || h > 360) continue;
      if (facePaths[f][idx] > 0.25) continue;

      const dArr = faceDirs[f];
      const nArr = faceNormals[f];
      const dir = new THREE.Vector3(dArr[idx * 3], dArr[idx * 3 + 1], dArr[idx * 3 + 2]).normalize();
      _tmpV1.set(nArr[idx * 3], nArr[idx * 3 + 1], nArr[idx * 3 + 2]);
      if (dir.dot(_tmpV1) < 0.84) continue;
      if (isBlocked(dir)) continue;
      if (critterDirs.some((p) => p.distanceTo(dir) < 0.16)) continue;
      critterDirs.push(dir);

      const kind = critterPlan[placedCritters];
      const { group, headPivot } = this.buildCritterMesh(kind);
      const baseScale =
        (kind === 'deer'
          ? 1.32 + rand() * 0.24
          : kind === 'fox'
            ? 1.15 + rand() * 0.22
            : 1.02 + rand() * 0.2) * scale;
      group.scale.setScalar(baseScale);

      const [tu, tv] = makeTangentBasis(dir);
      const headingAng = rand() * Math.PI * 2;
      const heading = new THREE.Vector3()
        .addScaledVector(tu, Math.cos(headingAng))
        .addScaledVector(tv, Math.sin(headingAng))
        .normalize();

      const surfR = R + h * hs;
      group.position.copy(dir).multiplyScalar(surfR);
      this.root.add(group);

      this.critters.push({
        kind,
        group,
        headPivot,
        dir,
        heading,
        targetHeading: heading.clone(),
        state: rand() < 0.65 ? 'graze' : 'roam',
        stateTimer: 1.5 + rand() * 4.5,
        panicTimer: 0,
        phase: rand() * Math.PI * 2,
        baseScale,
        speed: kind === 'deer' ? 0.015 : kind === 'fox' ? 0.017 : 0.012,
      });
      placedCritters++;
    }

    // -----------------------------------------------------------------------
    // 2. WATER SURFACE LIFE (Sparse fish ripples, reeds, waves & anchored canoes)
    // -----------------------------------------------------------------------
    const fishTarget = 8;
    const reedTarget = 8;
    const waveTarget = 9;
    const canoeTarget = 3;

    // 2a. Jumping Fish & Expanding Ripples in coastal shallows / rivers
    const fishSpotsUsed: THREE.Vector3[] = [];
    for (let a = 0; a < 9000 && this.fishSpots.length < fishTarget; a++) {
      const f = Math.floor(rand() * 6);
      const ix = Math.floor(rand() * faceN);
      const iy = Math.floor(rand() * faceN);
      const idx = iy * faceN + ix;
      const h = faceHeights[f][idx];
      // Coastal shallows / rivers just below sea level
      if (h > -4 || h < -95) continue;

      const dArr = faceDirs[f];
      const dir = new THREE.Vector3(dArr[idx * 3], dArr[idx * 3 + 1], dArr[idx * 3 + 2]).normalize();
      if (fishSpotsUsed.some((p) => p.distanceTo(dir) < 0.16)) continue;
      fishSpotsUsed.push(dir);

      const [tu, tv] = makeTangentBasis(dir);
      const fishGroup = new THREE.Group();
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.14 * scale, 0.72 * scale, 5), this.matFishSilver);
      body.rotation.x = Math.PI / 2;
      fishGroup.add(body);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12 * scale, 0.24 * scale, 3), this.matFishSilver);
      tail.rotation.x = -Math.PI / 2;
      tail.position.z = -0.38 * scale;
      fishGroup.add(tail);
      fishGroup.visible = false;
      this.root.add(fishGroup);

      const makeRipple = (): THREE.Mesh => {
        const mat = new THREE.MeshBasicMaterial({
          color: 0xdff6ff,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.35 * scale, 0.56 * scale, 18), mat);
        ring.geometry.rotateX(-Math.PI / 2);
        placeOnSphere(ring, dir, R + 0.14 * scale, 0);
        ring.visible = false;
        this.root.add(ring);
        return ring;
      };

      this.fishSpots.push({
        dir,
        tangentU: tu,
        tangentV: tv,
        fishGroup,
        rippleA: makeRipple(),
        rippleB: makeRipple(),
        cycleLen: 4.5 + rand() * 6.5,
        timer: rand() * 5.0,
        active: false,
        jumpAge: 0,
        jumpDuration: 1.15,
      });
    }

    // 2b. Shoreline Reeds + Hovering Dragonflies & Dusk Fireflies + Lapping Waves + Anchored Canoes
    const shoreUsed: THREE.Vector3[] = [];
    for (let a = 0; a < 14000 && (this.reedHoverers.length < reedTarget * 2 || this.shoreWaves.length < waveTarget || this.anchoredCanoes.length < canoeTarget); a++) {
      const f = Math.floor(rand() * 6);
      const ix = 1 + Math.floor(rand() * (faceN - 2));
      const iy = 1 + Math.floor(rand() * (faceN - 2));
      const idx = iy * faceN + ix;
      const h = faceHeights[f][idx];
      // Strictly right along the water's edge
      if (h < -8 || h > 16) continue;

      const dArr = faceDirs[f];
      const dir = new THREE.Vector3(dArr[idx * 3], dArr[idx * 3 + 1], dArr[idx * 3 + 2]).normalize();
      if (shoreUsed.some((p) => p.distanceTo(dir) < 0.12)) continue;

      // Determine inland gradient direction (towards higher ground)
      const hR = faceHeights[f][idx + 1];
      const hL = faceHeights[f][idx - 1];
      const hU = faceHeights[f][idx + faceN];
      const hD = faceHeights[f][idx - faceN];
      const maxNb = Math.max(hR, hL, hU, hD);
      const minNb = Math.min(hR, hL, hU, hD);
      if (maxNb < 8 || minNb > -2) continue;

      shoreUsed.push(dir);
      const [tu, tv] = makeTangentBasis(dir);

      // Reeds + hovering dragonflies / dusk fireflies
      if (h >= 0 && this.reedHoverers.length < reedTarget * 2) {
        const reedCluster = new THREE.Group();
        const stalks = 4 + Math.floor(rand() * 3);
        for (let s = 0; s < stalks; s++) {
          const sh = (0.85 + rand() * 0.65) * scale;
          const stalk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.025 * scale, 0.04 * scale, sh, 4),
            this.matReedStem,
          );
          const ox = (rand() - 0.5) * 0.9 * scale;
          const oz = (rand() - 0.5) * 0.9 * scale;
          stalk.position.set(ox, sh * 0.5, oz);
          stalk.rotation.z = (rand() - 0.5) * 0.25;
          stalk.rotation.x = (rand() - 0.5) * 0.25;
          reedCluster.add(stalk);

          if (s % 2 === 0) {
            const head = new THREE.Mesh(
              new THREE.CylinderGeometry(0.048 * scale, 0.048 * scale, 0.22 * scale, 5),
              this.matCattail,
            );
            head.position.set(ox, sh * 0.92, oz);
            reedCluster.add(head);
          }
        }
        const surfR = R + Math.max(0, h) * hs;
        placeOnSphere(reedCluster, dir, surfR - 0.05, rand() * Math.PI * 2);
        this.root.add(reedCluster);

        // Add 1 muted dragonfly (day) + 1 warm firefly (dusk)
        const basePos = dir.clone().multiplyScalar(surfR + 1.15 * scale);
        for (let k = 0; k < 2; k++) {
          const isFirefly = k === 1;
          const mat = new THREE.MeshBasicMaterial({
            color: isFirefly ? 0xdec86e : 0x5ca69c,
            transparent: true,
            opacity: isFirefly ? 0.0 : 0.8,
            depthWrite: false,
          });
          const mesh = new THREE.Mesh(
            isFirefly
              ? new THREE.SphereGeometry(0.095 * scale, 5, 4)
              : new THREE.BoxGeometry(0.24 * scale, 0.04 * scale, 0.18 * scale),
            mat,
          );
          mesh.position.copy(basePos);
          this.root.add(mesh);
          this.reedHoverers.push({
            basePos,
            up: dir.clone(),
            tu,
            tv,
            mesh,
            mat,
            phase: rand() * Math.PI * 2,
            radius: (0.7 + rand() * 0.9) * scale,
            speed: isFirefly ? 1.4 + rand() * 0.8 : 3.2 + rand() * 1.4,
            isFirefly,
          });
        }
      }

      // Lapping shoreline foam wave ribbon
      if (this.shoreWaves.length < waveTarget) {
        const waveMat = new THREE.MeshBasicMaterial({
          color: 0xd6e8f0,
          transparent: true,
          opacity: 0.32,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const waveMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(3.4 * scale, 0.55 * scale),
          waveMat,
        );
        waveMesh.geometry.rotateX(-Math.PI / 2);

        // Compute inward shoreline normal on tangent plane
        const idxHigh =
          hR >= hL && hR >= hU && hR >= hD
            ? idx + 1
            : hL >= hU && hL >= hD
              ? idx - 1
              : hU >= hD
                ? idx + faceN
                : idx - faceN;
        const highDir = new THREE.Vector3(
          dArr[idxHigh * 3],
          dArr[idxHigh * 3 + 1],
          dArr[idxHigh * 3 + 2],
        ).normalize();
        const inwardDir = highDir.sub(dir).normalize();
        const alongShore = new THREE.Vector3().crossVectors(dir, inwardDir).normalize();
        const correctedInward = new THREE.Vector3().crossVectors(alongShore, dir).normalize();

        _tmpMat.makeBasis(alongShore, dir, correctedInward);
        waveMesh.quaternion.setFromRotationMatrix(_tmpMat);
        waveMesh.position.copy(dir).multiplyScalar(R + 0.14 * scale);
        this.root.add(waveMesh);

        this.shoreWaves.push({
          mesh: waveMesh,
          mat: waveMat,
          baseDir: dir.clone(),
          inwardDir: correctedInward,
          phase: rand() * Math.PI * 2,
          speed: 1.15 + rand() * 0.45,
        });
      }

      // Anchored cedar canoe gently bobbing in calm coves
      if (h < -1 && this.anchoredCanoes.length < canoeTarget && rand() < 0.45) {
        const canoe = createDugoutCanoeMesh();
        canoe.scale.setScalar(1.05 * scale);
        placeOnSphere(canoe, dir, R + 0.06 * scale, rand() * Math.PI * 2);
        this.root.add(canoe);
        this.anchoredCanoes.push({
          group: canoe,
          baseDir: dir.clone(),
          baseQuat: canoe.quaternion.clone(),
          phase: rand() * Math.PI * 2,
        });
      }
    }

    // -----------------------------------------------------------------------
    // 3. ANCIENT RUINS & TERRAIN LANDMARKS (Sparse hilltop ruins & totems)
    // -----------------------------------------------------------------------
    const landmarkTarget = 9;
    const landmarkKinds: Array<'petroglyph' | 'cairn' | 'totem' | 'charred_fire'> = [
      'petroglyph',
      'cairn',
      'totem',
      'charred_fire',
    ];
    const landmarkDirs: THREE.Vector3[] = [];

    for (let a = 0; a < 9000 && landmarkDirs.length < landmarkTarget; a++) {
      const f = Math.floor(rand() * 6);
      const ix = Math.floor(rand() * faceN);
      const iy = Math.floor(rand() * faceN);
      const idx = iy * faceN + ix;
      const h = faceHeights[f][idx];
      // Prefer open hills & elevated ridges
      if (h < 55 || h > 440) continue;
      if (facePaths[f][idx] > 0.18) continue;

      const dArr = faceDirs[f];
      const nArr = faceNormals[f];
      const dir = new THREE.Vector3(dArr[idx * 3], dArr[idx * 3 + 1], dArr[idx * 3 + 2]).normalize();
      _tmpV1.set(nArr[idx * 3], nArr[idx * 3 + 1], nArr[idx * 3 + 2]);
      if (dir.dot(_tmpV1) < 0.82) continue;
      if (isBlocked(dir)) continue;
      if (landmarkDirs.some((p) => p.distanceTo(dir) < 0.26)) continue;

      landmarkDirs.push(dir);
      const kind = landmarkKinds[landmarkDirs.length % landmarkKinds.length];
      const landmark = this.buildLandmark(kind, rand);
      landmark.scale.setScalar((0.95 + rand() * 0.25) * scale);
      const surfR = R + h * hs - 0.08;
      placeOnSphere(landmark, dir, surfR, rand() * Math.PI * 2);
      this.root.add(landmark);
    }
  }

  /**
   * Scares nearby ground critters (deer, rabbits, foxes) so they bolt away from
   * chopping Braves, marching units, or imminent Volcano/Earthquake strikes.
   */
  public triggerCritterPanic(
    worldDir: THREE.Vector3,
    angularRadius = 0.22,
    duration = 5.5,
  ): void {
    const cosThresh = Math.cos(angularRadius);
    for (let i = 0; i < this.critters.length; i++) {
      const c = this.critters[i];
      const dot = c.dir.dot(worldDir);
      if (dot < cosThresh) continue;

      // Compute tangent escape direction pointing straight away from the threat
      _tmpV1.copy(c.dir).sub(worldDir);
      _tmpV1.addScaledVector(c.dir, -_tmpV1.dot(c.dir));
      if (_tmpV1.lengthSq() > 1e-6) {
        c.targetHeading.copy(_tmpV1).normalize();
        c.heading.copy(c.targetHeading);
      }
      c.state = 'flee';
      c.panicTimer = Math.max(c.panicTimer, duration);
      c.stateTimer = c.panicTimer;
    }
  }

  public update(dt: number, elapsed: number, duskFactor: number): void {
    const R = this.planetRadius;
    const hs = this.heightScale;
    const scale = this.propScale;

    // 1. Update Reactive Ground Critters
    for (let i = 0; i < this.critters.length; i++) {
      const c = this.critters[i];
      if (c.panicTimer > 0) {
        c.panicTimer = Math.max(0, c.panicTimer - dt);
        if (c.panicTimer <= 0) {
          c.state = 'graze';
          c.stateTimer = 2.0 + (i % 5) * 0.6;
        }
      } else {
        c.stateTimer -= dt;
        if (c.stateTimer <= 0) {
          if (c.state === 'graze') {
            c.state = 'roam';
            c.stateTimer = 2.5 + ((i * 37) % 10) * 0.35;
            // Pick a gentle wander turn
            _tmpV1.crossVectors(c.dir, c.heading).normalize();
            const turn = Math.sin(elapsed * 1.7 + c.phase) * 0.85;
            c.targetHeading
              .copy(c.heading)
              .addScaledVector(_tmpV1, turn)
              .normalize();
          } else {
            c.state = 'graze';
            c.stateTimer = 3.0 + ((i * 19) % 10) * 0.45;
          }
        }
      }

      const moving = c.state === 'roam' || c.state === 'flee';
      const moveSpeed = c.state === 'flee' ? c.speed * 3.1 : c.speed;

      if (moving && this.sampleHeightAtDir) {
        // Smoothly steer heading
        c.heading.lerp(c.targetHeading, Math.min(1, dt * 4.5));
        c.heading.addScaledVector(c.dir, -c.heading.dot(c.dir)).normalize();

        _tmpV1.copy(c.dir).addScaledVector(c.heading, moveSpeed * dt).normalize();
        const nextH = this.sampleHeightAtDir(_tmpV1);
        if (nextH > 14 && nextH < 410) {
          c.dir.copy(_tmpV1);
        } else {
          // Bounce away from shoreline or sheer peaks
          c.heading.negate();
          c.targetHeading.copy(c.heading);
        }
      }

      const hNow = this.sampleHeightAtDir ? this.sampleHeightAtDir(c.dir) : 40;
      const strideRate = c.state === 'flee' ? 17 : c.kind === 'rabbit' ? 11 : 7.5;
      const hopLift = moving
        ? Math.abs(Math.sin(elapsed * strideRate + c.phase)) *
          (c.kind === 'rabbit' ? 0.45 : c.state === 'flee' ? 0.32 : 0.14) *
          scale
        : 0;

      const surfR = R + Math.max(0, hNow) * hs + hopLift;
      c.group.position.copy(c.dir).multiplyScalar(surfR);

      // Re-orthogonalize forward/right basis on sphere
      _tmpV2.copy(c.heading).addScaledVector(c.dir, -c.heading.dot(c.dir)).normalize();
      _tmpV3.crossVectors(c.dir, _tmpV2).normalize();
      _tmpMat.makeBasis(_tmpV3, c.dir, _tmpV2);
      c.group.quaternion.setFromRotationMatrix(_tmpMat);

      // Gentle grazing head-dip when idle
      if (c.headPivot) {
        c.headPivot.rotation.x =
          c.state === 'graze'
            ? 0.45 + Math.sin(elapsed * 2.2 + c.phase) * 0.18
            : c.state === 'flee'
              ? -0.18
              : Math.sin(elapsed * strideRate + c.phase) * 0.08;
      }
    }

    // 2. Update Jumping Fish & Expanding Water Ripples
    for (let i = 0; i < this.fishSpots.length; i++) {
      const spot = this.fishSpots[i];
      if (!spot.active) {
        spot.timer -= dt;
        if (spot.timer <= 0) {
          spot.active = true;
          spot.jumpAge = 0;
          spot.fishGroup.visible = true;
          spot.rippleA.visible = true;
          spot.rippleB.visible = true;
        }
        continue;
      }

      spot.jumpAge += dt;
      const t = spot.jumpAge / spot.jumpDuration;
      if (t >= 1.45) {
        spot.active = false;
        spot.timer = spot.cycleLen;
        spot.fishGroup.visible = false;
        spot.rippleA.visible = false;
        spot.rippleB.visible = false;
        continue;
      }

      if (t <= 1.0) {
        // Parabolic leap arc along tangentU
        const arcH = Math.sin(t * Math.PI) * 1.45 * scale;
        const arcSpan = (t - 0.5) * 1.9 * scale;
        _tmpV1
          .copy(spot.dir)
          .multiplyScalar(R + arcH)
          .addScaledVector(spot.tangentU, arcSpan);
        spot.fishGroup.position.copy(_tmpV1);

        // Aim fish tangent to leap velocity
        const pitch = Math.cos(t * Math.PI) * 1.1;
        _tmpV2
          .copy(spot.tangentU)
          .addScaledVector(spot.dir, pitch)
          .normalize();
        _tmpV3.crossVectors(spot.dir, _tmpV2).normalize();
        _tmpMat.makeBasis(_tmpV3, spot.dir, _tmpV2);
        spot.fishGroup.quaternion.setFromRotationMatrix(_tmpMat);
        spot.fishGroup.visible = true;
      } else {
        spot.fishGroup.visible = false;
      }

      // Expanding concentric splash ripples (entry + exit)
      const rT1 = Math.min(1, t / 0.95);
      spot.rippleA.scale.setScalar(0.6 + rT1 * 3.2);
      (spot.rippleA.material as THREE.MeshBasicMaterial).opacity =
        Math.max(0, (1 - rT1) * 0.55);

      const rT2 = Math.max(0, Math.min(1, (t - 0.45) / 1.0));
      spot.rippleB.visible = t > 0.45;
      spot.rippleB.scale.setScalar(0.5 + rT2 * 3.6);
      (spot.rippleB.material as THREE.MeshBasicMaterial).opacity =
        Math.max(0, (1 - rT2) * 0.5);
    }

    // 3. Update Hovering Dragonflies (day) & Glowing Fireflies (dusk/night) near reeds
    const fireflyVis = THREE.MathUtils.clamp((duskFactor - 0.15) / 0.55, 0.08, 1);
    const dragonflyVis = THREE.MathUtils.clamp(1.15 - duskFactor * 1.1, 0.15, 1);
    for (let i = 0; i < this.reedHoverers.length; i++) {
      const h = this.reedHoverers[i];
      const p = elapsed * h.speed + h.phase;
      const ox = Math.sin(p) * h.radius;
      const oz = Math.cos(p * 1.37) * h.radius * 0.72;
      const oy = Math.sin(p * 2.1) * 0.35 * scale;
      h.mesh.position
        .copy(h.basePos)
        .addScaledVector(h.tu, ox)
        .addScaledVector(h.tv, oz)
        .addScaledVector(h.up, oy);

      if (h.isFirefly) {
        const pulse = 0.45 + 0.55 * Math.sin(elapsed * 4.2 + h.phase);
        h.mat.opacity = fireflyVis * pulse;
        h.mesh.scale.setScalar(0.75 + pulse * 0.55);
      } else {
        h.mat.opacity = dragonflyVis * 0.85;
        h.mesh.rotation.y = p;
      }
    }

    // 4. Update Shoreline Lapping Waves
    for (let i = 0; i < this.shoreWaves.length; i++) {
      const w = this.shoreWaves[i];
      const cyc = (elapsed * w.speed + w.phase) % (Math.PI * 2);
      const t = cyc / (Math.PI * 2); // 0..1 inward wash
      const wash = Math.sin(t * Math.PI);
      const slide = (t - 0.35) * 1.35 * scale;
      w.mesh.position
        .copy(w.baseDir)
        .multiplyScalar(R + 0.13 * scale)
        .addScaledVector(w.inwardDir, slide);
      w.mesh.scale.set(0.85 + wash * 0.35, 1, 0.7 + wash * 0.5);
      w.mat.opacity = wash * 0.42;
    }

    // 5. Update Gently Bobbing Anchored Canoes
    for (let i = 0; i < this.anchoredCanoes.length; i++) {
      const ac = this.anchoredCanoes[i];
      const bob = Math.sin(elapsed * 1.65 + ac.phase) * 0.08 * scale;
      const roll = Math.sin(elapsed * 1.25 + ac.phase) * 0.06;
      ac.group.position.copy(ac.baseDir).multiplyScalar(R + 0.05 * scale + bob);
      _tmpRot.setFromAxisAngle(UP, roll);
      ac.group.quaternion.copy(ac.baseQuat).multiply(_tmpRot);
    }
  }

  public dispose(): void {
    this.clear();
    for (const m of this.sharedMaterials) m.dispose();
    for (const g of this.sharedGeometries) g.dispose();
    this.sharedMaterials.length = 0;
    this.sharedGeometries.length = 0;
  }
}
