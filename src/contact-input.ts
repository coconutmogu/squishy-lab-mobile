import {SqueezeController} from './squeeze';import type {SurfaceContact,SurfacePicker} from './surface';import type {HandPose} from './pinch';
export const contactView:{enabled:boolean;revision:number;source:string;contact:SurfaceContact|null;rayHit:boolean;locked:boolean}={enabled:false,revision:0,source:'',contact:null,rayHit:false,locked:false};
export function showContact(source:string,contact:SurfaceContact|null,rayHit:boolean,locked=false){contactView.source=source;contactView.contact=contact;contactView.rayHit=rayHit;contactView.locked=locked;contactView.revision++}
/** Both inputs emit the same one-contact payload. Source is ownership metadata, never physics. */
export class LocalContactDriver {
 controller:SqueezeController;source:'mouse'|'gesture';active=false;contact:SurfaceContact|null=null;
 constructor(controller:SqueezeController,source:'mouse'|'gesture'){this.controller=controller;this.source=source}
 update(contact:SurfaceContact,pressure:number){const p=Math.max(0,Math.min(1,pressure));if(p<=0){this.release();return}this.controller.setInput({phase:this.active?'hold':'start',source:this.source,contacts:[{position:[...contact.position],normal:[...contact.normal],direction:[...contact.direction],pressure:p}]});this.active=true;this.contact=contact;showContact(this.source,contact,true,true)}
 release(){if(this.controller.source===this.source)this.controller.release();this.active=false;this.contact=null;}
}
export interface GestureSurfaceModel {picker:SurfacePicker}
export class GestureContactAdapter {
 driver:LocalContactDriver;getModel:()=>GestureSurfaceModel|null;mode:'precise'|'free'='precise';locked:SurfaceContact|null=null;rayHit=false;
 constructor(controller:SqueezeController,getModel:()=>GestureSurfaceModel|null){this.driver=new LocalContactDriver(controller,'gesture');this.getModel=getModel}
 reset(){this.driver.release();this.locked=null;this.rayHit=false;showContact('gesture',null,false)}
 update(pose:HandPose){const model=this.getModel();if(!model){this.reset();return false}const candidate=pose.seen?model.picker.pickVideo(pose.mid[0],pose.mid[1],pose.aspect):null;this.rayHit=!!candidate;
 if(!pose.active){this.driver.release();this.locked=null;showContact('gesture',candidate,this.rayHit);return this.rayHit}
 if(!this.locked){if(!pose.seen)return false;this.locked=this.mode==='free'?model.picker.preset():candidate}
 if(!this.locked){this.driver.release();showContact('gesture',null,this.rayHit);return false}
 this.driver.update(this.locked,pose.pressure);showContact('gesture',this.locked,this.rayHit,true);return true;
 }
}
