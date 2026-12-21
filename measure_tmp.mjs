import * as THREE from 'three';
THREE.TextureLoader.prototype.load = function () { return new THREE.Texture(); };
const { TDSLoader } = await import('three/examples/jsm/loaders/TDSLoader.js');
import fs from 'fs';
import path from 'path';
const dir = 'public/assets/models/3ds';
const loader = new TDSLoader();
for (const f of process.argv.slice(2)) {
  const buf = fs.readFileSync(path.join(dir, f));
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const g = loader.parse(ab, '');
  g.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(g);
  const s = b.getSize(new THREE.Vector3());
  console.log(f.padEnd(26), 'size', s.x.toFixed(2), s.y.toFixed(2), s.z.toFixed(2), '| min', b.min.x.toFixed(2), b.min.y.toFixed(2), b.min.z.toFixed(2));
}
