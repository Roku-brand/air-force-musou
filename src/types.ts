export interface Vec {x:number; y:number; z:number}
export interface PilotInput {x:number; y:number; fine:number; thrust:number; fire:boolean; gun?:boolean; flare?:boolean; deck?:boolean; sensitivity?:number;deadzone?:number}
export interface Aircraft {
  id:'falcon'|'f35'|'b2'|'zero'|'shade'; name:string; title:string; role:string; info:string;
  slow:number; cruise:number; fast:number; turn:number; hp:number; size:number;
  tip:[number,number]; nose:number; tail:number; engines:number[]; exhaust?:number; signature?:number; shape:string;
}
export interface Player extends Vec {yaw:number; pitch:number; roll:number; speed:number; hp:number; ammo:number}
export interface Unit extends Vec {
  equipment?:number;unitId?:number;slot?:number;model?:Aircraft['id']|'eagle';
  type:'jet'|'ship'|'sam'|'hq';name:string;hp:number;maxHp:number;primary:boolean;ally?:boolean;required?:boolean;
  cd:number;hit:number;r:number;yaw:number;pitch?:number;speed?:number;salvo?:number;volley?:number;bank?:number;breakUntil?:number;velocity?:Vec;escapeYaw?:number;tracking?:number;
  site?:'battery'|'magazine'|'fortress'|'hangar'|'warehouse';
  screen?:boolean;commandShip?:boolean;nextStrike?:number;helm?:number;origin?:Vec;course?:number;lane?:number;heading?:number;cruise?:number;
  scan?:number;dodge?:number;gunReady?:number;defending?:Shot;
  moored?:boolean;damagedAt?:number;nextLaunch?:number;lastLaunch?:number;launchTime?:number;
  lead?:Unit;endurance?:number;missiles?:number;bullets?:number;retreat?:number;
  withdrawn?:number;losses?:number;sunkAt?:number;
  gunWait?:number;rounds?:number;gunTarget?:Target;tracked?:Target;turnRate?:number;
}
export type Target=Vec & {hp?:number; yaw?:number; pitch?:number; speed?:number};
export interface Shot {
  cruise?:number;passed?:boolean;pos:Vec;dir:Vec;kind:'airMissile'|'cannon'|'fox'|'sam'|'gun'|'naval';target?:Target|null;
  speed:number;life:number;ally?:boolean;smoke:number;age?:number;lastSmoke?:Vec;ciws?:boolean;
}
export interface Trail {pos:Vec;life:number;mine:boolean;prev?:Vec}
export interface Spark {pos:Vec;v:Vec;life:number;size:number;color:string}
export type Wreck=Unit & {age:number;smoke:number};
export type SoundCue=(event:'objective'|'incoming'|'flyby'|'missileHit'|'damage'|'fire'|'alert'|'lock'|'hit'|'kill'|'cannon'|'salvo'|'launch'|'airGun'|'shipGun'|'threat'|'distantHit',combo?:number,source?:Vec)=>void;
