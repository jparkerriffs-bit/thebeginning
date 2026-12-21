import * as THREE from 'three';
THREE.TextureLoader.prototype.load = function () { return new THREE.Texture(); };
const { TDSLoader } = await import('three/examples/jsm/loaders/TDSLoader.js');
import fs from 'fs';
const loader = new TDSLoader();
for (const fname of ['hut1_blue.3ds','hut3_blue.3ds','warrior_train_blue.3ds','fw_train_blue.3ds','tower_blue.3ds']) {
  const buf = fs.readFileSync('public/assets/models/3ds/'+fname);
  const g = loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset+buf.byteLength), '');
  g.updateMatrixWorld(true);
  // collect verts with |x|,|z| near extremes per mesh, report material
  console.log('=== '+fname);
  g.traverse(o => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    const idx = o.geometry.index;
    // world-space bbox
    o.geometry.computeBoundingBox();
    const bb = o.geometry.boundingBox;
    // apply matrixWorld
    const m = new THREE.Matrix4().multiplyMatrices(o.matrixWorld, new THREE.Matrix4());
    const v = new THREE.Vector3();
    let minZ=1e9,maxZ=-1e9,minX=1e9,maxX=-1e9;
    const zs=[];
    for (let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
      if(v.z<minZ)minZ=v.z; if(v.z>maxZ)maxZ=v.z;
      if(v.x<minX)minX=v.x; if(v.x>maxX)maxX=v.x;
    }
    const mat = Array.isArray(o.material)?o.material.map(x=>x.name).join(','):o.material.name;
    console.log(` ${o.name} mat=${mat} x[${minX.toFixed(2)},${maxX.toFixed(2)}] z[${minZ.toFixed(2)},${maxZ.toFixed(2)}]`);
  });
}
