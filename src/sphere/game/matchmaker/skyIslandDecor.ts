import * as THREE from 'three';
import {
  CELL_WORLD_SIZE_X,
  GRID_SIZE,
  gridToWorld,
  LevelHeightmap,
  sampleHeightmapAt,
  WORLD_HALF,
  WORLD_NORTH_SHIFT,
} from './levelData';

export interface SkyAbyssBackdrop {
  group: THREE.Group;
  update: (elapsed: number) => void;
  dispose: () => void;
}

export function createSkyAbyssBackdrop(waterY: number): SkyAbyssBackdrop {
  const group = new THREE.Group();
  group.name = 'SkyAbyssBackdrop';

  const cloudMaterial = new THREE.MeshStandardMaterial({
    color: 0x9dbbd2,
    roughness: 1,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
  const cloudGeometry = new THREE.SphereGeometry(1, 12, 8);
  const cloudPuffs: Array<{ mesh: THREE.Mesh; phase: number; speed: number }> = [];
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2;
    const radius = 150 + (i % 3) * 28;
    const mesh = new THREE.Mesh(cloudGeometry, cloudMaterial);
    mesh.position.set(
      Math.cos(angle) * radius,
      waterY + 1 - (i % 4) * 2,
      -WORLD_NORTH_SHIFT + Math.sin(angle) * radius,
    );
    mesh.scale.set(18 + (i % 4) * 4, 3 + (i % 3), 9 + (i % 5) * 2);
    group.add(mesh);
    cloudPuffs.push({ mesh, phase: angle, speed: 0.08 + (i % 3) * 0.02 });
  }

  return {
    group,
    update(elapsed) {
      for (const puff of cloudPuffs) {
        puff.mesh.position.x += Math.cos(puff.phase + elapsed * puff.speed) * 0.002;
        puff.mesh.position.z += Math.sin(puff.phase + elapsed * puff.speed) * 0.002;
      }
    },
    dispose() {
      cloudGeometry.dispose();
      cloudMaterial.dispose();
    },
  };
}

export function rebuildFloatingIslandUnderside(
  geometry: THREE.BufferGeometry,
  map: LevelHeightmap,
): void {
  const positions: number[] = [];
  const colors: number[] = [];
  const center = new THREE.Vector3(0, map.waterY - 24, -WORLD_NORTH_SHIFT);
  const rock = new THREE.Color();
  const addTriangle = (
    a: THREE.Vector3,
    b: THREE.Vector3,
    shade: number,
  ) => {
    rock.setRGB(shade * 0.48, shade * 0.52, shade * 0.56);
    for (const point of [a, b, center]) {
      positions.push(point.x, point.y, point.z);
      colors.push(rock.r, rock.g, rock.b);
    }
  };

  for (let i = 0; i < GRID_SIZE - 1; i += 2) {
    const next = i + 2;
    const edges: Array<[number, number, number, number]> = [
      [i, 0, next, 0],
      [i, GRID_SIZE - 1, next, GRID_SIZE - 1],
      [0, i, 0, next],
      [GRID_SIZE - 1, i, GRID_SIZE - 1, next],
    ];
    for (const [gx1, gz1, gx2, gz2] of edges) {
      const a = gridToWorld(gx1, gz1);
      const b = gridToWorld(gx2, gz2);
      const pointA = new THREE.Vector3(
        a.x,
        map.words[gz1 * GRID_SIZE + gx1] * map.heightScale,
        a.z,
      );
      const pointB = new THREE.Vector3(
        b.x,
        map.words[gz2 * GRID_SIZE + gx2] * map.heightScale,
        b.z,
      );
      const shade = 0.58 + ((i * 17) % 31) / 100;
      addTriangle(pointA, pointB, shade);
      addTriangle(pointB, pointA, shade * 0.9);
    }
  }

  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
}

export function rebuildEdgeWaterfalls(
  group: THREE.Group,
  map: LevelHeightmap,
  waterfallMaterial: THREE.MeshBasicMaterial,
  mistMaterial: THREE.MeshBasicMaterial,
): void {
  for (const child of [...group.children]) {
    group.remove(child);
    if (child instanceof THREE.Mesh) child.geometry.dispose();
  }

  const positions: number[] = [];
  const colors: number[] = [];
  const addFall = (gx: number, gz: number, nextGx: number, nextGz: number) => {
    const a = gridToWorld(gx, gz);
    const b = gridToWorld(nextGx, nextGz);
    const sampleA = sampleHeightmapAt(map, a.x, a.z);
    const sampleB = sampleHeightmapAt(map, b.x, b.z);
    if (!sampleA || !sampleB || Math.max(sampleA.y, sampleB.y) <= map.waterY + 1) {
      return;
    }
    const bottomY = map.waterY - 4;
    const vertices = [
      [a.x, sampleA.y, a.z],
      [b.x, sampleB.y, b.z],
      [b.x, bottomY, b.z],
      [a.x, sampleA.y, a.z],
      [b.x, bottomY, b.z],
      [a.x, bottomY, a.z],
    ];
    for (let i = 0; i < vertices.length; i++) {
      const [x, y, z] = vertices[i];
      positions.push(x, y, z);
      const fade = i % 3 === 0 || i % 3 === 1 ? 1 : 0.35;
      colors.push(0.65 * fade, 0.83 * fade, fade);
    }
  };

  for (let i = 0; i < GRID_SIZE - 1; i += 2) {
    addFall(i, 0, i + 2, 0);
    addFall(i, GRID_SIZE - 1, i + 2, GRID_SIZE - 1);
    addFall(0, i, 0, i + 2);
    addFall(GRID_SIZE - 1, i, GRID_SIZE - 1, i + 2);
  }

  if (positions.length === 0) return;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const waterfalls = new THREE.Mesh(geometry, waterfallMaterial);
  waterfalls.name = 'EdgeWaterfallSheets';
  waterfalls.frustumCulled = false;
  group.add(waterfalls);

  const mistGeometry = new THREE.PlaneGeometry(
    Math.max(CELL_WORLD_SIZE_X, WORLD_HALF * 2),
    2.4,
  );
  const mist = new THREE.Mesh(mistGeometry, mistMaterial);
  mist.name = 'EdgeWaterfallMist';
  mist.rotation.x = -Math.PI / 2;
  mist.position.set(0, map.waterY - 1.5, -WORLD_NORTH_SHIFT);
  group.add(mist);
}
