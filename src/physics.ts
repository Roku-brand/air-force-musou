import {min,max,PI,abs,clamp,add,forward,sin,cos} from './math.ts';
import type {Aircraft,Player,PilotInput} from './types.ts';

export const approach=(dt:number,a:number,b:number,s:number)=>a+(b-a)*(1-Math.exp(-dt*s));
interface FlightState {player:Player;plane:Aircraft;turn:number;pitchRate:number;boost:number;stall:number;precision:boolean}
export function advanceFlight(motion:FlightState,dt:number,input:PilotInput){
    const {player:p,plane}=motion;
    const gain=clamp(input.sensitivity??.65,.3,1);
    const dead=clamp(input.deadzone??.105,0,.4);
    const stick=(v:number)=>Math.sign(v)*clamp((abs(v)-dead)/(1-dead),0,1)**(2.19-gain);
    const fine=input.thrust<0;
    motion.precision=fine;
    const bank=stick(input.x),turnScale=(fine?.56:1)*(1-.17*clamp(1-p.hp/plane.hp,0,1));
    const response=2.1+gain*2.2;
    p.roll=approach(dt,p.roll,bank*.81,4.1);
    motion.turn=approach(dt,motion.turn,turnScale*(bank*plane.turn+input.fine*.19),bank?response:9);
    p.yaw+=dt*motion.turn;
    // Both axes command angular speed. Centre stick holds the attained pitch.
    const elevator=stick(input.y),maxPitch=PI/3;
    motion.pitchRate=elevator
      ? approach(dt,motion.pitchRate,turnScale*elevator*plane.turn,response)
      : 0;
    p.pitch=clamp(p.pitch+motion.pitchRate*dt,-maxPitch,maxPitch);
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
    p.y=min(850,p.y);
    return dir;
}
