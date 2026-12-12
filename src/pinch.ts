export interface Landmark {x:number;y:number;z?:number}
export type HandState='no-hand'|'ready'|'contact-start'|'pinching'|'release';
export const handStateLabels:Record<HandState,string>={'no-hand':'无手',ready:'张开准备','contact-start':'接触开始',pinching:'持续捏合',release:'松手释放'};
export interface HandPose {state:HandState;active:boolean;pressure:number;mid:[number,number];thumb:[number,number];index:[number,number];axis:[number,number];aspect:number;ratio:number;seen:boolean;started:boolean;released:boolean;palmOpen:boolean;armed:boolean}
export class PinchTracker {
 open=.95;closed=.12;calibrated=false;openRecorded=false;pressure=0;active=false;armed=false;state:HandState='no-hand';lastSeen=-Infinity;lastTime=0;ratio=0;mid:[number,number]=[.5,.5];thumb:[number,number]=[.5,.5];index:[number,number]=[.5,.5];axis:[number,number]=[1,0];
 private openFrames=0;private autoOpen=0;private aspect=4/3;private isPalmOpen=false;
 resetContact(){this.pressure=0;this.active=false;this.armed=false;this.openFrames=0;this.state='ready'}
 reset(){this.resetContact();this.lastSeen=-Infinity;this.lastTime=0;this.ratio=0;this.state='no-hand';this.autoOpen=0}
 calibrate(which:'open'|'closed'){
 if(!Number.isFinite(this.lastSeen)||this.ratio<=0)throw Error('请先将完整的手放入画面');
 if(which==='open'){if(this.ratio<.35)throw Error('张开距离过小，请自然分开拇指和食指后重新记录');this.open=this.ratio;this.openRecorded=true;this.calibrated=false;this.autoOpen=this.ratio;this.resetContact()}
 else{if(!this.openRecorded)throw Error('请先记录张开距离，再记录捏合');if(this.ratio>=this.open*.55||this.open-this.ratio<.18)throw Error('捏合距离仍过大，请让两个指尖明显靠拢；不会接受反向或过近的校准值');this.closed=this.ratio;this.calibrated=true;this.openRecorded=false;this.resetContact()}
 }
 update(points:Landmark[]|undefined,now:number,aspect=4/3):HandPose {
 const previous=this.active,dt=this.lastTime?Math.min(.3,Math.max(.001,(now-this.lastTime)/1000)):.07;this.lastTime=now;this.aspect=aspect>0?aspect:4/3;
 const valid=points?.length===21&&points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));this.isPalmOpen=false;
 if(valid){const p=points!,distance=(a:number,b:number)=>Math.hypot((p[a].x-p[b].x)*this.aspect,p[a].y-p[b].y),palm=Math.max(distance(5,17),distance(0,9)*.8,.015);this.ratio=distance(4,8)/palm;this.lastSeen=now;
 const extended=[[5,6,8],[9,10,12],[13,14,16],[17,18,20]].filter(([base,pip,tip])=>{const ax=(p[pip].x-p[base].x)*this.aspect,ay=p[pip].y-p[base].y,bx=(p[tip].x-p[pip].x)*this.aspect,by=p[tip].y-p[pip].y;return distance(0,tip)>distance(0,pip)*1.10&&(ax*bx+ay*by)/Math.max(.00001,Math.hypot(ax,ay)*Math.hypot(bx,by))>.65}).length;
 this.isPalmOpen=extended===4&&this.ratio>.45&&distance(4,5)>palm*.45;
 const alpha=1-Math.exp(-dt/.075);this.thumb=[1-p[4].x,p[4].y];this.index=[1-p[8].x,p[8].y];const mx=(this.thumb[0]+this.index[0])/2,my=(this.thumb[1]+this.index[1])/2;this.mid=[this.mid[0]+(mx-this.mid[0])*alpha,this.mid[1]+(my-this.mid[1])*alpha];
 let dx=this.index[0]-this.thumb[0],dy=this.index[1]-this.thumb[1];const len=Math.hypot(dx,dy);if(len>.003){dx/=len;dy/=len;if(dx*this.axis[0]+dy*this.axis[1]<0){dx=-dx;dy=-dy}const x=this.axis[0]*(1-alpha)+dx*alpha,y=this.axis[1]*(1-alpha)+dy*alpha,n=Math.hypot(x,y)||1;this.axis=[x/n,y/n]}
 const baseline=this.calibrated?this.open:(this.autoOpen||this.open),clearlyOpen=this.isPalmOpen||this.ratio>=baseline*.90||(!this.armed&&this.ratio>=.65);
 if(clearlyOpen){if(!this.calibrated)this.autoOpen=this.autoOpen?Math.max(this.autoOpen*.998,this.ratio):this.ratio;this.openFrames++;if(this.openFrames>=2)this.armed=true;this.pressure=0;this.active=false;this.state=previous?'release':'ready'}
 else if(!this.armed){this.pressure=0;this.active=false;this.state='ready';this.openFrames=0}
 else{const open=this.calibrated?this.open:this.autoOpen,upper=open*.90,range=upper-this.closed;
 if(range<.15){this.resetContact();this.state='ready'}else{const raw=Math.max(0,Math.min(1,(upper-this.ratio)/range)),target=this.ratio<=this.closed+range*.025?1:raw,tau=target>=this.pressure?.085:.04;this.pressure+=(target-this.pressure)*(1-Math.exp(-dt/tau));if(this.pressure>.985)this.pressure=1;if(this.pressure<.012)this.pressure=0;if(!this.active&&this.pressure>.20)this.active=true;if(this.active&&this.pressure<.09)this.active=false;this.state=this.active?(previous?'pinching':'contact-start'):(previous?'release':'ready')}
 }
 }else if(now-this.lastSeen>350){this.pressure=0;this.active=false;this.armed=false;this.openFrames=0;this.state='no-hand'}else if(now-this.lastSeen>160)this.pressure*=Math.exp(-dt/.20);
 return {state:this.state,active:this.active,pressure:this.active?this.pressure:0,mid:[...this.mid],thumb:[...this.thumb],index:[...this.index],axis:[...this.axis],aspect:this.aspect,ratio:this.ratio,seen:!!valid,started:!previous&&this.active,released:previous&&!this.active,palmOpen:this.isPalmOpen,armed:this.armed};
 }
}
