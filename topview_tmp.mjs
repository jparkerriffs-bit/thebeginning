import * as THREE from 'three';
THREE.TextureLoader.prototype.load = function () { return new THREE.Texture(); };
const { TDSLoader } = await import('three/examples/jsm/loaders/TDSLoader.js');
import fs from 'fs';
const loader = new TDSLoader();
const fname = process.argv[2] || 'hut1_blue.3ds';
const buf = fs.readFileSync('public/assets/models/3ds/'+fname);
const g = loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset+buf.byteLength), '');
g.updateMatrixWorld(true);
// top-down occupancy: x -> col, z -> row (z+ = down = front?)
const W=60,H=30;
const grid = Array.from({length:H},()=>Array(W).fill(' '));
const v = new THREE.Vector3();
const matCount = {};
g.traverse(o=>{
  if(!o.isMesh) return;
  const pos=o.geometry.attributes.position;
  const mat=Array.isArray(o.material)?o.material[0].name:o.material.name;
  matCount[mat]=(matCount[mat]||0)+pos.count;
  for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
    const cx=Math.round((v.x/1.4+1)*W/2);
    const cy=Math.round((v.z/1.4+1)*H/2);
    if(cx>=0&&cx<W&&cy>=0&&cy<H) grid[cy][cx]='#';
  }
});
console.log(fname, 'material vert counts:', JSON.stringify(matCount));
console.log('top view (x right, +z down):');
grid.forEach(r=>console.log(r.join('')));
