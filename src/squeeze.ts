export type Vec3=[number,number,number];
/** Positions/radii are in the target mesh's local space; directions point inward. */
export interface Contact {position:Vec3;direction:Vec3;pressure:number;radius?:number;normal?:Vec3}
export interface SqueezeInput {phase:'start'|'hold'|'release';contacts:Contact[];source?:'mouse'|'gesture'|'debug'|'external'}
/** Depth and radius are fractions of the undeformed bounding box's longest side. */
export interface Params {depth:number;radius:number;hardness:number;wrinkles:number;attack:number;hold:number;recovery:number;volume:number}
export const presets={
 cream:{name:'奶油软捏',depth:.22,radius:.34,hardness:.6,wrinkles:.16,attack:.055,hold:.12,recovery:2.6,sound:.85},
 classic:{name:'经典慢回弹',depth:.18,radius:.30,hardness:1.05,wrinkles:.35,attack:.09,hold:.4,recovery:6,sound:.65},
 cloud:{name:'云朵超慢回弹',depth:.21,radius:.36,hardness:.72,wrinkles:.21,attack:.14,hold:.85,recovery:12.5,sound:.45}
};
export type Preset=keyof typeof presets;
export const defaults:Params={...presets.classic,volume:.12};
export interface Dent {id:number;position:Vec3;direction:Vec3;radius:number;amplitude:number;target:number;wrinkles:number;active:boolean;releasedAt:number;releasedAmplitude:number;recovery:number;hold:number}
export interface MotionEvent {pressure:number;speed:number;friction:number;softness:number;deformation?:number}
const length=(p:Vec3)=>Math.hypot(...p);
const distance=(a:Vec3,b:Vec3)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
export function recoveryEnvelope(age:number,hold:number,total:number){if(age<=hold)return 1;if(age>=total)return 0;const u=(age-hold)/Math.max(.05,total-hold);return Math.exp(-2*u)*Math.pow(1-u,.8)}
export class SqueezeController {
 params:Params={...defaults};preset:Preset='classic';contacts:Contact[]=[];phase:SqueezeInput['phase']='release';muted=false;lowPerformance=false;
 dents:Dent[]=[];readonly compressions=Object.freeze([]);span=1;revision=0;events=0;maxRegions=8;onMotion?:(event:MotionEvent)=>void;
 source:'mouse'|'gesture'|'debug'|'external'|'none'='none';private packetTime=0;private previousPacketTime=0;private lastAdvanced=0;private nextId=1;private slots:number[]=[];private previous:Contact[]=[];private lastSound=-Infinity;
 private clock:()=>number; constructor(clock:()=>number=()=>performance.now()/1000){this.clock=clock;this.lastAdvanced=clock()}
 configure(span:number){this.span=Math.max(1e-5,span)}
 setInput(input:SqueezeInput){if(input.phase==='release'){this.release();return}if(input.phase==='start'){this.release();this.lastAdvanced=this.clock()}this.phase=input.phase;this.source=input.source??'external';this.packetTime=this.clock();
 this.contacts=input.contacts.slice(0,2).filter(c=>c.position.every(Number.isFinite)&&c.direction.every(Number.isFinite)&&length(c.direction)>1e-8&&Number.isFinite(c.pressure)).map(c=>({...c,position:[...c.position],direction:c.direction.map(v=>v/length(c.direction)) as Vec3,pressure:Math.max(0,Math.min(1,c.pressure)),radius:c.radius&&Number.isFinite(c.radius)?Math.max(this.span*.08,Math.min(this.span*.85,c.radius)):undefined}));}
 private letGo(d:Dent){if(!d.active)return;d.active=false;d.releasedAt=this.clock();d.releasedAmplitude=d.amplitude;}
 release(){for(const id of this.slots){const d=this.dents.find(r=>r.id===id);if(d)this.letGo(d)}this.slots=[];this.previous=[];this.contacts=[];this.phase='release';this.source='none';}
 reset(){this.release();this.dents=[];this.revision++}
 setPreset(p:Preset){this.preset=p;const {sound:_,name:__,...params}=presets[p];this.params={...params,volume:this.params.volume};this.revision++}
 advance(dt:number,_time?:number){
 const now=this.clock(),s=this.params;dt=Math.max(0,now-this.lastAdvanced);this.lastAdvanced=now;const inputDt=Math.max(.01,this.packetTime-this.previousPacketTime);let speed=0,friction=0;
 for(const d of this.dents)if(!d.active)d.amplitude=d.releasedAmplitude*recoveryEnvelope(Math.max(0,now-d.releasedAt),d.hold,d.recovery);
 this.dents=this.dents.filter(d=>d.active||now-d.releasedAt<d.recovery);
 if(this.phase!=='release')this.contacts.forEach((c,slot)=>{
 const radius=c.radius??s.radius*this.span;let d=this.dents.find(r=>r.id===this.slots[slot]);
 if(d&&distance(d.position,c.position)>radius*.32){this.letGo(d);d=undefined}
 if(!d){d=this.dents.find(r=>!r.active&&distance(r.position,c.position)<radius*.16&&r.direction.reduce((n,x,i)=>n+x*c.direction[i],0)>.6);
 if(!d){if(this.dents.length>=this.maxRegions){const candidate=this.dents.filter(r=>!r.active).sort((a,b)=>a.amplitude-b.amplitude)[0];if(candidate)this.dents=this.dents.filter(r=>r!==candidate)}
 d={id:this.nextId++,position:[...c.position],direction:[...c.direction],radius,amplitude:0,target:0,wrinkles:s.wrinkles,active:true,releasedAt:now,releasedAmplitude:0,recovery:s.recovery,hold:s.hold};this.dents.push(d)}
 d.active=true;this.slots[slot]=d.id;
 }
 d.radius=radius;d.recovery=s.recovery;d.hold=Math.min(s.hold,s.recovery*.3);d.wrinkles=s.wrinkles;
 const alpha=1-Math.exp(-Math.max(0,dt)/Math.max(.015,s.attack));for(let k=0;k<3;k++){d.position[k]+=(c.position[k]-d.position[k])*alpha;d.direction[k]+=(c.direction[k]-d.direction[k])*alpha}const n=length(d.direction)||1;d.direction=d.direction.map(v=>v/n) as Vec3;
 d.target=Math.min(s.depth*this.span,radius*.48)*Math.pow(c.pressure,s.hardness)*(.22+.78*Math.pow(c.pressure,1.3));
 // A second light touch does not erase an older, deeper impression instantly.
 const attackTime=d.target>=d.amplitude?s.attack:Math.max(.2,s.recovery*.3);
 d.amplitude+=(d.target-d.amplitude)*(1-Math.exp(-Math.max(0,dt)/attackTime));
 const previous=this.previous[slot];speed=Math.max(speed,previous?Math.max(0,c.pressure-previous.pressure)/inputDt:c.pressure/inputDt);friction+=previous?distance(c.position,previous.position)/this.span:0;
 });
 // Explicitly release a missing second finger while retaining its independent recovery.
 for(let slot=this.contacts.length;slot<this.slots.length;slot++){const d=this.dents.find(r=>r.id===this.slots[slot]);if(d)this.letGo(d)}this.slots.length=this.contacts.length;
 if((speed>.12||friction>.004)&&now-this.lastSound>.13){this.onMotion?.({pressure:this.contacts.length?Math.max(...this.contacts.map(c=>c.pressure)):0,speed,friction,softness:presets[this.preset].sound,deformation:Math.min(1,Math.max(0,...this.dents.map(d=>d.amplitude/(this.span*.35))))});this.events++;this.lastSound=now}
 this.previous=this.contacts.map(c=>({...c,position:[...c.position]}));this.previousPacketTime=this.packetTime;
 }
 get pressure(){return this.contacts.length?Math.max(...this.contacts.map(c=>c.pressure)):0}
 get recovering(){return this.dents.filter(d=>!d.active&&d.amplitude>this.span*1e-5).length}
}

