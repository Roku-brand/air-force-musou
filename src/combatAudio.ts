import cannon from '../sound/cannon.wav?inline';
import ignition from '../sound/ignition.wav?inline';
import impact from '../sound/impact.wav?inline';
import threat from '../sound/threat.wav?inline';
import type {Vec,Player} from './types.ts';
import {aimAngle,sub,len,cos,sin,min,max} from './math.ts';

const assets={cannon,ignition,impact,threat};
type Sample=keyof typeof assets;
type Options={gain:number;pitch?:number;start?:number;length?:number;pan?:number};

// Decode the bundled WAVs once. A first input arriving before decode completes
// schedules a real shot, unless the player has since paused or restarted.
export class CombatAudio {
  private context:AudioContext;
  private bus:GainNode;
  private clips=new Map<Sample,Promise<AudioBuffer>>();
  private voices=new Set<AudioBufferSourceNode>();
  private epoch=0;
  private nextGun=0;
  constructor(context:AudioContext){
    this.context=context;
    this.bus=context.createGain();
    const limiter=context.createDynamicsCompressor();
    limiter.threshold.value=-12;limiter.ratio.value=5;
    this.bus.connect(limiter);limiter.connect(context.destination);
    for(const [id,url] of Object.entries(assets)){
      const data=atob(url.slice(url.indexOf(',')+1));
      const bytes=Uint8Array.from(data,c=>c.charCodeAt(0));
      this.clips.set(id as Sample,context.decodeAudioData(bytes.buffer));
    }
  }
  stop(){
    this.epoch++;
    for(const voice of this.voices)voice.stop();
    this.voices.clear();
    this.nextGun=0;
  }
  weapons=1;explosions=1;
  setVolume(level:number){this.bus.gain.value=level}
  private async play(id:Sample,{gain,pitch=1,start=0,length,pan=0}:Options){
    gain*=id==='impact'?this.explosions:id==='threat'?1:this.weapons;
    const epoch=this.epoch;
    const clip=await this.clips.get(id);
    if(!clip||this.epoch!==epoch)return;
    const ctx=this.context,now=ctx.currentTime;
    const voice=ctx.createBufferSource(),amp=ctx.createGain(),balance=ctx.createStereoPanner();
    voice.buffer=clip;voice.playbackRate.value=pitch;
    const duration=min(length??clip.duration,clip.duration-start)/pitch;
    amp.gain.setValueAtTime(gain,now);
    amp.gain.setValueAtTime(gain,now+max(0,duration-.034));
    amp.gain.linearRampToValueAtTime(0,now+duration);
    balance.pan.value=pan;
    voice.connect(amp);amp.connect(balance);balance.connect(this.bus);
    this.voices.add(voice);
    voice.onended=()=>this.voices.delete(voice);
    voice.start(now,start,duration*pitch);
  }
  cue(id:string,source?:Vec,listener?:Player){
    if(id==='fire')void this.play('ignition',{start:.117,gain:.74,pitch:1});
    if(id==='cannon'&&this.context.currentTime>=this.nextGun){
      this.nextGun=this.context.currentTime+.043;
      void this.play('cannon',{start:.03,length:.121,gain:.52,pitch:.93+Math.random()*.15});
    }
    if(id==='threat')void this.play('threat',{start:.044,gain:.77});
    if(id==='damage'||id==='kill')void this.play('impact',{gain:id==='damage'?.51:.39,pitch:.9+Math.random()*.2});
    if(!source||!listener)return;
    const distance=len(sub(source,listener)),bearing=aimAngle(listener,source)-listener.yaw;
    const pan=.9*sin(bearing),gain=(.91+.09*cos(bearing))/(1+(distance/1420)**1.55);
    if(id==='flyby')void this.play('ignition',{gain:.52,pan,start:.18,length:.64,pitch:1.48});
    if(id==='missileHit'){
      void this.play('impact',{gain:.98,pan,pitch:1.16});
      void this.play('impact',{gain:.71,pan:pan*.25,pitch:.61});
    }
    if(id==='airGun'||id==='shipGun'){
      const ship=id==='shipGun';
      void this.play('cannon',{gain:gain*(ship?.57:.42),pan,start:.056,length:ship?.56:.27,pitch:ship?.63:.93});
    }
    if(id==='launch'||id==='salvo')void this.play('ignition',{gain:gain*.5,pan,start:.118,length:1.1,pitch:id==='salvo'?.68:1.09});
    if(id==='distantHit')void this.play('impact',{gain:gain*.29,pan,pitch:.79});
  }
}
