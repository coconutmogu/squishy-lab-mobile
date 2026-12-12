import {BufferAttribute,Box3,DoubleSide,Mesh,MeshStandardMaterial,Raycaster,Vector3} from 'three';
import {MeshBVH,acceleratedRaycast} from 'three-mesh-bvh';
import {SqueezeController,type Contact,type Dent,type Vec3} from './squeeze';
export class Deformer {
 original:Float32Array;normals:Float32Array;mesh:Mesh;controller:SqueezeController;bounds:Box3;center:Vector3;span:number;
 private originalRay:Mesh;private lastSignature='';private cache=new Map<number,{key:string;values:Float32Array}>();
 changed=0;maxDisplacement=0;lastUpdateMs=0;updateTimes:number[]=[];
 constructor(mesh:Mesh,controller:SqueezeController){
 this.mesh=mesh;this.controller=controller;mesh.geometry=mesh.geometry.clone();const g=mesh.geometry;if(!g.attributes.normal)g.computeVertexNormals();g.computeBoundingBox();this.bounds=g.boundingBox!.clone();this.center=this.bounds.getCenter(new Vector3());const extent=this.bounds.getSize(new Vector3());this.span=Math.max(extent.x,extent.y,extent.z);controller.configure(this.span);
 this.original=new Float32Array(g.attributes.position.array);this.normals=new Float32Array(g.attributes.normal.array);(g as typeof g&{boundsTree:MeshBVH}).boundsTree=new MeshBVH(g);mesh.raycast=acceleratedRaycast;
 const originalGeometry=g.clone();(originalGeometry as typeof g&{boundsTree:MeshBVH}).boundsTree=new MeshBVH(originalGeometry);this.originalRay=new Mesh(originalGeometry,new MeshStandardMaterial({side:DoubleSide}));this.originalRay.raycast=acceleratedRaycast;
 const mat=(mesh.material as MeshStandardMaterial).clone();mat.onBeforeCompile=()=>{};mat.customProgramCacheKey=()=> 'foam-original-surface';mat.metalness=0;mat.metalnessMap=null;mat.roughness=.94;mat.envMapIntensity=.28;mat.transparent=false;mat.opacity=1;mat.visible=true;mat.depthWrite=true;mat.side=DoubleSide;mat.flatShading=true;mesh.material=mat;
 }
 pair(axis:'x'|'y'|'z'|Vector3,mid?:Vector3):Contact[]{const n=typeof axis==='string'?new Vector3(axis==='x'?1:0,axis==='y'?1:0,axis==='z'?1:0):axis.clone().normalize();const center=mid??this.center;return [1,-1].map(sign=>{const ray=new Raycaster(center.clone().addScaledVector(n,this.span*2*sign),n.clone().multiplyScalar(-sign),0,this.span*4);const hit=ray.intersectObject(this.originalRay,false)[0];if(!hit)throw Error('此方向无法找到成对受力面');return {position:hit.point.toArray(),direction:n.clone().multiplyScalar(-sign).toArray(),pressure:0,radius:this.span*.40}})}
 private weights(d:Dent){const key=JSON.stringify([d.position.map(x=>Math.round(x/this.span*100)),d.direction.map(x=>Math.round(x*30)),Math.round(d.radius/this.span*100),d.wrinkles]);const old=this.cache.get(d.id);if(old?.key===key)return old.values;const values=new Float32Array(this.original.length/3),n=new Vector3(...d.direction),u=new Vector3(Math.abs(n.y)<.9?0:1,Math.abs(n.y)<.9?1:0,0).cross(n).normalize(),v=n.clone().cross(u),L=this.span;
 for(let i=0;i<values.length;i++){const k=i*3,x=this.original[k]-d.position[0],y=this.original[k+1]-d.position[1],z=this.original[k+2]-d.position[2];const a=x*u.x+y*u.y+z*u.z,b=x*v.x+y*v.y+z*v.z,q2=(x*x+y*y+z*z)/(d.radius*d.radius);if(q2>=1)continue;const fold=1+d.wrinkles*.06*Math.sin(a*22/L)*Math.sin(b*17/L)*q2;values[i]=(1-q2)**3*fold;}
 this.cache.set(d.id,{key,values});return values}
 tick(dt:number,time:number){
 this.controller.advance(dt,time);const dents=this.controller.dents.filter(d=>d.amplitude>this.span*1e-7);const signature=JSON.stringify(dents);if(signature===this.lastSignature)return;this.lastSignature=signature;const begin=performance.now();
 for(const id of this.cache.keys())if(!dents.some(d=>d.id===id))this.cache.delete(id);
 const kernels=dents.map(d=>({d,w:this.weights(d)})),positions=this.mesh.geometry.attributes.position as BufferAttribute;
 this.changed=0;this.maxDisplacement=0;
 for(let index=0;index<this.original.length/3;index++){const k=index*3,ox=this.original[k],oy=this.original[k+1],oz=this.original[k+2];let dx=0,dy=0,dz=0,sum=0,strongest=0;
 for(const {d,w} of kernels){const amount=w[index]*d.amplitude;dx+=d.direction[0]*amount;dy+=d.direction[1]*amount;dz+=d.direction[2]*amount;sum+=amount;strongest=Math.max(strongest,amount)}
 const blend=sum?Math.min(1,strongest*1.12/sum):1;let x=ox+dx*blend,y=oy+dy*blend,z=oz+dz*blend;
 positions.setXYZ(index,x,y,z);const displacement=Math.hypot(x-ox,y-oy,z-oz);if(displacement>this.span*1e-6)this.changed++;this.maxDisplacement=Math.max(this.maxDisplacement,displacement);
 }
 positions.needsUpdate=true;(this.mesh.geometry as typeof this.mesh.geometry&{boundsTree:MeshBVH}).boundsTree.refit();this.lastUpdateMs=performance.now()-begin;this.updateTimes.push(this.lastUpdateMs);if(this.updateTimes.length>180)this.updateTimes.shift();
 }
 get pressure(){return this.controller.pressure}get current(){return this.controller.dents}
}
