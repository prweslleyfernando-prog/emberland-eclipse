(function(){
 'use strict';

 const B=EmberBlessings,art=EmberBlessingArt,tr=EmberI18n.t;
 const online=()=>!!globalThis.EmberOnline?.active;
 const clock=()=>online()&&hero.blessClock?hero.blessClock.server+Math.max(0,Math.min(.25,t-hero.blessClock.local)):t;
 const state=p=>p.bless??=B.create();
 const heroLive=()=>!heroOut&&stats.hp>0;
 const permitted=()=>phaseBR==='match'&&!paused&&!heroOut&&!hero.netDown&&!gameInputBlocked()&&!action&&!channel&&!mechDash&&!hero.skillMotion&&!(hero.rootedUntil>t)&&!mechStunned()&&!(hero.silencedUntil>t);
 const visible=(p,from,d=distBR(p,from))=>p.team!=null&&p.team===from.team||B.visible(p.bless,p===hero?clock():p.blessTime??t,d);
 const keyLocal=p=>p===hero?'solo-hero':p.id;
 const touch=touchBtns.find(b=>b.dataset.act==='blessing');

 function metadata(d){
  if(d.slot==='passive')return d.cd?tr('Passiva')+' · '+d.cd+' s':tr('Passiva');
  return tr('Ativa')+' · '+d.duration.toLocaleString(document.documentElement.lang)+' s · '+tr('Recarga')+' '+d.cd+' s';
 }
 function heal(actor,n,id){
  if(n<=0)return;
  const statsFor=actor===hero?stats:actor;
  if(statsFor.hp<=0)return;
  const amount=Math.min(statsFor.max-statsFor.hp,n);
  if(amount>0){
   statsFor.hp+=amount;
   art.take(actor,{type:'blessingHeal',x:actor.x,y:actor.y,id});
  }
  return amount;
 }
 function makeEffects(actor,now,mode={}){
  return {
   line:mode.line||( (a,b)=>rivalLineClear(a.x,a.y,b.x,b.y,.22)),
   targets:mode.targets||(()=>{
    if(actor===hero)return enemiesLive.filter(e=>!e.dead&&!spawnProtected(e));
    return [...(!heroOut&&protect<=0?[hero]:[]),...enemiesLive.filter(e=>e!==actor&&!e.dead&&!spawnProtected(e))];
   }),
   hit:mode.hit||((target,n,id)=>{
    const style=id==='storm'?'blessingStorm':'blessingWave';
    if(target===hero){
     if(action?.kind!=='dive'&&mechIFrame<=t)receiveHit(n,{x:actor.x,y:actor.y,actor,style,blessing:true});
    }else if(actor===hero){
     if(!(target.evadeUntil>t))damageEnemy(target,n,{x:actor.x,y:actor.y,actor,style,arena:true,blessing:true});
    }else rivalStrikeTarget(actor,target,n,style,actor.x,actor.y);
   }),
   heal:mode.heal||((n,id)=>heal(actor,n,id))
  };
 }
 function localUse(p,dx,dy,mode={}){
  const now=t,data=B.activate(state(p),p,now,dx,dy,{
   externalShield:!!mode.externalShield,path:(a,x,y,d,r)=>arenaPath(a.x,a.y,x,y,d,r)
  });
  if(!data)return false;
  if(p.forge)p.forge.job=null;
  if(p===hero)cancelChestHold();else p.chest=null;
  if(data.id==='storm'||data.id==='wave'){
   p.bootCombat=now+EmberEquipment.config.combatDelay;p.a=Math.atan2(data.dx,data.dy);
   if(p===hero){stealthTime=0;protect=0;}else{p.veilUntil=0;p.spawnSafeUntil=0;}
  }
  art.take(p,data);
  return true;
 }
 function request(){
  if(!permitted())return;
  const data=hero.bless,d=B.catalog[data?.active],now=clock();
  if(!d)return;
  if(data.ready>now){showToast('Dádiva em recarga');return;}
  if(d.id==='ward'&&online()&&hero.netShield>0){showToast('Já existe um escudo ativo');return;}
  const target=touchMode?aimPoint:camPointer?pick(camPointer):null;
  const dx=Array.isArray(target)?target[0]-hero.x:Math.sin(hero.a),dy=Array.isArray(target)?target[1]-hero.y:Math.cos(hero.a);
  if(online())EmberTeamsClient.send({type:'blessing',dx,dy});
  else localUse(hero,dx,dy);
 }
 if(touch){touch.querySelector('.touchIcon').innerHTML=art.icon('slot');touch.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();e.stopImmediatePropagation();request();},true);
  touch.addEventListener('click',e=>{if(e.detail===0)request();});}
 document.addEventListener('keydown',e=>{
  if(e.code!=='KeyG'||phaseBR!=='match'||e.target?.closest?.('input,textarea,select,[contenteditable=true]'))return;
  e.preventDefault();if(!e.repeat)request();
 },true);
 function drop(origin,where,actor){
  if(!actor||actor.dead||!['match','spectate'].includes(phaseBR)||online())return null;
  const item=B.roll(origin,Math.random);
  if(!item)return null;
  const cache=ejectLoot(where.x,where.y,item,actor.a-.71,1.24,heightAt(where.x,where.y)+.60);
  cache.owner=keyLocal(actor);cache.expires=t+B.tuning.ttl;cache.manual=true;
  return cache;
 }
 function altar(actor,c){
  const seen=actor.blessAltars??=new Set();
  if(seen.has(c))return;
  seen.add(c);drop('altar',c,actor);
 }
 function wear(p,c){
  if(!B.spec(c.item)||!EmberWildClient.owned(p,c)||c.expires<=t||distBR(p,c)>B.tuning.pickupRadius||
     !rivalLineClear(p.x,p.y,c.x,c.y,.25)||(p===hero?hero.forge?.job:p.forge?.job))return false;
  if(p.bot&&state(p)[B.spec(c.item).slot])return false;
  if(!B.wear(state(p),c.item,t))return false;
  if(p===hero)art.take(p,{id:c.item.id,x:p.x,y:p.y});
  return true;
 }
 function creatureKill(m,p){
  if(!m.bound&&(m.wild||m.guardian)&&p)heal(p,B.killHeal(p.bless,t),'life');
 }
 function bot(p,target){
  if(!B.canActivate(p.bless,t)||p.atk||p.chest||p.freeze>0||p.skillMotion||p.silencedUntil>t)return false;
  if(t<(p.nextBlessingThink||0))return false;
  p.nextBlessingThink=t+.39+Math.random()*.46;
  const id=p.bless.active,hp=p.hp/p.max,d=target?distBR(p,target):Infinity;
  const allowed=id==='renew'?hp<.70:id==='ward'?hp<.67&&d<7:id==='veil'?hp<.51&&d<8:
   id==='storm'?d<2.75:id==='wave'?d>2.35&&d<8.75:d<4.8&&hp>.40;
  if(!allowed||target&&!rivalLineClear(p.x,p.y,target.x,target.y,.23))return false;
  return localUse(p,target?target.x-p.x:0,target?target.y-p.y:0);
 }
 function reduce(p,n,style){
  const value=B.absorb(p.bless,t,n);
  if(value<n){
   p.bootCombat=t+EmberEquipment.config.combatDelay;combatFeedback('block',p,n-value);
  }
  return value;
 }

 const hud=document.createElement('aside'),activeLabel=document.createElement('button'),passiveLabel=document.createElement('span');
 hud.id='blessingHUD';hud.hidden=true;hud.append(activeLabel,passiveLabel);
 activeLabel.type='button';activeLabel.onclick=request;
 document.body.append(hud);
 let last='',lastTouch='',lastExpiry=0;
 function fill(el,d,text,role){
  el.hidden=!d;
  if(!d)return;
  el.style.color=d.tint;el.title=tr(d.name)+' · '+metadata(d)+' · '+tr(d.text);
  el.setAttribute('aria-label',el.title);el.dataset.slot=role;
  el.innerHTML=art.icon(d.id);
  const label=document.createElement('span');label.textContent=text;el.append(label);
 }
 function refresh(){
  const ready=phaseBR==='match'&&!heroOut,d=hero.bless;
  const a=B.catalog[d?.active],p=B.catalog[d?.passive],seconds=Math.max(0,Math.ceil((d?.ready||0)-clock()));
  hud.hidden=!ready||!a&&!p;
  const key=[a?.id,p?.id,seconds,touchMode,EmberI18n.language].join('/');
  if(last!==key){
   last=key;
   fill(activeLabel,a,(seconds?seconds+' s':'G')+' · '+tr(a?.name||''),'active');
   fill(passiveLabel,p,tr(p?.name||''),'passive');
  }
  if(touch){
   const show=ready&&touchMode&&!!a;touch.hidden=!show;
   if(show&&lastTouch!==key){
    lastTouch=key;touch.style.color=a.tint;touch.querySelector('.touchIcon').innerHTML=art.icon(a.id);
    touch.querySelector('.touchCD').textContent=seconds?seconds+'':'';
    touch.setAttribute('aria-label',tr(a.name)+' · '+metadata(a));touch.classList.toggle('cooling',seconds>0);
    if(seconds)touch.style.setProperty('--cooling',Math.min(1,seconds/a.cd)+'turn');
   }
  }
 }
 function badge(item){
  const d=B.spec(item),current=B.catalog[hero.bless?.[d.slot]];
  $('lootBadge').style.setProperty('--loot-color',d.tint);
  $('lootBadgeIcon').innerHTML=art.icon(d.id);$('lootBadgeName').textContent=tr(d.name);
  $('lootBadgeTrend').textContent=touchMode?tr(d.slot==='active'?'Ativa':'Passiva'):'F';
  $('lootBadgeTrend').dataset.trend='even';
  const tier=$('forgeLootTier'),potential=$('forgeLootPotential');
  tier.hidden=false;tier.textContent=metadata(d);
  potential.hidden=false;
  potential.textContent=tr(d.text)+(current?' · '+tr('Equipado')+' '+tr(current.name):'');
 }
 const topReset=resetAudience;
 resetAudience=function(){hero.bless=B.create();hero.blessClock=null;art.clear();lastExpiry=0;return topReset();};
 const top=playTick;
 playTick=function(dt){
  top(dt);
  if(!online()&&['match','spectate'].includes(phaseBR)){
   if(heroLive())B.update(hero.bless,t,makeEffects(hero,t));
   for(const p of bots)if(!p.dead&&p.bless)B.update(p.bless,t,makeEffects(p,t));
   if(t>=lastExpiry){lastExpiry=t+1.1;caches=caches.filter(c=>!B.spec(c.item)||c.expires>t);}
  }
  refresh();
 };
 const draw=drawEncounters;
 drawEncounters=function(){draw();art.draw();};
 window.EmberBlessingUI=Object.freeze({request,drop,altar,wear,creatureKill,bot,reduce,visible,clock,badge,refresh,localUse,makeEffects,metadata});
})();
