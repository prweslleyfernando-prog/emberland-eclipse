(function(){
 'use strict';

 const W=EmberWild,F=EmberForge,R=EmberBattleProgression,I=EmberInteriors;
 const active=()=>phaseBR==='match'||phaseBR==='spectate';
 const online=()=>!!globalThis.EmberOnline?.active;
 const key=p=>p===hero?(online()?EmberOnline.id:'solo-hero'):p.id;
 const owned=(p,c)=>c.owner==null||c.owner===key(p);
 const visible=(a,b)=>rivalLineClear(a.x,a.y,b.x,b.y,.22);
 const safe=a=>matchTime<EmberNet.ECLIPSE_GRACE||I.inZone(a,zone);
 const alive=p=>p===hero?!heroOut&&stats.hp>0:!p.dead&&p.hp>0;
 const lab=()=>phaseBR==='greatsword-stage'&&new URLSearchParams(location.search).has('creature-stage');
 let nearby=[],localActors=null,lastRefresh=0,respawns=[];
 const permitted=(p,source)=>alive(p)&&!spawnProtected(p)&&
  (!(p===hero?stealthTime>0:p.veilUntil>t)||distBR(p,source)<2)&&globalThis.EmberBlessingUI?.visible(p,source)!==false;
 const path=(a,angle,d,r)=>arenaPath(a.x,a.y,Math.sin(angle),Math.cos(angle),d,r);

 function spawn(starts){
  const mobs=W.layout({regions:W.regions,starts,biome:W.biome,
   valid:(p,r,boss)=>!EmberExpanse.water(p.x,p.y)&&canTraverse(p.x,p.y,r)&&
    (!boss||[[1,0],[-1,0],[0,1],[0,-1]].filter(([x,y])=>arenaPath(p.x,p.y,x,y,3.2,.42)>3).length>=3)});
  nearby=[];localActors=null;lastRefresh=0;respawns=[];hero.wildPoison=null;
  return I.relocate(mobs,canTraverse);
 }
 function addSummons(m,add){
  for(const [i,angle] of [m.a-1.5,m.a+1.5].entries()){
   const len=path(m,angle,2.65,.24);
   if(len<1.35)continue;
   const pawn=W.seed(m.id+'-s'+i,W.species.skeleton,W.point(m,angle,len),1,i);
   pawn.bound=m;pawn.expires=t+21;add(pawn);
  }
 }
 function soundAt(m,attack){
  if(distBR(m,arenaViewer())>14||!visible(m,arenaViewer()))return;
  globalThis.EmberWildArt?.cue(m.spec,attack.id);
 }
 function approachesMob(m,actors){
  if(actors!==nearby||!localActors)return actors.some(p=>(p.x-m.x)**2+(p.y-m.y)**2<22**2);
  let near=false;
  localActors(m.x-24,m.y-24,m.x+24,m.y+24,p=>{
   if(!near&&(p.x-m.x)**2+(p.y-m.y)**2<22**2)near=true;
  });
  return near;
 }
 function stepMob(m,dt,actors=nearby,options={}){
  if(m.dead)return;
  if(m.bound&&(m.expires<=t||m.bound.dead)){m.dead=true;m.deathAt=t;return;}
  if(!options.poseOnly&&!m.wildHop&&!m.wildCast&&!m.wildTrail&&!m.wildPool&&!m.returning&&!m.prey&&
     !approachesMob(m,actors)){
   if(t<(m.nextIdleStep||0))return;
   dt=Math.min(.26,Math.max(dt,t-(m.lastIdleStep??t)));
   m.lastIdleStep=t;m.nextIdleStep=t+.18+(m.index%7)*.009;
  }else m.lastIdleStep=t;
  EmberPresentation.markSimulatedActor();
  m.freeze=Math.max(0,(m.freeze||0)-dt);m.flash=Math.max(0,(m.flash||0)-dt);
  const add=options.add||(pawn=>enemiesLive.push(pawn));
  W.tick(m,{now:t,dt,actors,targetable:options.targetable||permitted,line:visible,safe:options.safe||safe,
   interrupted:m=>m.freeze>0||m.silencedUntil>t,path,random:Math.random,poseOnly:options.poseOnly,territory:options.territory,
   move:(a,b,speed)=>moveWildMob(a,b.x,b.y,dt,speed/Math.max(.1,groundSpeed(a))),
   hit:options.hit||hit,summon:a=>addSummons(a,add),cue:soundAt});
  m.mobGait*=Math.exp(-dt*(m.wildCast?12:2));
 }
 function hit(m,p,attack){
  const before=p===hero?stats.hp:p.hp;
  const source={style:attack.poison||attack.isPoison?'venom':m.spec.biome===3?'burn':'heavy',actor:m,x:m.x,y:m.y};
  if(p===hero){if(action?.kind==='dive'||mechIFrame>t)return;receiveHit(attack.damage,source);}
  else botDamage(p,attack.damage,m.name,source);
  if(alive(p)&&(p===hero?stats.hp:p.hp)<before)W.poison(p,m,attack.poison,t);
 }
 function poison(p,apply=hit){
  W.poisonTick(p,t,e=>apply(e.source,p,{damage:e.damage,isPoison:true}));
 }
 function grant(p,n){
  if(!n)return;
  (p.forge??=F.create()).essence+=n;
  if(p===hero)EmberForgeUI.event({type:'forgeEarned',amount:n});
 }
 function reward(m){
  if(m.paid||m.bound)return;
  m.paid=true;
  if(active())W.queueRespawn(respawns,m,t,Math.random);
  const mapped=[...(heroOut?[]:[hero]),...bots].map(p=>({id:key(p),x:p.x,y:p.y,dead:!alive(p),actor:p}));
  const [entry]=W.winner(m,mapped,1,t,{visible}),p=entry?.actor;
  if(!p)return;
  const essence=W.amount(m.guardian?'supreme':m.spec.tier,Math.random);
  if(W.major(m)){
   const c=addCache(m.x,m.y,'treasure',{kind:'treasure',rank:m.guardian?4:3});
   Object.assign(c,{owner:key(p),essence,supreme:!!m.guardian,expires:t+70});
   if(p===hero)showToast('Tesouro Ancestral disponível');
  }else{
   grant(p,essence);
   globalThis.EmberBlessingUI?.drop(m.elite?'elite':'common',m,p);
   for(const [i,item] of R.fieldRewards(m.spec.tier,[...freePool,heavyAxe],Math.random).entries()){
    ejectLoot(m.x,m.y,item,m.a+1.2+i*2.4,.78,heightAt(m.x,m.y)+.43);
   }
  }
 }
 function hurt(m,n,source,src){
  if(m.dead||n<=0)return 0;
  const before=m.hp;
  if(m.wildGuard>t)n*=.62;
  m.hp=Math.max(0,m.hp-n);
  const amount=before-m.hp;
  W.note(m,key(source),'damage',amount,t);
  m.flash=.22;applyCombatSlow(m);
  gfImpact(m,amount,!!m.nextCrit,src,source===hero);
  if(source===hero)EmberMatchFeedback.impact({family:EmberWeaponIcons.family(src?.wid??equipped?.id),style:src?.style,amount,crit:!!m.nextCrit});
  if(m.hp===0){
   m.dead=true;m.wildCast=m.wildTrail=m.wildPool=m.cast=null;m.deathAt=m.guardian?matchTime:t;
   globalThis.EmberBlessingUI?.creatureKill(m,source);
   reward(m);
  }
  return amount;
 }
 const earlierDamage=damageEnemy;
 damageEnemy=function(m,n,src=gfHitSource){
  if(!online()&&(active()||lab())&&(m?.wild||m?.guardian))return hurt(m,src?.arena?n:n*F.benefit(equipped,'damage'),hero,src);
  return earlierDamage(m,n,src);
 };
 const earlierRival=rivalStrikeTarget;
 rivalStrikeTarget=function(b,target,amount,style,x=b.x,y=b.y,basic=false,wid){
  if(!online()&&(target?.wild||target?.guardian))return hurt(target,amount,b,{x,y,style,actor:b,basic,wid});
  return earlierRival(b,target,amount,style,x,y,basic,wid);
 };
 const oldTick=encounterTick;
 encounterTick=function(dt){
  if(active()&&!online()){
   nearby=[...(heroOut?[]:[hero]),...liveBots()];
   for(const p of nearby)poison(p);
   localActors=EmberNet.spatialIndex(nearby,22);
   if(t>=lastRefresh){
    lastRefresh=t+1;
    if(respawns.length){
     const next=W.respawn(respawns,nearby,zone,t,(p,r)=>canTraverse(p.x,p.y,r)&&!EmberExpanse.lavaAt(p.x,p.y));
     if(next)enemiesLive.push(next);
    }
    caches=caches.filter(c=>c.type!=='treasure'||c.expires>t);
    enemiesLive=enemiesLive.filter(m=>!m.wild||!m.dead||m.deathAt+W.tuning.fade>=t);
   }
  }
  oldTick(dt);
 };
 const earlierOpen=openChest;
 function claim(c,p){
  if(c.used||!owned(p,c)||t>=c.expires||!visible(c,p)||distBR(c,p)>2.3)return;
  c.used=true;c.openedAt=t;grant(p,c.essence);
  const item=W.roll([...freePool,heavyAxe],Math.random,c.supreme);
  const drop=ejectLoot(c.x,c.y,item,p.a+2.2,1.22,heightAt(c.x,c.y)+.62);
  drop.owner=key(p);drop.manual=true;
 globalThis.EmberBlessingUI?.drop(c.supreme?'supreme':'regional',c,p);
  if(p===hero){audioFX('chest');EmberMatchFeedback.cue('ancestral');}
 }
 openChest=function(c){if(c.type==='treasure'){claim(c,hero);updateLootPrompt();}else earlierOpen(c);};
 const earlierCollect=botCollect;
 botCollect=function(p,c,dt){
  if(!owned(p,c))return;
  if(c.type!=='treasure'){
   const slot=c.type==='drop'&&F.gear(c.item)?c.item.kind:null;
   const before=slot&&p[slot];
   const result=earlierCollect(p,c,dt);
   if(slot&&p.forge&&p[slot]!==before)F.changed(p.forge,slot);
   return result;
  }
  const damage=p.eventDamage||0;
  if(p.chest?.cache!==c||p.chest.damage!==damage||t-p.chest.last>.15)p.chest={cache:c,time:0,last:t,damage};
  p.chest.last=t;p.chest.time+=dt;
  if(p.chest.time>=EmberMatchEvents.holdTime(c.type)){claim(c,p);p.chest=null;}
 };
 function hunt(p,m){
  if(!m.wild)return false;
  p.eventIndex??=p.id-10000;
  return W.hunt(p,m,matchTime);
 }
 const danger=(p,m)=>{
  const threat=W.danger(p,m,t);
  return threat&&visible(p,m)?threat:null;
 };
 function forge(p,mind,dt){
  const state=p.forge;
  if(!state||I.areaOf(p)?.gate)return false;
  if(mind.seen||mind.hazard?.at>t||p.atk||p.chest||p.hp<p.max*.67||!safe(p)){
   state.job=null;p.forgeRoute=null;return false;
  }
  if(state.job){
   const job=state.job,site=F.sites.find(s=>s.id===job.site);
   const finished=F.finish(state,p[job.slot],t,site&&distBR(p,site)<=F.config.radius&&visible(p,site)&&t>(p.recentWildHit||0));
   if(finished)p[job.slot]=finished;
   return true;
  }
  if(t>=(p.wildForgeAt||0)){
   p.wildForgeAt=t+1.6;
   const slot=F.slots.find(slot=>{const o=F.offer(state,p[slot]);return o&&o.cost<=state.essence;});
   const site=slot&&R.forgeSite(p,F,zone);
   p.forgeRoute=site?{site,slot,step:R.wander(p,zone,EmberExpanseClient.geometry,Math.random,site)}:null;
  }
  const route=p.forgeRoute;
  if(!route||distBR(route.site,zone)>zone.r-7)return false;
  if(distBR(p,route.site)<=F.config.radius&&visible(p,route.site))return F.start(state,p[route.slot],route.site.id,t);
  botMove(p,route.step.x,route.step.y,dt);
  return true;
 }
 const beforeBotHit=botDamage;
 botDamage=function(p,...args){
  const prior=p.hp;beforeBotHit(p,...args);
  if(p.hp<prior){if(p.forge)p.forge.job=null;p.recentWildHit=t+.65;}
 };
 const bar=document.createElement('div'),label=document.createElement('strong'),gauge=document.createElement('div'),fill=document.createElement('i');
 bar.id='wildBossBar';bar.hidden=true;bar.append(label,gauge);gauge.append(fill);document.body.append(bar);
 function refresh(){
  if(!active()){bar.hidden=true;return;}
  const viewer=arenaViewer();
  const boss=enemiesLive.filter(m=>!m.dead&&(m.guardian||m.regionBoss)&&distBR(m,viewer)<18&&visible(m,viewer))
   .sort((x,y)=>distBR(x,viewer)-distBR(y,viewer))[0];
  bar.hidden=!boss;
  if(!boss)return;
  const name=EmberI18n.t(boss.name);
  if(label.textContent!==name)label.textContent=name;
  fill.style.width=100*cl(boss.hp/boss.max,0,1)+'%';
 }
 const baseEnemy=drawEnemy;
 drawEnemy=function(e){if(e.wild)EmberWildArt.draw(e,e.eventTime??t);else baseEnemy(e);};
 const baseScene=drawEncounters;
 drawEncounters=function(){baseScene();for(const e of EmberPresentation.visualActors)if(e.wild&&e.dead&&EmberExpanseClient.targetVisible(e)){EmberWildArt.draw(e,e.eventTime??t);EmberPresentation.markVisibleActor();}};
 const priorHud=updateHud;
 updateHud=function(){priorHud();refresh();};
 function onlineEvent(event){
  const art=globalThis.EmberWildArt;
  if(event.type==='wildReward'){showToast('Tesouro Ancestral disponível');return;}
  if(event.type==='wildCue'&&distBR(event,arenaViewer())<14&&visible(event,arenaViewer())){
   const spec=W.species[event.species];if(spec)art?.cue(spec,event.move);
  }
 }
 window.EmberWildClient=Object.freeze({spawn,stepMob,owned,hunt,danger,forge,onlineEvent,hit,poison});
})();
