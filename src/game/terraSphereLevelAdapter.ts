import * as THREE from 'three';
import { cubePointToUnitSphere, unitDirToFaceUV } from './roundWorld/noise';

const PLANET_FORMAT = 'populous-planet-v1';
const SUPPORTED_SPAWN_TYPE = 'mystic-shaman-spawn';
const MAX_FACE_SIZE = 1024;
const SEA_LEVEL_ELEVATION = 12;
const MAP_CAP_ANGLE = Math.PI * 0.42;

export interface TerraSphereSpawnPoint {
  team: number;
  u: number;
  v: number;
}

export interface TerraSphereLevelImport {
  elevations: Float32Array;
  spawns: TerraSphereSpawnPoint[];
}

interface PlanetFaces {
  faceN: number;
  faces: number[][];
  objects: unknown[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function parsePlanetFaces(value: unknown): PlanetFaces {
  if (!isRecord(value) || value.format !== PLANET_FORMAT || value.version !== 1) {
    throw new Error(
      'Unrecognized JSON format. Expected a TerraSphere editable planet file (populous-planet-v1).',
    );
  }

  const faceN = value.faceN;
  const faces = value.faces;
  if (
    typeof faceN !== 'number' ||
    !Number.isInteger(faceN) ||
    faceN < 2 ||
    faceN > MAX_FACE_SIZE ||
    !Array.isArray(faces) ||
    faces.length !== 6
  ) {
    throw new Error('TerraSphere planet data has invalid cube-face dimensions.');
  }

  const parsedFaces = faces.map((face) => {
    if (
      !Array.isArray(face) ||
      face.length !== faceN * faceN ||
      face.some((height) => typeof height !== 'number' || !Number.isFinite(height))
    ) {
      throw new Error('TerraSphere planet data has an invalid or incomplete height face.');
    }
    return face as number[];
  });

  const objects = value.objects;
  if (objects !== undefined && !Array.isArray(objects)) {
    throw new Error('TerraSphere planet data has an invalid objects list.');
  }

  return { faceN, faces: parsedFaces, objects: (objects as unknown[] | undefined) ?? [] };
}

function sampleFace(faces: number[][], faceN: number, direction: THREE.Vector3): number {
  const { face, u01, v01 } = unitDirToFaceUV(direction.x, direction.y, direction.z);
  const x = Math.max(0, Math.min(faceN - 1, u01 * (faceN - 1)));
  const y = Math.max(0, Math.min(faceN - 1, v01 * (faceN - 1)));
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(faceN - 1, x0 + 1);
  const y1 = Math.min(faceN - 1, y0 + 1);
  const tx = x - x0;
  const ty = y - y0;
  const data = faces[face];
  const top = data[y0 * faceN + x0] * (1 - tx) + data[y0 * faceN + x1] * tx;
  const bottom = data[y1 * faceN + x0] * (1 - tx) + data[y1 * faceN + x1] * tx;
  return top * (1 - ty) + bottom * ty;
}

interface SpawnCandidate {
  team: number;
  direction: THREE.Vector3;
}

interface MapCapFrame {
  center: THREE.Vector3;
  right: THREE.Vector3;
  down: THREE.Vector3;
}

function parseSpawnCandidates(objects: unknown[]): SpawnCandidate[] {
  const candidates: SpawnCandidate[] = [];
  const teams = new Set<number>();

  for (const object of objects) {
    if (!isRecord(object)) continue;

    const typeTeam = typeof object.type === 'string'
      ? /^team([1-8])_spawn$/.exec(object.type)?.[1]
      : undefined;
    const team = object.type === SUPPORTED_SPAWN_TYPE ? 1 : Number(typeTeam);
    if (!Number.isInteger(team) || team < 1 || team > 8) continue;

    if (
      !Array.isArray(object.dir) ||
      object.dir.length !== 3 ||
      object.dir.some((component) => typeof component !== 'number' || !Number.isFinite(component))
    ) {
      throw new Error('TerraSphere contains a general spawn point with invalid team or direction data.');
    }

    if (teams.has(team)) continue;
    const [dx, dy, dz] = object.dir as number[];
    const length = Math.hypot(dx, dy, dz);
    if (length === 0) {
      throw new Error('TerraSphere contains a general spawn point with an empty direction.');
    }

    candidates.push({
      team,
      direction: new THREE.Vector3(dx / length, dy / length, dz / length),
    });
    teams.add(team);
  }

  return candidates;
}

function findLandCenter(faces: number[][], faceN: number): THREE.Vector3 | null {
  const center = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const stride = Math.max(1, Math.floor(faceN / 128));

  for (let face = 0; face < 6; face++) {
    for (let y = 0; y < faceN; y += stride) {
      const v = (y / (faceN - 1)) * 2 - 1;
      for (let x = 0; x < faceN; x += stride) {
        const elevation = faces[face][y * faceN + x];
        const weight = Math.max(0, elevation - SEA_LEVEL_ELEVATION);
        if (weight === 0) continue;
        const u = (x / (faceN - 1)) * 2 - 1;
        cubePointToUnitSphere(face, u, v, direction);
        center.addScaledVector(direction, weight);
      }
    }
  }

  if (center.lengthSq() < 1e-8) return null;
  return center.normalize();
}

function makeMapCapFrame(center: THREE.Vector3): MapCapFrame {
  const axis = Math.abs(center.y) > 0.96
    ? new THREE.Vector3(0, 0, 1)
    : new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(center, axis).normalize();
  const down = new THREE.Vector3().crossVectors(right, center).normalize();
  return { center, right, down };
}

function directionFromMapUV(u: number, v: number, frame: MapCapFrame): THREE.Vector3 {
  const mx = (u - 0.5) * 2;
  const mz = (v - 0.5) * 2;
  const radius = Math.hypot(mx, mz);
  if (radius < 1e-8) return frame.center.clone();

  const theta = radius * MAP_CAP_ANGLE;
  return frame.center.clone().multiplyScalar(Math.cos(theta))
    .addScaledVector(frame.right, (mx / radius) * Math.sin(theta))
    .addScaledVector(frame.down, (mz / radius) * Math.sin(theta))
    .normalize();
}

function mapUVFromDirection(direction: THREE.Vector3, frame: MapCapFrame): { u: number; v: number } {
  const dir = direction.clone().normalize();
  const cosTheta = Math.max(-1, Math.min(1, dir.dot(frame.center)));
  const theta = Math.acos(cosTheta);
  const tangent = dir.addScaledVector(frame.center, -cosTheta);
  if (tangent.lengthSq() < 1e-8) {
    return cosTheta >= 0 ? { u: 0.5, v: 0.5 } : { u: 1, v: 0.5 };
  }

  tangent.normalize();
  const radius = theta / MAP_CAP_ANGLE;
  const mx = radius * tangent.dot(frame.right);
  const mz = radius * tangent.dot(frame.down);
  return {
    u: Math.max(0, Math.min(1, 0.5 + mx * 0.5)),
    v: Math.max(0, Math.min(1, 0.5 + mz * 0.5)),
  };
}

function parseSpawnPoints(candidates: SpawnCandidate[], frame: MapCapFrame): TerraSphereSpawnPoint[] {
  return candidates.map(({ team, direction }) => ({
    team,
    ...mapUVFromDirection(direction, frame),
  }));
}

export function importTerraSpherePlanetV1(
  value: unknown,
  outputSize: number,
): TerraSphereLevelImport {
  if (!Number.isInteger(outputSize) || outputSize < 2) {
    throw new Error('TerraSphere import requires an output grid at least 2x2.');
  }
  const { faceN, faces, objects } = parsePlanetFaces(value);
  const spawnCandidates = parseSpawnCandidates(objects);
  const teamOneSpawn = spawnCandidates.find((spawn) => spawn.team === 1);
  const center = findLandCenter(faces, faceN) ?? teamOneSpawn?.direction ?? new THREE.Vector3(0, 1, 0);
  const frame = makeMapCapFrame(center.clone());
  const elevations = new Float32Array(outputSize * outputSize);

  for (let y = 0; y < outputSize; y++) {
    const v = y / (outputSize - 1);
    for (let x = 0; x < outputSize; x++) {
      const u = x / (outputSize - 1);
      elevations[y * outputSize + x] = sampleFace(faces, faceN, directionFromMapUV(u, v, frame));
    }
  }

  return { elevations, spawns: parseSpawnPoints(spawnCandidates, frame) };
}
