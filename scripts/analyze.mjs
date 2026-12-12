import fs from 'node:fs';
const b=fs.readFileSync('public/models/lychee.glb');
if(b.toString('ascii',0,4)!=='glTF'||b.readUInt32LE(4)!==2||b.readUInt32LE(8)!==b.length)throw Error('Invalid GLB header');
let p=12,j; const chunks=[];while(p<b.length){const n=b.readUInt32LE(p),t=b.readUInt32LE(p+4);if(p+8+n>b.length)throw Error('Truncated chunk');chunks.push({type:t,bytes:n});if(t===0x4e4f534a)j=JSON.parse(b.toString('utf8',p+8,p+8+n));p+=8+n;}
for(const v of j.bufferViews||[])if(v.byteOffset+v.byteLength>j.buffers[v.buffer].byteLength)throw Error('Invalid buffer view');
const report={bytes:b.length,chunks,asset:j.asset,extensions:j.extensionsUsed,meshes:j.meshes.map(m=>({name:m.name,primitives:m.primitives.map(p=>({vertices:j.accessors[p.attributes.POSITION].count,triangles:p.indices!==undefined?j.accessors[p.indices].count/3:null,bounds:j.accessors[p.attributes.POSITION],material:p.material}))})),materials:j.materials,images:j.images,textures:j.textures};
fs.writeFileSync('outputs/model-analysis.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
