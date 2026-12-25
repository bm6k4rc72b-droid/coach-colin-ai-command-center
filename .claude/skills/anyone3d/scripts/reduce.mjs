// Optional working-copy simplification for a front-facing Tripo GLB. Leave all
// image, UV, normal, and position bytes in place. Only change the index stream.
import fs from 'node:fs';
import {MeshoptSimplifier as M} from 'three/addons/libs/meshopt_simplifier.module.js';

const [, , source, dest, goal='520000']=process.argv;
function check(ok,what){if(!ok) throw Error(what+' — use the original GLB without --reduce')}
const input=fs.readFileSync(source),target=Number(goal);
check(Number.isSafeInteger(target)&&target>=40000,'Triangle target out of range');
const end=20+input.readUInt32LE(12);
const doc=JSON.parse(input.toString('utf8',20,end));
const bin=input.subarray(end+8);
check(doc.meshes.length===1&&doc.meshes[0].primitives.length===1&&
  doc.buffers.length===1&&!doc.buffers[0].uri&&!doc.animations&&!doc.skins,'Expected one static mesh');
const p=doc.meshes[0].primitives[0];
check((p.mode??4)===4&&!p.extensions&&!p.targets,'Expected uncompressed triangles');
function view(id,size,Type=Float32Array){
  const a=doc.accessors[id],v=doc.bufferViews[a.bufferView];
  check(!a.sparse&&!v.byteStride&&!v.extensions&&a.componentType===(Type===Float32Array?5126:5125)
    &&a.type===['','SCALAR','VEC2','VEC3'][size],'Expected contiguous float data and uint32 indices');
  return new Type(bin.buffer,bin.byteOffset+(v.byteOffset??0)+(a.byteOffset??0),a.count*size);
}
const pos=view(p.attributes.POSITION,3),uv=view(p.attributes.TEXCOORD_0,2),index=view(p.indices,1,Uint32Array);
if(index.length<=target*3){
  fs.copyFileSync(source,dest,fs.constants.COPYFILE_EXCL);
}else{
  const a=doc.accessors[p.attributes.POSITION],lock=new Uint8Array(a.count);
  const span=a.max[1]-a.min[1],cx=(a.max[0]+a.min[0])/2,mid=(a.max[2]+a.min[2])/2;
  for(let i=0;i<lock.length;i++){
    const x=Math.abs(pos[3*i]-cx)/span,y=(pos[3*i+1]-a.min[1])/span,z=(pos[3*i+2]-mid)/span;
    if(z>.15&&((x<.145&&y>.18&&y<.34)||(x<.23&&y>.47&&y<.58)))lock[i]=1;
  }
  await M.ready;
  const [tri,error]=M.simplifyWithAttributes(index,pos,3,uv,2,[.16,.16],lock,3*target,.003);
  check(tri.length>0&&tri.length<=index.length,'Bad triangle count');
  const id=doc.accessors[p.indices];
  id.count=tri.length;
  delete id.min;delete id.max;
  index.set(tri);
  const raw=Buffer.from(JSON.stringify(doc));
  const header=Buffer.alloc(20+Math.ceil(raw.length/4)*4+8,32);
  input.copy(header,0,0,20);raw.copy(header,20);input.copy(header,header.length-8,end,end+8);
  header.writeUInt32LE(header.length-28,12);header.writeUInt32LE(header.length+bin.length,8);
  const fd=fs.openSync(dest,'wx');
  try{fs.writeFileSync(fd,header);fs.writeFileSync(fd,bin)}finally{fs.closeSync(fd)}
  console.log(JSON.stringify({input:index.length/3,triangles:tri.length/3,error,locked:lock.reduce((a,b)=>a+b,0)}));
}
