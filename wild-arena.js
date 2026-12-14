'use strict';

const W=require('./wild-creatures'),S=require('./online-shared'),F=require('./forge-rules'),T=require('./team-rules'),R=require('./battle-progression');
const {distance}=W,Bless=require('./blessing-arena'),I=require('./world-interiors');
const time=arena=>arena.tick/S.HZ;
const ticks=s=>Math.ceil(s*S.HZ);
const alive=p=>!p.dead&&!p.down&&!p.reconnectUntil;
const safe=(arena,p)=>I.inZone(p,arena.zone);
const owned=(cache,p)=>cache.owner==null||cache.owner===p.id;
const {biome,regions}=W;
function spawn(arena,starts){
 arena.wildRespawns=[];
 const mobs=W.layout({regions,starts,biome,teamSize:arena.teamSize,random:arena.random,
  valid:(p,r,boss)=>safe(arena,p)&&arena.eventSpot(p,r)&&( !boss ||
    [[1,0],[-1,0],[0,1],[0,-1]].filter(([x,y])=>arena.geometry.path(p.x,p.y,x,y,3.2,.42)>3).length>=3)});
 return I.relocate(mobs,arena.geometry.can);
}
function stride(m,actors){
 if(m.wildHop||m.wildCast||m.wildTrail||m.wildPool||m.returning||m.prey)return 1;
 return actors.some(p=>alive(p)&&(p.x-m.x)**2+(p.y-m.y)**2<22**2)?1:5;
 }
function hit(arena,m,p,attack){
 const damage=arena.damage(p,attack.damage,m,attack.poison?'venom':m.spec.biome===3?'burn':'heavy');
 if(damage>0){
  const encounter=m.bound?arena.mobs.find(candidate=>candidate.id===m.bound)||m:m;
  encounter.hurtActors??=new Map();encounter.hurtActors.set(p.id,time(arena));
  if(!p.dead)W.poison(p,m,attack.poison,time(arena));
 }
}
function summon(arena,m){
 for(const [i,angle] of [m.a-1.5,m.a+1.5].entries()){
  const d=arena.geometry.path(m.x,m.y,Math.sin(angle),Math.cos(angle),2.65,.24);
  if(d<1.35)continue;
  const pawn=W.seed(m.id+'-s'+i,W.species.skeleton,W.point(m,angle,d),1,i);
  pawn.bound=m.id;pawn.expires=arena.tick+ticks(21);arena.mobs.push(pawn);
 }
}
function step(arena,actors){
 if(arena.wildRespawns?.length&&arena.tick%S.HZ===0){
  const next=W.respawn(arena.wildRespawns,actors,arena.zone,time(arena),(p,r)=>arena.eventSpot(p,r));
  if(next)arena.mobs.push(next);
 }
 for(const p of actors)if(alive(p))W.poisonTick(p,time(arena),data=>{
  const damage=arena.damage(p,data.damage,data.source,'venom');
  if(damage>0)data.source.hurtActors?.set(p.id,time(arena));
 });
 for(const m of arena.mobs){
  if(!m.wild){arena.updateMob(m);continue;}
  if(m.dead)continue;
  if(m.bound&&(m.expires<=arena.tick||arena.mobs.find(b=>b.id===m.bound)?.dead)){
   m.dead=true;m.deathAt=time(arena);m.wildCast=m.wildTrail=m.wildPool=null;continue;
  }
  const every=stride(m,actors);if((arena.tick+m.index)%every!==0)continue;
  const dt=S.STEP*every;
  W.tick(m,{now:time(arena),dt,actors,random:arena.random,
   targetable:(p,origin)=>alive(p)&&p.ghost<=arena.tick&&(!(p.veil>arena.tick)||distance(p,origin)<2.1)&&!Bless.hidden(arena,p,distance(p,origin)),
   line:(a,b)=>arena.eventLine(a,b),safe:p=>safe(arena,p),interrupted:a=>a.root>arena.tick||a.silence>arena.tick,
   path:(a,angle,d,r)=>arena.geometry.path(a.x,a.y,Math.sin(angle),Math.cos(angle),d,r),
   move:(a,b,speed)=>arena.moveMob(a,b,speed*(a.slow>arena.tick?.7:1),dt),
   hit:(a,b,attack)=>hit(arena,a,b,attack),
   cue:(a,attack)=>arena.emit('wildCue',{x:a.x,y:a.y,actor:a.id,species:a.wild,move:attack.id}),
   summon:a=>summon(arena,a)});
 }
}
function damageCredit(arena,m,p,amount){
 if(m.bound||!p?.forge||!arena.players.has(p.id))return;
 W.note(m,p.id,'damage',amount,time(arena));
}
function support(arena,helper,recipient,amount,source){
 if(!helper||!recipient||helper===recipient||!T.ally(helper,recipient)||!alive(helper)||amount<=0)return;
 for(const m of arena.mobs){
  if((!m.wild&&!m.guardian)||m.bound||m.dead||source&&(source!==m&&source.bound!==m.id)||distance(m,helper)>W.tuning.creditRange)continue;
  const recent=m.hurtActors?.get(recipient.id)??-Infinity;
  if(source||time(arena)-recent<=5)W.note(m,helper.id,'support',amount,time(arena));
 }
}
function reward(arena,m){
 if(m.paid||m.bound)return;
 const players=W.winner(m,arena.players.values(),arena.teamSize,time(arena),{active:alive,visible:(a,b)=>arena.eventLine(a,b)});
 m.paid=true;
 W.queueRespawn(arena.wildRespawns??=[],m,time(arena),arena.random);
 if(!players.length)return;
 const tier=m.guardian?'supreme':m.spec.tier;
 const shares=W.awardShares(W.amount(tier,arena.random),players.length);
 if(W.major(m)){
  const spot=arena.geometry.can(m.x,m.y,.48)?m:{x:m.home.x??m.home[0],y:m.home.y??m.home[1]};
  for(const [i,p] of players.entries()){
   // Claims share the same world position, but each has its own server-owned identity.
   arena.addLoot(spot.x,spot.y,'treasure',{kind:'treasure',rank:m.guardian?4:3},
     {owner:p.id,expires:arena.tick+ticks(70),supreme:!!m.guardian,essence:shares[i]});
   const aim=(i*2.39)+(m.a||0);
   arena.emit('wildReward',{actor:p.id,x:spot.x,y:spot.y,supreme:!!m.guardian,angle:aim});
  }
 }else{
  for(const [i,p] of players.entries()){grant(arena,p,shares[i]);Bless.offer(arena,tier==='elite'?'elite':'common',m,p);}
  for(const [i,item] of R.fieldRewards(tier,arena.weaponPool,arena.random).entries()){
   const a=m.a+1.2+i*2.4,d=arena.geometry.path(m.x,m.y,Math.sin(a),Math.cos(a),.78,.22),p=W.point(m,a,d);
   arena.addLoot(p.x,p.y,'drop',item,{land:arena.tick+ticks(.35)});
  }
 }
}
function grant(arena,p,n){
 if(!alive(p)||!p.forge||n<=0)return;
 p.forge.essence+=n;
 arena.emit('forgeEarned',{actor:p.id,amount:n});
}
function claim(arena,p,c,attempt){
 if(!owned(c,p)||c.used||c.expires<=arena.tick||!arena.loot.has(c.id)||!alive(p)||
    distance(c,p)>2.3||!arena.eventLine(c,p))return;
 c.used=arena.tick||1;arena.lootVersion++;
 p.hold=null;
 grant(arena,p,c.essence);
 const item=W.roll(arena.weaponPool,arena.random,c.supreme);
 const angle=p.a+2.2;
 const spot=W.point(c,angle,arena.geometry.path(c.x,c.y,Math.sin(angle),Math.cos(angle),1.2,.22));
 arena.addLoot(spot.x,spot.y,'drop',item,{owner:p.id,manual:true,origin:[c.x,c.y],flightStart:arena.tick,land:arena.tick+ticks(.62)});
 Bless.offer(arena,c.supreme?'supreme':'regional',c,p);
 arena.emit('chest',{actor:p.id,owner:p.id,x:c.x,y:c.y,id:c.id,attempt,special:true});
}
function expire(arena){
 if(arena.tick%S.HZ!==0)return;
 for(const cache of arena.loot.values())if(cache.expires<=arena.tick)arena.removeLoot(cache);
 for(const m of arena.mobs)if(m.wild&&m.dead&&m.deathAt+W.tuning.fade<time(arena))m.gone=true;
 if(arena.mobs.some(m=>m.gone))arena.mobs=arena.mobs.filter(m=>!m.gone);
}
function forgeBot(arena,p,mind){
 if(p.forge.job){p.input={x:0,y:0};return true;}
 if(I.areaOf(p)?.gate){p.forgeRoute=null;return false;}
 const now=time(arena);
 if(mind.seen||mind.hazard?.at>now||p.action||p.motion||p.hold||p.hp<p.max*.67){p.forgeRoute=null;return false;}
 if(now>=(p.wildForgeAt||0)){
  p.wildForgeAt=now+1.6;
  const slot=F.slots.find(slot=>{const o=F.offer(p.forge,p[slot]);return o&&o.cost<=p.forge.essence;});
  const site=slot&&R.forgeSite(p,F,arena.zone);
  p.forgeRoute=site?{site,slot,step:R.wander(p,arena.zone,arena.geometry,arena.random,site)}:null;
 }
 const route=p.forgeRoute;
 if(!route||distance(route.site,arena.zone)>arena.zone.r-7)return false;
 if(distance(p,route.site)<=F.config.radius&&arena.eventLine(p,route.site)){
  p.input={x:0,y:0};return F.start(p.forge,p[route.slot],route.site.id,now);
 }
 arena.steerBot(p,route.step.x-p.x,route.step.y-p.y);
 return true;
}
function followsTeam(arena,p,m){
 if(!m.regionBoss||m.dead||!p.weapon||p.hp<p.max*.69||distance(p,m)>12||!safe(arena,m))return false;
 for(const ally of arena.players.values())if(T.ally(p,ally)&&alive(ally)&&distance(p,ally)<8&&
  (ally.mind?.seen===m||W.qualifies(m,ally.id,time(arena))))return true;
 return false;
}
module.exports={spawn,step,hit,damageCredit,support,reward,owned,claim,expire,forgeBot,followsTeam,biome,regions};

