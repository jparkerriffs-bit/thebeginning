const fs=require('fs'),zlib=require('zlib');
function decodePNG(file){
  const b=fs.readFileSync(file);
  let pos=8;const idat=[];let w,h,ct,bd;
  while(pos<b.length){
    const len=b.readUInt32BE(pos);const type=b.toString('ascii',pos+4,pos+8);
    const data=b.slice(pos+8,pos+8+len);
    if(type==='IHDR'){w=data.readUInt32BE(0);h=data.readUInt32BE(4);bd=data[8];ct=data[9];}
    if(type==='IDAT')idat.push(data);
    pos+=12+len;
  }
  const raw=zlib.inflateSync(Buffer.concat(idat));
  const ch=ct===6?4:ct===2?3:ct===3?1:ct===0?1:ct===4?2:ct===6?4:null;
  const stride=w*ch;
  const out=Buffer.alloc(h*stride);
  let prev=Buffer.alloc(stride);
  for(let y=0;y<h;y++){
    const f=raw[y*(stride+1)];const row=raw.slice(y*(stride+1)+1,(y+1)*(stride+1));
    const cur=Buffer.alloc(stride);
    for(let x=0;x<stride;x++){
      const a=x>=ch?cur[x-ch]:0, bb=prev[x], c=x>=ch?prev[x-ch]:0;
      let v=row[x];
      if(f===1)v=(v+a)&255;else if(f===2)v=(v+bb)&255;else if(f===3)v=(v+((a+bb)>>1))&255;
      else if(f===4){const p=a+bb-c,pa=Math.abs(p-a),pb=Math.abs(p-bb),pc=Math.abs(p-c);v=(v+(pa<=pb&&pa<=pc?a:pb<=pc?bb:c))&255;}
      cur[x]=v;
    }
    cur.copy(out,y*stride);prev=cur;
  }
  return {w,h,ch,data:out};
}
const {w,h,ch,data}=decodePNG(process.argv[2]);
// ascii art luminance
const chars=' .:-=+*#%@';
for(let y=0;y<h;y++){
  let line='';
  for(let x=0;x<w;x++){
    const i=(y*w+x)*ch;
    const r=data[i],g=ch>1?data[i+1]:r,b=ch>2?data[i+2]:r,a=ch>3?data[i+3]:255;
    if(a<128){line+=' ';continue;}
    const lum=(r*299+g*587+b*114)/1000;
    line+=chars[Math.min(9,Math.floor(lum/256*10))];
  }
  console.log(line);
}
