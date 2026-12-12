import {Mesh,PerspectiveCamera,Raycaster,Triangle,Vector2,Vector3,Matrix3} from 'three';import type {Vec3,Contact} from './squeeze';import {videoToCanvas} from './projection';
export interface SurfaceContact extends Contact {normal:Vec3;triangle:[number,number,number];barycentric:Vec3;screen:{clientX:number;clientY:number};world:Vec3}
export class SurfacePicker {
 mesh:Mesh;original:Float32Array;originalNormals:Float32Array;canvas:HTMLCanvasElement;camera:PerspectiveCamera;center:Vector3;
 constructor(mesh:Mesh,original:Float32Array,normals:Float32Array,canvas:HTMLCanvasElement,camera:PerspectiveCamera){this.mesh=mesh;this.original=original;this.originalNormals=normals;this.canvas=canvas;this.camera=camera;mesh.geometry.computeBoundingBox();this.center=mesh.geometry.boundingBox!.getCenter(new Vector3())}
 project(x:number,y:number,aspect=4/3){return videoToCanvas(x,y,aspect,this.canvas.getBoundingClientRect())}
 pickVideo(x:number,y:number,aspect=4/3){if(x<0||x>1||y<0||y>1)return null;const point=this.project(x,y,aspect);return this.pickClient(point.clientX,point.clientY)}
 preset(){const r=this.canvas.getBoundingClientRect();return this.pickClient(r.left+r.width/2,r.top+r.height/2)}
 pickClient(clientX:number,clientY:number):SurfaceContact|null {
 const r=this.canvas.getBoundingClientRect();if(r.width<=0||r.height<=0||clientX<r.left||clientX>r.left+r.width||clientY<r.top||clientY>r.top+r.height)return null;
 this.mesh.updateWorldMatrix(true,false);this.camera.updateMatrixWorld();const ray=new Raycaster();ray.setFromCamera(new Vector2((clientX-r.left)/r.width*2-1,1-(clientY-r.top)/r.height*2),this.camera);const hit=ray.intersectObject(this.mesh,false)[0];if(!hit?.face)return null;
 const local=this.mesh.worldToLocal(hit.point.clone()),face=hit.face,positions=this.mesh.geometry.attributes.position;
 const a=new Vector3().fromBufferAttribute(positions,face.a),b=new Vector3().fromBufferAttribute(positions,face.b),c=new Vector3().fromBufferAttribute(positions,face.c),triangle=new Triangle(a,b,c),weights=triangle.getBarycoord(local,new Vector3());if(!weights)return null;
 const rest=new Vector3().fromArray(this.original,face.a*3).multiplyScalar(weights.x).addScaledVector(new Vector3().fromArray(this.original,face.b*3),weights.y).addScaledVector(new Vector3().fromArray(this.original,face.c*3),weights.z);
 const normal=triangle.getNormal(new Vector3()).normalize(),radial=rest.clone().sub(this.center).normalize();if(normal.dot(radial)<0)normal.negate();
 // Preserve the successful mouse inward direction, moderated by the actual surface normal.
 const direction=radial.multiplyScalar(.65).addScaledVector(normal,.35).normalize().negate();
 return {position:rest.toArray(),normal:normal.toArray(),direction:direction.toArray(),pressure:0,triangle:[face.a,face.b,face.c],barycentric:weights.toArray(),screen:{clientX,clientY},world:hit.point.toArray()};
 }
 current(contact:SurfaceContact){const p=this.mesh.geometry.attributes.position,[i,j,k]=contact.triangle,[x,y,z]=contact.barycentric,a=new Vector3().fromBufferAttribute(p,i),b=new Vector3().fromBufferAttribute(p,j),c=new Vector3().fromBufferAttribute(p,k),point=a.clone().multiplyScalar(x).addScaledVector(b,y).addScaledVector(c,z),normal=new Triangle(a,b,c).getNormal(new Vector3());if(normal.lengthSq()<1e-10)normal.fromArray(contact.normal);if(normal.dot(new Vector3(...contact.normal))<0)normal.negate();const world=this.mesh.localToWorld(point.clone()),worldNormal=normal.clone().applyMatrix3(new Matrix3().getNormalMatrix(this.mesh.matrixWorld)).normalize();return {local:point.toArray() as Vec3,normal:normal.toArray() as Vec3,world:world.toArray() as Vec3,worldNormal:worldNormal.toArray() as Vec3,direction:[...contact.direction] as Vec3}}
}

