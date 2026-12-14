'use strict';

const T=require('./team-rules'),S=require('./online-shared');
const F=require('./forge-rules'),Forge=require('./forge-arena'),EQUIP=require('./equipment-rules');
const {support:P}=T,Wild=require('./wild-arena'),Bless=require('./blessing-arena');
const ticks=seconds=>Math.round(seconds*S.HZ);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function usable(arena,owner,target,skill){
 return target&&T.active(target)&&T.sameSide(owner,target)&&distance(owner,target)<=skill.range&&arena.eventLine(owner,target);
}
function target(arena,owner,skill,id){
 if(arena.teamSize===1||!T.active(owner))return null;
 if(skill.mode==='ground')return owner;
 const recipient=id===undefined?owner:arena.players.get(id);
 if(!usable(arena,owner,recipient,skill))return null;
 if(skill.style==='lightHeal'&&recipient.hp>=recipient.max)return null;
 if(skill.style==='lightWard'&&(recipient.shield?.until>arena.tick||Bless.shield(arena,recipient)>0))return null;
 return recipient;
}
function heal(arena,owner,p,amount){
 if(!T.active(p)||!T.sameSide(owner,p)||p.healAt>arena.tick)return;
 const value=Math.min(p.max-p.hp,amount*(owner===p?P.own:1));
 if(value<=0)return;
 p.hp+=value;p.healAt=arena.tick+ticks(P.healLock);owner.healing+=value;
 if(owner.progress&&owner!==p)owner.progress.healing+=value;
 Forge.support(arena,owner,p,value);
 Wild.support(arena,owner,p,value);
 arena.emit('support',{kind:'heal',actor:p.id,source:owner.id,x:p.x,y:p.y,team:owner.team,amount:Math.round(value*10)/10});
}
function release(arena,owner,cast){
 const skill=cast.skill;
 if(skill.style==='lightCircle'){
  const p={x:cast.tx,y:cast.ty};
  if(distance(owner,p)>skill.range+.25||!arena.eventLine(owner,p))return;
  arena.circles.push({...p,owner:owner.id,next:arena.tick,left:P.circlePulses,power:EQUIP.heal(F.benefit(owner.weapon,'heal'),owner.helmet)});
  arena.emit('support',{kind:'circle',actor:owner.id,team:owner.team,x:p.x,y:p.y,r:P.circleRadius,until:arena.tick+ticks(P.circlePulses*P.circleInterval)});
  return;
 }
 const recipient=arena.players.get(cast.ally);
 if(!usable(arena,owner,recipient,skill))return;
 if(skill.style==='lightHeal'){heal(arena,owner,recipient,P.heal*EQUIP.heal(F.benefit(owner.weapon,'heal'),owner.helmet));return;}
 if(recipient.shield?.until>arena.tick||Bless.shield(arena,recipient)>0)return;
 recipient.shield={hp:P.shield*F.benefit(owner.weapon,'shield')*(owner===recipient?P.own:1),owner:owner.id,until:arena.tick+ticks(P.shieldTime)};
 arena.emit('support',{kind:'shield',actor:recipient.id,source:owner.id,team:owner.team,x:recipient.x,y:recipient.y});
}
function pulse(arena){
 arena.circles=arena.circles.filter(circle=>{
  const p=arena.players.get(circle.owner);
  if(!p||p.dead)return false;
  if(circle.next>arena.tick)return true;
  for(const target of arena.players.values()){
   if(T.sameSide(p,target)&&distance(target,circle)<P.circleRadius&&arena.eventLine(circle,target))
    heal(arena,p,target,P.circleHeal*circle.power);
  }
  circle.next=arena.tick+ticks(P.circleInterval);
  return --circle.left>0;
 });
}
function botCast(arena,p,mates,underPressure=false){
 if(p.weapon?.id!==T.staffId||p.action||p.motion)return false;
 const wounded=mates.filter(q=>T.active(q)&&q.hp<q.max*.73).sort((a,b)=>a.hp/a.max-b.hp/b.max);
 for(const q of wounded){
  const dx=q.x-p.x,dy=q.y-p.y,a={dx,dy,tx:q.x,ty:q.y,ally:q.id};
  if(underPressure){
   if(q.hp<q.max*.42&&(arena.cast(p,2,a)||arena.cast(p,0,a)))return true;
   continue;
  }
  const grouped=wounded.filter(m=>distance(q,m)<=P.circleRadius*.85).length>=2;
  if(grouped&&arena.cast(p,1,a)||arena.cast(p,0,a)||q.hp<q.max*.47&&arena.cast(p,2,a))return true;
 }
 return false;
}
module.exports={target,release,pulse,botCast};
