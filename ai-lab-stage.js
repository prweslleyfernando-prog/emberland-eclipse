(function(){
 'use strict';
 if(!['localhost','127.0.0.1','[::1]'].includes(location.hostname)||
    !new URLSearchParams(location.search).has('ai-lab'))return;

 const warmup=setupWarmup;
 const radius=5.1;
 let drill=null;
 const arsenal=[...freePool,heavyAxe];

 function bot(label,id,x,y,weapon,profile){
  const hp=combatRules.maxHealth;
  return {id,name:label,bot:true,kind:'Rival',ci:freeStyle(weapon),x,y,ox:x,oy:y,a:x>0?-1.57:1.57,
   hp,max:hp,level:1,dead:0,freeze:0,flash:0,walk:0,weapon:{kind:'weapon',id:weapon,rank:0},
   armor:{kind:'armor',id:1,rank:0},pots:1,aiProfile:profile};
 }

 function finish(winner){
  if(!drill||drill.finished)return;
  drill.finished=true;drill.winner=winner;
  paused=true;clearInput();dirty=true;
 }

 function start(config){
  if(!arsenal.includes(config.leftWeapon)||!arsenal.includes(config.rightWeapon))return false;
  const watch=config.mode==='watch';
  const roster=BOT_AI.roster(watch?2:1,config.preset);
  function pickProfile(side,index){
   const rolled=roster[index];
   return BOT_AI.profile(config[side+'Tier']||rolled.tier.id,config[side+'Personality']||rolled.personality.id);
  }
  drill=null;
  warmup();ds.hidden=true;
  resetAudience();resetRivalEffects();gfReset();
  soloLearningRun=false;heroOut=watch;matchEnded=false;protect=0;matchTime=0;zoneIndex=0;
  action=null;hero.skillMotion=null;hero.hop=0;hero.rootedUntil=0;hero.slowUntil=0;
  stats.hp=stats.max=combatRules.maxHealth;stats.pots=1;hero.nextPotion=0;
  zone={x:0,y:0,r:BR_ZONE_START};
  wait.hidden=waitFooter.hidden=true;$('brEnd').hidden=true;$('mapModal').hidden=true;
  $('overlay').hidden=watch;$('overlay').classList.remove('celebrating');$('victoryScene').hidden=true;
  $('brFeed').replaceChildren();feedSeen.clear();picked=eliminations=0;
  phaseBR='match';paused=false;
  hero.x=watch?0:-2.7;hero.y=0;hero.a=Math.PI/2;
  const left=watch?bot('A',9601,-2.7,0,config.leftWeapon,pickProfile('left',0)):hero;
  const right=bot('B',9602,2.7,.35,config.rightWeapon,pickProfile('right',watch?1:0));
  if(watch)bots.push(left);
  else{
   equipItem({kind:'weapon',id:config.leftWeapon,rank:0});
   equipItem({kind:'armor',id:1,rank:0});
  }
  bots.push(right);enemiesLive.push(...bots);
  camReset(true);updateHud();dirty=true;
  if(!watch)focusGameplay();
  drill={watch,left,right,finished:false,winner:null};
  return true;
 }

 window.addEventListener('DOMContentLoaded',()=>{
  $('eclipseLobby').hidden=true;
  const traversable=canTraverse;
  canTraverse=function(x,y,r){
   return (!drill||x*x+y*y<=radius*radius)&&traversable(x,y,r);
  };
  const normalDraw=drawArenaEffects;
  drawArenaEffects=function(){
   normalDraw();
   if(drill)drawCombatCue({x:0,y:0,r:radius,angle:0,arc:TAU,col:'#dab278'},.45);
  };
  const normalEncounter=encounterTick;
  encounterTick=function(dt){
   if(!drill)return normalEncounter(dt);
   if(drill.finished)return;
   matchTime+=dt;tickArenaAttacks(dt);tickLootFlights(dt);
   for(const b of bots){
    const m=rivalMind(b);
    if(!m.seen&&!m.memory)m.roam={x:0,y:0,until:t+1};
    botTick(b,dt);
   }
   if(drill.right.dead)finish('A');
   else if(drill.watch&&drill.left.dead)finish('B');
   if(!drill.watch&&Math.floor(matchTime*5)!==Math.floor((matchTime-dt)*5))updateHud();
  };
  endMatch=won=>finish(won?'A':'B');
  const onLobby=lobby;
  lobby=function(){drill=null;onLobby();};
  // Keep a fixed overview while watching and suppress casts from spectator inputs.
  const allowed=gameInputBlocked;
  gameInputBlocked=function(){return (drill?.watch||drill?.finished)||allowed();};
  window.EmberAILab={start,arsenal:arsenal.map(id=>[id,WEAPONS[id].name]),read(){
   if(!drill)return null;
   const describe=b=>{
    const profile=b.bot?rivalMind(b):null;
    return {hp:b.bot?b.hp:stats.hp,max:b.bot?b.max:stats.max,tier:profile?.tier.id,personality:profile?.personality.id};
   };
   return {left:describe(drill.left),right:describe(drill.right),finished:drill.finished,winner:drill.winner,time:matchTime};
  }};
 });
})();
