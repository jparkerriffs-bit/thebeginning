import * as THREE from 'three';
THREE.TextureLoader.prototype.load = function () { return new THREE.Texture(); };
const { TDSLoader } = await import('three/examples/jsm/loaders/TDSLoader.js');
import fs from 'fs';
const loader = new TDSLoader();
for (const fname of ['hut1_blue.3ds','hut2_blue.3ds','hut3_blue.3ds','warrior_train_blue.3ds','fw_train_blue.3ds','tower_blue.3ds']) {
  const buf = fs.readFileSync('public/assets/models/3ds/'+fname);
  const g = loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset+buf.byteLength), '');
  g.updateMatrixWorld(true);
  console.log('=== '+fname);
  g.traverse(o=>{
    if(!o.isMesh) return;
    const mat=Array.isArray(o.material)?o.material[0].name:o.material.name;
    if(mat!=='t169') return;
    const pos=o.geometry.attributes.position, nrm=o.geometry.attributes.normal;
    const idx=o.geometry.index;
    const v=new THREE.Vector3(), n=new THREE.Vector3(), nm=new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
    // for each triangle compute world normal & centroid, print dominant axis
    const tris = idx? idx.count/3 : pos.count/3;
    for(let t=0;t<Math.min(tris,12);t++){
      const a=idx?idx.getX(t*3):t*3, b=idx?idx.getX(t*3+1):t*3+1, c=idx?idx.getX(t*3+2):t*3+2;
      v.fromBufferAttribute(pos,a).applyMatrix4(o.matrixWorld);
      const p1=v.clone();
      v.fromBufferAttribute(pos,b).applyMatrix4(o.matrixWorld); const p2=v.clone();
      v.fromBufferAttribute(pos,c).applyMatrix4(o.matrixWorld); const p3=v.clone();
      const e1=p2.clone().sub(p1), e2=p3.clone().sub(p1);
      const fn=e1.cross(e2).normalize();
      const ctr=p1.clone().add(p2).add(p3).multiplyScalar(1/3);
      console.log(`  tri n=(${fn.x.toFixed(2)},${fn.y.toFixed(2)},${fn.z.toFixed(2)}) c=(${ctr.x.toFixed(2)},${ctr.y.toFixed(2)},${ctr.z.toFixed(2)})`);
    }
  });
}
