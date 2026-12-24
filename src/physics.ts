import {min,max,PI,abs,clamp,add,forward,sin,cos} from './math.ts';
import type {Aircraft,Player,PilotInput} from './types.ts';

export const approach=(dt:number,a:number,b:number,s:number)=>a+(b-a)*(1-Math.exp(-dt*s));
interface FlightState {player:Player;plane:Aircraft;turn:number;pitchRate:number;boost:number;stall:number}
export function advanceFlight(motion:FlightState,dt:number,input:PilotInput){
    const {player:p,plane}=motion;
    const stick=(v:number)=>Math.sign(v)*clamp((abs(v)-.065)/.935,0,1)**1.35;
    const bank=stick(input.x);
    p.roll=approach(dt,p.roll,bank*.81,3.8);
    motion.turn=approach(dt,motion.turn,bank*plane.turn+input.fine*.235,bank?3.6:6.3);
    p.yaw+=dt*motion.turn;
    // Critically damped pitch: preserve angular velocity as the stick is
    // released, but let an explicit pull-up override the slower auto-level.
    const elevator=stick(input.y),maxPitch=PI/3;
    const ceiling=clamp((850-p.y)/max(110,p.speed*1.1),0,1);
    const angle=elevator*maxPitch*(elevator>0?ceiling:1);
    const response=elevator?4.6:2.4;
    const error=clamp(angle-p.pitch,-.46,.46);
    motion.pitchRate+=(response*response*error-2*response*motion.pitchRate)*dt;
    p.pitch=clamp(p.pitch+motion.pitchRate*dt,-maxPitch,maxPitch);
    if(abs(p.pitch)>=maxPitch)motion.pitchRate=0;
    motion.boost=approach(dt,motion.boost,input.thrust>0?1:0,3);
    const desired=input.thrust>0?plane.fast:input.thrust<0?plane.slow:plane.cruise;
    // Arcade energy model. Throttle balances quadratic drag at the target
    // speed. Gravity exchanges height for speed, banking increases induced drag.
    const gravity=9.81;
    const load=1/max(.55,cos(p.roll));
    const dragFactor=(input.thrust ? .86 : .62)/(desired+p.speed);
    const thrust=dragFactor*desired*desired;
    const drag=dragFactor*p.speed*p.speed+3.1*(load*load-1);
    p.speed=clamp(p.speed+(thrust-drag-gravity*sin(p.pitch))*dt,plane.slow*.71,plane.fast*1.06);
    // Relative available lift is proportional to airspeed squared.
    const lift=(p.speed/(plane.slow*.92))**2/load;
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
