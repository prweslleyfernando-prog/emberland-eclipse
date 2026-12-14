(function(){
 'use strict';
 const E=EmberMatchEvents,F=EmberMatchFeedback;
 const online=()=>!!globalThis.EmberOnline?.active;
 const visible=(a,b)=>rivalLineClear(a.x,a.y,b.x,b.y,.37);
 const actorLife=a=>a===hero?stats:a;
 const population=()=>liveBots().length+Number(!heroOut);
 let director=null;
 const tombstoneTime=1.65;
 function spot(p,radius){
  if(EmberNet.shallowWater(p.x,p.y)||!canTraverse(p.x,p.y,radius))return false;
  if(caches.some(c=>!c.used&&distBR(c,p)<1.5))return false;
  return [[2,0],[-2,0],[0,2],[0,-2]].filter(([x,y])=>visible(p,{x:p.x+x,y:p.y+y})&&canTraverse(p.x+x,p.y+y,.35)).length>=2;
 }
 function start(){
  director=E.create(Math.random);
  for(const i of [0,3,4,5]){
   const point=E.siteSpot(E.sites[i],p=>spot(p,.58));
   if(!point)continue;
   const cache=addCache(point.x,point.y,'sanctuary',{kind:'sanctuary',rank:0});
   cache.charges=E.rules.sanctuaryCharges;cache.ready=0;
  }
 }
 function guardianDefeated(m){
  m.deathAt=matchTime;m.cast=null;
  eventLoot(m,[EmberForge.bossWeapon(itemWeapon().id,Math.random),{kind:'armor',id:randomBR(ARM.length),rank:2},
   {kind:'potion',rank:0},{kind:'potion',rank:0}]);
 }
 function healEffect(point,own){
  if(distBR(point,arenaViewer())<17)pushFX('spellAura',point.x,point.y,.85,.62,0,{style2:'heal'});
  if(own){showToast(F.label('heal'));F.cue('heal');}
  else if(distBR(point,arenaViewer())<8)toneS(523,392,.20,.041);
 }
 function heal(actor,cache){
  const state=actorLife(actor);
  if(!E.sanctuaryReady(cache,state.hp,state.max,matchTime)||!visible(actor,cache))return false;
  state.hp=Math.min(state.max,state.hp+E.rules.sanctuaryHeal);cache.charges--;
  cache.ready=matchTime+E.rules.sanctuaryCooldown;globalThis.EmberForgeUI?.soloEarn(actor,'altar',cache);globalThis.EmberBlessingUI?.altar(actor,cache);healEffect(cache,actor===hero);return true;
 }
 function eventLoot(actor,items){
  const a=Math.random()*TAU,z=heightAt(actor.x,actor.y)+.60;
  items.forEach((item,i)=>ejectLoot(actor.x,actor.y,item,a+i*TAU/items.length,1.45+i*.13,z));
 }
 function updateGuardian(m,dt){
  m.flash=Math.max(0,(m.flash||0)-dt);
  const before=m.cast;
  E.guardianTick(m,{time:matchTime,dt,actors:[...bots,...(!heroOut?[hero]:[])],
   targetable:a=>(a===hero?protect<=0&&(stealthTime<=0||distBR(a,m)<2):!(a.spawnSafeUntil>t)&&!(a.veilUntil>t))&&globalThis.EmberBlessingUI?.visible(a,m)!==false,
   interrupted:a=>a.freeze>0,visible,
   patrol:(mob,home)=>EmberWild.patrol(mob,{now:matchTime,safe:p=>distBR(p,zone)<zone.r,
    path:(a,angle,d,r)=>arenaPath(a.x,a.y,Math.sin(angle),Math.cos(angle),d,r),
    move:(a,b,s)=>moveWildMob(a,b.x,b.y,dt,s/Math.max(1,groundSpeed(a)))},home,4.4,1.30),
   path:(a,angle,range)=>arenaPath(a.x,a.y,Math.sin(angle),Math.cos(angle),range,.10),
   move:(a,b,speed)=>moveWildMob(a,b.x,b.y,dt,speed/Math.max(1,groundSpeed(a))),
   strike:(a,b,spec)=>{
    const source={x:b.x,y:b.y,actor:b,style:spec.id==='wave'?'corruption':'heavy'};
    if(a===hero)receiveHit(spec.damage,source);else botDamage(a,spec.damage,b.name,source);
   }});
  if(m.cast&&before!==m.cast)m.eventCue=0;
 }
 function botDanger(actor){
  for(const m of enemiesLive){
   const c=m.guardian&&!m.dead&&m.cast;
   if(c&&distBR(actor,c)<c.radius+.66&&visible(actor,m))return c;
  }
 }
 function botGuardian(actor,m){
  return m.scan===actor||E.decideBot(actor,director?.current,actor.id-10000,actor.hp,actor.max);
 }
 function botLoot(actor,mind,c,d){
  if(c.type==='sanctuary')return actor.hp/actor.max<.67&&!mind.seen&&d<11&&E.eligible(c,actor.hp,actor.max,matchTime)&&visible(actor,c)?d-14:Infinity;
  if(c.type==='ancestral'&&!E.decideBot(actor,director?.current,actor.id-10000,actor.hp,actor.max))return Infinity;
  return null;
 }
 function eventTick(){
  if(!director||online()||!['match','spectate'].includes(phaseBR))return;
  const actors=[...(heroOut?[]:[hero]),...liveBots()];
  E.tick(director,{time:matchTime,alive:actors.length,zone,
   valid:(p,type)=>spot(p,type==='guardian'?.82:.57)&&actors.every(a=>distBR(a,p)>=3.6),
   resolved:({object,type})=>type==='guardian'?object.dead:object.used,
   notify:(status,c)=>F.event({status,id:c.id,kind:c.type,site:c.name,x:c.x,y:c.y,at:c.at}),
   spawn:c=>{
    if(c.type==='ancestral')return addCache(c.x,c.y,c.type,itemWeapon(Math.random()<.16?4:3));
    const m=spawnEnemy(c.x,c.y,3,true);
    m.giant=true;m.name=m.kind=F.label('guardian');m.hp=m.max=E.rules.guardianHp;
    return E.guardianState(m,{x:c.x,y:c.y});
   },
   despawn:({object,type})=>{
    if(!object)return;
    if(type==='guardian'){if(!object.dead)enemiesLive=enemiesLive.filter(m=>m!==object);}
    else if(!object.used){object.used=true;caches=caches.filter(c=>c!==object);}
   }});
  F.population(actors.length,!heroOut);
 }
 const oldTick=encounterTick;
 encounterTick=function(dt){oldTick(dt);eventTick();};
 const oldReset=resetAudience;
 resetAudience=function(){F.reset();director=null;return oldReset();};
 const oldHud=updateHud;
 updateHud=function(){oldHud();F.refresh();};
 const oldMap=drawMapTo;
 drawMapTo=function(canvas){oldMap(canvas);F.markers(canvas);};
 const oldAtmosphere=atmosphere;
 atmosphere=function(){
  const at=oldAtmosphere(),strength=F.duelStrength();
  if(!strength||!['match','spectate'].includes(phaseBR))return at;
  return {...at,grade:at.grade.map((v,i)=>v*(1+strength*[-.022,-.045,.025][i])),haze:at.haze+strength*.035};
 };
 const oldDamage=receiveHit;
 receiveHit=function(n,src){
  const hp=stats.hp;
  oldDamage(n,src);
  if(stats.hp<hp&&phaseBR==='match'){
   hero.eventDamage=(hero.eventDamage||0)+1;
   if(!online()&&hero.forge)hero.forge.job=null;
   if(E.isSpecial(chestHold?.cache.type)){cancelChestHold();combatFeedback('interrupt',hero);}
   F.impact({family:EmberWeaponIcons.family(src?.wid??src?.actor?.weapon?.id),amount:hp-stats.hp,
    style:src?.style,armor:!!(armor||hero.helmet)});
  }
 };
 const oldPlay=playTick;
 playTick=function(dt){
  const before=action?.kind;
  oldPlay(dt);
  if(!online()&&before!=='dive'&&action?.kind==='dive')F.impact({kind:'dodge'});
 };
 const oldEnemyDamage=damageEnemy;
 damageEnemy=function(e,n,src=gfHitSource){
  const hp=e?.hp,crit=!!e?.nextCrit,wasDead=e?.dead;
  oldEnemyDamage(e,n,src);
  if(!online()&&!wasDead&&e?.dead&&!e?.bot)globalThis.EmberForgeUI?.soloEarn(hero,EmberForge.creature(e),e);
  if(e?.hp<hp&&phaseBR==='match')F.impact({family:EmberWeaponIcons.family(src?.wid??equipped?.id),
   style:src?.style,amount:hp-e.hp,armor:!!(e.armor||e.helmet),crit});
 };
 const oldFeedback=combatFeedback;
 combatFeedback=function(kind,who,amount){
  oldFeedback(kind,who,amount);
  if(!online()&&who===hero&&['parry','block','interrupt'].includes(kind))F.impact({kind});
 };
 const oldBotCollect=botCollect;
 botCollect=function(actor,c,dt){
  if(c.type!=='sanctuary')return oldBotCollect(actor,c,dt);
  if(!E.eligible(c,actor.hp,actor.max,matchTime)||!visible(actor,c))return;
  const damage=actor.eventDamage||0;
  if(actor.chest?.cache!==c||actor.chest.damage!==damage||t-actor.chest.last>.15)actor.chest={cache:c,time:0,last:t,damage};
  actor.chest.last=t;actor.chest.time+=dt;
  if(actor.chest.time>=E.rules.sanctuaryHold){heal(actor,c);actor.chest=null;actor.mind.loot=null;}
 };
 const oldBotDamage=botDamage;
 botDamage=function(actor,...args){
  const hp=actor.hp;oldBotDamage(actor,...args);
  if(actor.hp<hp){actor.eventDamage=(actor.eventDamage||0)+1;if(E.isSpecial(actor.chest?.cache.type))actor.chest=null;}
 };

 function diamond([x,y,z],[w,h,d],color){
  const top=[x,y,z+d/2],bottom=[x,y,z-d/2];
  const corners=[[x+w/2,y,z],[x,y+h/2,z],[x-w/2,y,z],[x,y-h/2,z]];
  for(let i=0;i<4;i++){
   const next=corners[(i+1)%4];
   tri(corners[i],next,top,color);tri(next,corners[i],bottom,color);
  }
 }
 function cylinder([x,y,z],[w,h,d],color){
  const edge=(i,height)=>[x+Math.cos(i*TAU/8)*w/2,y+Math.sin(i*TAU/8)*h/2,height];
  const bottom=z-d/2,top=z+d/2;
  for(let i=0;i<8;i++){
   quad(edge(i,bottom),edge(i+1,bottom),edge(i+1,top),edge(i,top),color);
   tri([x,y,top],edge(i,top),edge(i+1,top),color);
  }
 }
 function drawSanctuary(c){
  const z=heightAt(c.x,c.y),p=[c.x,c.y,z],active=c.charges>0&&matchTime>=(c.ready||0);
  const copper=active?'#ac8861':'#6c6158',glow=active?'#92d9b8':'#53615a';
  cylinder(add(p,Z,.125),[1.20,1.20,.25],'#474858');
  cylinder(add(p,Z,.26),[.89,.89,.11],copper);
  for(const d of [-1,1])box([c.x+d*.31,c.y,z+.46],[.10,.36,.37],'#6d6676');
  box(add(p,Z,.37),[.52,.49,.18],'#85798b');
  diamond(add(p,Z,.61+Math.sin(t*2)*.045),[.20,.20,.31],glow);
  if(active){ring(c.x,c.y,.69,glow,.03,.07);gfLight(add(p,Z,.59),.62,glow,.38);}
 }
 function drawAncestral(c){
  const {x,y}=c,z=heightAt(x,y),purple='#d0a5e5';
  drawChest(x,y,z+.055,c.item.rank,c.openedAt);
  box([x,y,z+.035],[1.26,.89,.07],'#4e3e61');
  if(c.used)return;
  for(const s of [-1,1]){
   box([x+s*.54,y,z+.28],[.13,.22,.46],'#4d3d66');
   diamond([x+s*.54,y,z+.58],[.18,.17,.28],purple);
  }
  diamond([x,y+.39,z+.36],[.17,.085,.19],'#ffdf91');
  gfLight([x,y,z+.51],1.32,purple,.32);
  gfRisingMotes(x,y,z+.44,purple,4.6,5,.60,1.44,.8);
 }
 const oldCache=drawCache;
 drawCache=function(c){
  if(c.type==='sanctuary'){drawSanctuary(c);return;}
  if(c.type==='ancestral'){drawAncestral(c);return;}
  oldCache(c);
 };

 function drawGuardian(m){
  const now=m.eventTime??matchTime,c=m.eventCast||E.publicCast(m.cast);
  const M=EmberWildMotion,g=M.sample(m,'guardian',now),pose=M.motion(c,c&&'guardian-'+c.id,now);
  const faded=m.dead?cl((now-(m.deathAt??now))/tombstoneTime,0,1):0,fall=M.death('kneel',faded);
  const walk=g.sway,angle=m.a||0,ground=heightAt(m.x,m.y),base=[m.x,m.y,ground];
  const basis=[X,Y,Z].map(axis=>transform(angle,axis));
  const P=(x,y,z)=>{
   const blend=cl((z-.75)/.90,0,1),yaw=pose.twist*blend;
   return add(base,transform(angle,[
    x*Math.cos(yaw)+y*Math.sin(yaw)+z*fall.roll*.38,
    y*Math.cos(yaw)-x*Math.sin(yaw)+z*(pose.lean+fall.fall),
    Math.max(.012,z*(1-fall.drop)-blend*pose.sink)
   ]));
  };
  const block=(x,y,z,w,h,d,color)=>box(P(x,y,z),[w,h,d],color,basis);
  const stone=m.flash>0?'#b4a4bf':'#373346',armorPlate='#5a4e68',edge='#a58a77',rune='#cf7bec';
  const sway=g.h;
  for(const side of [-1,1]){
   const [step,raise]=g.foot(side===1?.50:0),freeze=1-.67*Math.max(pose.wind,pose.strike);
   const x=side*.39,footPoint=[x+side*pose.sink*.18,step*freeze,.19+raise*freeze];
   const hipPoint=[x,.05,1.02+sway-pose.sink*.30],kneePoint=M.joint(hipPoint,footPoint,.45,.52,[side*.1,1,0]);
   segment(P(...hipPoint),P(...kneePoint),.41,.43,stone,basis[0]);
   segment(P(...kneePoint),P(...footPoint),.38,.41,armorPlate,basis[0]);
   block(footPoint[0],footPoint[1]+.14,footPoint[2]-.06,.48,.68,.26,stone);
  }
  if(m.dead&&!m.eventDefeatSound&&distBR(m,arenaViewer())<13){
   m.eventDefeatSound=true;toneS(140,51,.55,.08,'triangle');noiseS(.23,.055,480,110);
  }
  const chest=1.81+sway*.38;
  block(0,0,1.15,.82,.54,.38,armorPlate);
  block(0,.04,chest,1.19,.62,.74,stone);
  block(0,-.27,chest-.24,1.06,.12,.82,'#574061');
  block(0,.38,chest-.20,.61,.04,.09,edge);
  diamond(P(0,.39,chest+.04),[.30,.12,.41],rune);
  block(0,.14,chest+.52,.56,.45,.42,armorPlate);
  block(0,.394,chest+.52,.44,.08,.32,stone);
  block(0,.443,chest+.59,.31,.032,.045,'#f0b5ff');
  for(const side of [-1,1]){
   const x=.44*side;
   segment(P(x*.58,.035,chest+.55),P(x,.04,chest+.98),.14,.15,edge,basis[1]);
   const s=[.78*side,.03,chest+.29],shoulder=P(...s);
   diamond(shoulder,[.60,.55,.41],armorPlate);
   const i=side===1?3:6,z=chest-.40+pose.arms[i+1];
   const h=[side*.68+pose.arms[i+2],.39+pose.arms[i]+walk*side*.088,z];
   const hand=P(...h),elbow=P(...M.joint(s,h,.57,.58,[side*.8,.22,-.4]));
   segment(shoulder,elbow,.34,.32,stone,basis[0]);
   segment(elbow,hand,.36,.36,armorPlate,basis[0]);
   box(hand,[.32,.27,.31],stone,basis);
   if(side<0)continue;
   const reach=(c?.id==='wave'?pose.strike*.92:pose.strike*.69),sideThrow=c?.id==='cleave'?-pose.strike*.66:pose.strike*.19;
   const top=P(h[0]+sideThrow,h[1]+reach-pose.wind*.36,h[2]+.94+pose.wind*.23-reach*.64);
   segment(add(hand,basis[2],-.51),top,.13,.13,'#463545',basis[0]);
   box(top,[.62,.48,.40],stone,basis);
   diamond(add(top,basis[1],.23),[.26,.13,.30],rune);
  }
  if(!m.dead)gfLight(P(0,.38,chest),.49,rune,.25+pose.strike*.21);
  if(c&&!m.dead)drawGuardianAttack(m,c,now);
 }
 function drawGuardianAttack(m,c,now){
  const spec=E.moves.find(v=>v.id===c.id);
  if(!spec)return;
  const active=now>=c.fire,age=now-c.fire,k=cl((now-c.start)/spec.wind,0,1);
  const col=active?'#d788f6':'#b674d1',z=heightAt(c.x,c.y)+.10;
  const direction=[Math.sin(c.angle),Math.cos(c.angle),0],side=[direction[1],-direction[0],0],from=[c.x,c.y,z];
  if(age<.25&&age>=0&&!m.eventHitSound&&distBR(m,arenaViewer())<15){
   m.eventHitSound=true;noiseS(.19,.083,520,105);toneS(96,49,.22,.087,'triangle');
  }
  if(now<c.fire)m.eventHitSound=false;
  if(age>spec.active+.25)return;
  if(!active){
   if(m.eventGuardianCue!==c.start&&distBR(m,arenaViewer())<15){
    m.eventGuardianCue=c.start;
    toneS(83,118,.40,.053,'triangle');
   }
   EmberWildArt.warning(m,{...c,tx:c.x,ty:c.y},E.guardianShape(c.id,c.range),k>.72?'#ffd4b0':col,k);
  }else if(c.id==='wave'){
   const p=add(from,direction,cl(age/spec.active,0,1)*c.range);
   segment(add(p,side,-.94),add(p,side,.94),.19,.24,col,Z);
   gfLight(p,.78,col,.52);
  }else {
   if(c.id==='ring')ring(c.x,c.y,c.range,.15<age?'#a775c0':col,.11,.075);
   else {
    const arc=E.guardianShape(c.id,c.range).arc,at=a=>add(from,[Math.sin(c.angle+a),Math.cos(c.angle+a),0],c.range);
    for(let i=0;i<10;i++)segment(at(-arc+i*arc*2/10),at(-arc+(i+1)*arc*2/10),.096,.047,col,Z);
   }
   gfLight(add(from,Z,.35),c.range*.76,col,.30*(1-cl(age/.27,0,1)));
  }
 }
 const oldDrawEnemy=drawEnemy;
 drawEnemy=function(e){if(e.guardian){drawGuardian(e);return;}oldDrawEnemy(e);};
 const oldEncounters=drawEncounters;
 drawEncounters=function(){
  oldEncounters();
  for(const e of enemiesLive){
   if(!e.guardian||!e.dead||(e.eventTime??matchTime)-(e.deathAt??-Infinity)>tombstoneTime||!inRenderView(e.x,e.y,1.5,4))continue;
   drawGuardian(e);
  }
 };
 window.EmberMatchEvolution=Object.freeze({start,updateGuardian,guardianDefeated,heal,healEffect,botLoot,botGuardian,botDanger});
})();
