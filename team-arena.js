'use strict';

const T=require('./team-rules');
const S=require('./online-shared');
const {active,ally,parameters:P}=T;
const ticks=seconds=>Math.round(seconds*S.HZ);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const squad=(arena,p)=>Array.from(arena.players.values()).filter(q=>q.team===p.team);
const surviving=players=>new Set(players.filter(active).map(p=>p.team));

function knock(arena,p,source,cause,wid){
 if(p.team==null||p.down||!squad(arena,p).some(q=>ally(p,q)&&active(q)))return false;
 p.hp=p.max*P.downHealth;
 p.down={until:arena.tick+ticks(P.downTime),source:source?.id,cause,wid};
 p.action=p.motion=p.emote=p.reviving=p.shield=null;p.hop=0;p.roll=0;p.veil=0;
 arena.interruptHold(p);
 arena.emit('downed',{actor:p.id,source:source?.id,x:p.x,y:p.y,team:p.team});
 return true;
}
function eliminated(arena,p){
 if(p.team==null||p.teamRank)return;
 const mates=squad(arena,p);
 if(mates.some(active))return;
 const rank=surviving([...arena.players.values()]).size+1;
 mates.forEach(m=>{m.teamRank=rank;m.rank=rank;});
 for(const m of mates){
  if(m.dead||!m.down)continue;
  const {source,cause,wid}=m.down;
  m.hp=0;
  arena.eliminate(m,arena.players.get(source),cause,wid);
 }
}
function nearestMate(arena,p){
 return squad(arena,p).filter(q=>ally(p,q)&&!q.dead).sort((a,b)=>distance(a,p)-distance(b,p))[0];
}
function canRevive(arena,p,target){
 return active(p)&&ally(p,target)&&target.down&&!target.dead&&distance(p,target)<=P.reviveRadius&&
  !p.action&&!p.motion&&p.root<=arena.tick&&Math.hypot(p.input.x,p.input.y)<.06&&arena.eventLine(p,target);
}
function revive(arena,p,message){
 if(message.down===false){if(p.reviving?.id===message.id)p.reviving=null;return;}
 if(message.down!==true||typeof message.id!=='string')return;
 const target=arena.players.get(message.id);
 if(!target||!canRevive(arena,p,target))return;
 if(p.reviving?.id===target.id)return;
 if(target.reviveBy&&arena.players.get(target.reviveBy)?.reviving?.id===target.id)return;
 arena.interruptHold(p);
 target.reviveBy=p.id;p.reviving={id:target.id,until:arena.tick+ticks(P.reviveTime)};
}
function update(arena,p){
 if(p.ping&&p.ping.until<=arena.tick)p.ping=null;
 if(p.shield&&p.shield.until<=arena.tick)p.shield=null;
 if(p.down&&p.down.until<=arena.tick){
  const {source,cause,wid}=p.down;p.hp=0;
  arena.eliminate(p,arena.players.get(source),cause,wid);
  return;
 }
 if(!p.reviving)return;
 const target=arena.players.get(p.reviving.id);
 if(!target||!canRevive(arena,p,target)){p.reviving=null;return;}
 if(arena.tick<p.reviving.until)return;
 target.hp=target.max*P.reviveHealth;target.down=null;target.reviveBy=null;target.slow=0;target.root=0;
 p.reviving=null;p.revives++;
 if(p.progress){p.progress.revives++;p.progress.revived.add(target.id);}
 arena.emit('revived',{actor:target.id,source:p.id,x:target.x,y:target.y,team:p.team});
}
function ping(arena,p,msg){
 if(!active(p)||p.pingAt>arena.tick||!Number.isSafeInteger(msg.id))return;
 const item=arena.loot.get(msg.id);
 if(item?.type!=='drop'||item.item?.kind!=='weapon'||item.used||item.land>arena.tick||distance(p,item)>P.pingRange||!arena.eventLine(p,item))return;
 if(squad(arena,p).some(m=>m.ping?.id===item.id&&m.ping.until>arena.tick))return;
 p.ping={id:item.id,weapon:item.item.id,x:item.x,y:item.y,until:arena.tick+ticks(P.pingLife)};
 p.pingAt=arena.tick+ticks(P.pingInterval);
}
function finish(arena,alive){
 const groups=surviving(alive);
 if(groups.size>1)return false;
 arena.winningTeam=groups.size?groups.values().next().value:null;
 for(const p of arena.players.values()){
  if(p.team===arena.winningTeam){p.teamRank=p.rank=1;p.survived??=arena.tick/S.HZ;}
  if(!p.dead&&p.team===arena.winningTeam)p.emote={id:p.profile.dance,start:arena.tick,end:arena.tick+ticks(8)};
 }
 return true;
}
function formation(arena,points,can,initialRadius){
 const groups=new Map();
 for(const p of arena.players.values()){
  if(!groups.has(p.team))groups.set(p.team,[]);
  groups.get(p.team).push(p);
 }
 return T.spawns([...groups.values()],points,can,initialRadius,9,arena.random);
}

module.exports={squad,surviving,knock,eliminated,nearestMate,revive,update,ping,finish,formation};
