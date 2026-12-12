import type {MotionEvent} from './squeeze';
export type SoundLayer='contact'|'foam'|'deep'|'air'|'friction';
export const soundLayers:Record<SoundLayer,string>={contact:'轻柔接触',foam:'泡沫压缩',deep:'深度挤压',air:'轻微空气',friction:'揉搓摩擦'};
export class FoamAudio {
 context?:AudioContext;master?:GainNode;events=0;available=true;last=-Infinity;private lastVolume=-1;private bus?:DynamicsCompressorNode;
 imported?:AudioBuffer;importedName='';sourceMode:'synth'|'mix'|'file'='synth';layers:Record<SoundLayer,number>={contact:.55,foam:1,deep:.8,air:.38,friction:.65};
 async unlock(){try{this.context??=new AudioContext();if(!this.master){this.master=this.context.createGain();this.master.gain.value=.35;const limiter=this.context.createDynamicsCompressor();limiter.threshold.value=-18;limiter.knee.value=12;limiter.ratio.value=3;limiter.attack.value=.008;limiter.release.value=.18;limiter.connect(this.master);this.master.connect(this.context.destination);this.bus=limiter}await this.context.resume()}catch{this.available=false}}
 setVolume(v:number){if(this.context&&this.master&&v!==this.lastVolume){this.lastVolume=v;this.master.gain.setTargetAtTime(v,this.context.currentTime,.035)}}
 async importFile(file:File){if(file.size>30*1024*1024)throw Error('请选择30MB以内的WAV或MP3音频');await this.unlock();if(!this.context)throw Error('浏览器音频无法初始化');let decoded:AudioBuffer;try{decoded=await this.context.decodeAudioData(await file.arrayBuffer())}catch{throw Error('无法解码此音频，请使用有效的WAV或MP3文件')}if(decoded.duration>60)throw Error('请选用60秒以内的短录音');if(decoded.duration<.04)throw Error('音频过短，至少需要0.04秒');this.imported=decoded;this.importedName=file.name;this.sourceMode='mix';}
 clearFile(){this.imported=undefined;this.importedName='';this.sourceMode='synth'}
 async audition(layer:SoundLayer){await this.unlock();this.play({pressure:.75,speed:1,friction:.18,softness:.65},layer)}
 play(event:MotionEvent,only?:SoundLayer){const ctx=this.context;if(!ctx||ctx.state!=='running'||!this.bus)return;const now=ctx.currentTime;if(!only&&now-this.last<.11)return;this.last=now;this.events++;
 const p=Math.max(0,Math.min(1,event.pressure*.6+(event.deformation??event.pressure)*.4)),speed=Math.min(2.5,event.speed),drag=Math.min(1,event.friction*12),soft=event.softness;
 const weights:Record<SoundLayer,number>={contact:.10+.08*(1-p),foam:.13+.13*p,deep:.24*p*p,air:(.025+.04*speed)*p,friction:.15*drag+.02};
 if(this.imported&&this.sourceMode!=='synth'){const src=ctx.createBufferSource();src.buffer=this.imported;src.playbackRate.value=Math.max(.78,Math.min(1.18,.88+speed*.07+soft*.05+(Math.random()-.5)*.06));const gain=ctx.createGain(),filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=1600+p*1300;const duration=Math.min(.28+p*.16,this.imported.duration),offset=Math.random()*Math.max(0,this.imported.duration-duration-.01);gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.35+p*.22,now+.025);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);src.connect(filter);filter.connect(gain);gain.connect(this.bus);src.start(now,offset,duration);src.onended=()=>{src.disconnect();filter.disconnect();gain.disconnect()};}
 if(this.sourceMode==='file'&&this.imported)return;
 for(const layer of Object.keys(soundLayers) as SoundLayer[]){if(only&&only!==layer)continue;const level=weights[layer]*this.layers[layer]*(this.sourceMode==='mix'?.5:1);if(level<.001)continue;
 const duration=layer==='contact'?.07:layer==='deep'?.26+p*.10:layer==='friction'?.13+.07*drag:.16+p*.13;
 const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate),a=buffer.getChannelData(0);let brown=0,pink=0,grain=0;
 for(let i=0;i<a.length;i++){const white=Math.random()*2-1;brown=(brown+white*.055)/1.023;pink=.87*pink+white*.13;grain=.997*grain+Math.random()*.003;const mix=layer==='air'?pink*.65:layer==='friction'?brown*1.2+pink*.2:brown*2.6;const envelope=.7+.3*Math.sin(i/ctx.sampleRate*(23+soft*9)+grain*4);a[i]=mix*envelope;}
 const source=ctx.createBufferSource();source.buffer=buffer;source.playbackRate.value=.92+Math.random()*.12+speed*.03;const low=ctx.createBiquadFilter(),high=ctx.createBiquadFilter(),gain=ctx.createGain();low.type='lowpass';low.frequency.value=layer==='deep'?440+180*p:layer==='air'?1900:layer==='friction'?1200+drag*700:850+soft*550;high.type='highpass';high.frequency.value=layer==='air'?480:layer==='contact'?180:70;
 const onset=now+(layer==='deep'?.018:layer==='air'?.012:0);gain.gain.setValueAtTime(0,onset);gain.gain.linearRampToValueAtTime(level,onset+(layer==='contact'?.012:.032));gain.gain.exponentialRampToValueAtTime(.0001,onset+duration);source.connect(low);low.connect(high);high.connect(gain);gain.connect(this.bus);source.start(onset);source.stop(onset+duration+.01);source.onended=()=>{source.disconnect();low.disconnect();high.disconnect();gain.disconnect()};
 }
 }
}
export const foamAudio=new FoamAudio();
