'use strict';

const B=require('./blessing-rules'),S=require('./online-shared');
const T=require('./team-rules'),Forge=require('./forge-arena'),E=require('./equipment-rules');
const clock=a=>a.tick/S.HZ,ticks=s=>Math.ceil(s*S.HZ);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const active=p=>p&&!p.dead&&!p.down&&!p.reconnectUntil;

function offer(arena,origin,where,p){
 if(!active(p))return null;
 const item=B.roll(origin,arena.random);
 if(!item)return null;
 const angle=p.a+1.44,d=arena.geometry.path(where.x,where.y,Math.sin(angle),Math.cos(angle),1.36,.18);
 const x=where.x+Math.sin(angle)*d,y=where.y+Math.cos(angle)*d;
 return arena.addLoot(x,y,'drop',item,{owner:p.id,manual:true,expires:arena.tick+ticks(B.tuning.ttl),
  origin:[where.x,where.y],flightStart:arena.tick,land:arena.tick+ticks(.58)});
}
function altar(arena,p,c){
 const attempted=p.blessAltars??=new Set();
 if(attempted.has(c.id))return null;
 attempted.add(c.id);return offer(arena,'altar',c,p);
}
function wear(arena,p,c,automatic){
 if(automatic||!active(p)||p.action||p.motion||p.reviving||p.hold||p.forge?.job||!B.spec(c.item)||
    c.expires<=arena.tick||distance(p,c)>B.tuning.pickupRadius||!arena.eventLine(p,c))return false;
 if(p.bot&&p.bless[B.spec(c.item).slot])return false;
 return B.wear(p.bless,c.item,clock(arena));
}
function request(arena,p,dx,dy){
 if(arena.stage!=='match'||!active(p)||p.action||p.motion||p.reviving||p.root>arena.tick||p.silence>arena.tick||
    (!Number.isFinite(dx)||!Number.isFinite(dy)))return false;
 const now=clock(arena);
 const data=B.activate(p.bless,p,now,dx,dy,{
  externalShield:p.shield?.until>arena.tick,
  path:(a,x,y,d,r)=>arena.geometry.path(a.x,a.y,x,y,d,r)
 });
 if(!data)return false;
 Forge.cancel(p);arena.interruptHold(p);p.emote=null;
 if(data.id==='storm'||data.id==='wave'){
  p.veil=0;p.bootCombat=now+E.config.combatDelay;p.ghost=Math.min(p.ghost,arena.tick);
  p.a=Math.atan2(data.dx,data.dy);
 }
 arena.emit('blessingFx',{actor:p.id,...data,id:data.id});
 return true;
}
function heal(arena,p,n,id){
 if(!active(p))return 0;
 const amount=Math.min(p.max-p.hp,n);
 if(amount>0){
  p.hp+=amount;arena.emit('blessingHeal',{actor:p.id,x:p.x,y:p.y,id,amount});
 }
 return amount;
}
function update(arena,p){
 if(!active(p)){B.cancel(p.bless);return;}
 B.update(p.bless,clock(arena),{
  targets:()=>arena.candidates(p.id).filter(q=>!q.down&&!q.reconnectUntil),
  line:(a,b)=>arena.eventLine(a,b),
  hit:(v,n,id)=>{
   arena.damage(v,n,p,id==='storm'?'blessingStorm':'blessingWave');
  },
  heal:(n,id)=>heal(arena,p,n,id)
 });
}
function creatureKill(arena,m,killer){
 if(!m.bound&&(m.wild||m.guardian)&&active(killer)&&arena.players.has(killer.id))
  heal(arena,killer,B.killHeal(killer.bless,clock(arena)),'life');
}
function bot(arena,p,target){
 if(!active(p)||!B.canActivate(p.bless,clock(arena),p.shield?.until>arena.tick))return false;
 if(arena.tick<(p.nextBlessingThink||0))return false;
 p.nextBlessingThink=arena.tick+ticks(.39+arena.random()*.46);
 const id=p.bless.active,hp=p.hp/p.max,d=target?distance(p,target):Infinity;
 const permitted=id==='renew'?hp<.70:id==='ward'?hp<.67&&d<7:id==='veil'?hp<.51&&d<8:
  id==='storm'?d<2.75:id==='wave'?d>2.35&&d<8.75:d<4.8&&hp>.40;
 if(!permitted||target&&!arena.eventLine(p,target))return false;
 return request(arena,p,target?target.x-p.x:0,target?target.y-p.y:0);
}
const hidden=(arena,p,d)=>!B.visible(p.bless,clock(arena),d);
const shield=(arena,p)=>B.guard(p.bless,clock(arena));
const clear=p=>{p.bless=B.create();p.blessAltars=null;};
module.exports={offer,altar,wear,request,update,bot,hidden,shield,creatureKill,clear};
