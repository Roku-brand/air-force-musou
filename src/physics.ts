import {min,max,PI,abs,clamp,add,forward,sin,cos} from './math.ts';
import type {Aircraft,Player,PilotInput} from './types.ts';

export const approach=(dt:number,a:number,b:number,s:number)=>a+(b-a)*(1-Math.exp(-dt*s));
interface FlightState {player:Player;plane:Aircraft;turn:number;pitchRate:number;boost:number;stall:number;precision:boolean;pitchHold:number;elevatorTime:number}
export function advanceFlight(motion:FlightState,dt:number,input:PilotInput){
    const {player:p,plane}=motion;
    const gain=clamp(input.sensitivity??.65,.3,1);
    const stick=(v:number)=>Math.sign(v)*clamp((abs(v)-.105)/.895,0,1)**(2.35-gain);
    const fine=input.thrust<0;
    motion.precision=fine;
    const bank=stick(input.x),turnScale=fine?.56:1;
    p.roll=approach(dt,p.roll,bank*.81,3.35);
    motion.turn=approach(dt,motion.turn,turnScale*(bank*plane.turn+input.fine*.19),bank?1.4+gain*2:8);
    p.yaw+=dt*motion.turn;
    const elevator=stick(input.y),maxPitch=PI/3;
    const ceiling=clamp((850-p.y)/max(110,p.speed*1.1),0,1);
    // Brake doubles as a precision trim control. The stick changes pitch rate,
    // and releasing it arrests rotation instead of pulling back to the horizon.
    if(fine){
      motion.pitchRate=approach(dt,motion.pitchRate,elevator*.48*gain,elevator?8:18);
      motion.pitchHold=.42;
      motion.elevatorTime=0;
    }else{
      motion.elevatorTime=elevator?motion.elevatorTime+dt:0;
      const ramp=clamp(motion.elevatorTime*(1.15+gain),0,1);
      const authority=.63+gain*.37;
      const limit=.16+.84*ramp;
      const deflection=elevator*(authority+(1-authority)*clamp((abs(elevator)-.7)/.3,0,1));
      const angle=clamp(deflection,-limit,limit)*maxPitch*(elevator>0?ceiling:1);
      if(elevator)motion.pitchHold=abs(p.pitch)<.4?.43:0;
      else motion.pitchHold=max(0,motion.pitchHold-dt);
      if(!elevator&&motion.pitchHold>0)motion.pitchRate=approach(dt,motion.pitchRate,0,16);
      else{
        const response=elevator?3.7+gain*1.2:2.4;
        const error=clamp(angle-p.pitch,-.46,.46);
        motion.pitchRate+=(response*response*error-2*response*motion.pitchRate)*dt;
      }
    }
    p.pitch=clamp(p.pitch+motion.pitchRate*dt,-maxPitch,maxPitch*ceiling);
    if(abs(p.pitch)>=maxPitch)motion.pitchRate=0;
    motion.boost=approach(dt,motion.boost,input.thrust>0?1:0,3);
    // Speed brakes and flaps give more time on a low target at reduced speed.
    const approachSpeed=plane.slow*.88;
    const desired=input.thrust>0?plane.fast:fine?approachSpeed:plane.cruise;
    // Arcade energy model. Throttle balances quadratic drag at the target
    // speed. Gravity exchanges height for speed, banking increases induced drag.
    const gravity=9.81;
    const load=1/max(.55,cos(p.roll));
    const dragFactor=(fine?1.22:input.thrust>0?.86:.62)/(desired+p.speed);
    const thrust=dragFactor*desired*desired;
    const drag=dragFactor*p.speed*p.speed+3.1*(load*load-1);
    p.speed=clamp(p.speed+(thrust-drag-gravity*sin(p.pitch))*dt,plane.slow*.71,plane.fast*1.06);
    // Relative available lift is proportional to airspeed squared.
    const lift=(p.speed/(approachSpeed*.92))**2/load;
    motion.stall=clamp(1-lift,0,1);
    if(motion.stall>0){
      p.pitch=max(-maxPitch,p.pitch-motion.stall*.65*dt);
      p.y-=motion.stall*18*dt;
      motion.turn*=1-dt*motion.stall*3;
    }
    const dir=forward(p.yaw,p.pitch);
    Object.assign(p,add(p,dir,dt*p.speed));
    if(p.y>=850){p.y=850;p.pitch=min(0,p.pitch);motion.pitchRate=min(0,motion.pitchRate)}
    return dir;
}
