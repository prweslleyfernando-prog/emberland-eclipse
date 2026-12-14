(function(root,make){
 const api=make();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.EmberMatchEvents=api;
})(globalThis,function(){
 'use strict';
 const X=typeof module==='object'&&module.exports?require('./world-expansion'):globalThis.EmberExpanse;
 const sites=[['cathedral','keep'],['bastion','cinder'],['bridge','ravine'],['temple','sun'],['cemetery','crypt'],['grove','grove'],['sanctuary','guard']].map(([id,site])=>{const p=X.places.find(p=>p.id===site);return [id,p.x,p.y];});
 const rules=Object.freeze({
  warning:12,minimumAlive:6,roomMargin:8,chestHold:1.25,chestLife:95,
  sanctuaryHold:2.65,sanctuaryHeal:27,sanctuaryCharges:2,sanctuaryCooldown:24,
  guardianHp:370,guardianLife:110,guardianLeash:13,guardianSight:10,streakWindow:11
 });
 const moves=[
  {id:'cleave',wind:.76,active:.12,recover:.73,range:3.35,damage:21,cooldown:1.35},
  {id:'ring',wind:.98,active:.12,recover:.78,range:3.75,damage:16,cooldown:3.10},
  {id:'wave',wind:.89,active:.68,recover:.69,range:7.8,damage:17,cooldown:2.25}
 ];
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const safe=(p,zone,margin=rules.roomMargin)=>distance(p,zone)+margin<=zone.r;
 const isChest=type=>type==='chest'||type==='ancestral'||type==='treasure';
 const isSpecial=type=>type==='ancestral'||type==='sanctuary'||type==='treasure';
 const holdTime=type=>type==='sanctuary'?rules.sanctuaryHold:type==='ancestral'||type==='treasure'?rules.chestHold:.8;
 const sanctuaryReady=(c,hp,max,now)=>c?.type==='sanctuary'&&c.charges>0&&now>=(c.ready||0)&&hp<max-.5;
 const eligible=(c,hp,max,now)=>c.type!=='sanctuary'||sanctuaryReady(c,hp,max,now);
 const face=(a,b)=>Math.atan2(b.x-a.x,b.y-a.y);
 function siteSpot(site,valid,jitter=0){
  const [name,x,y]=site;
  for(const radius of [3.8,5.2,6.4,8]){
   for(let i=0;i<12;i++){
    const a=jitter+i*Math.PI/6,p={name,x:x+Math.cos(a)*radius,y:y+Math.sin(a)*radius};
    if(valid(p))return p;
   }
  }
 }
 function create(random){
  const pending=[{type:'ancestral',time:225+random()*55,angle:random()*6.283},
   {type:'guardian',time:460+random()*70,angle:random()*6.283}];
  return {pending,current:null,visited:new Set(),next:0};
 }
 function tick(state,ctx){
  const {time,alive,zone}=ctx,c=state.current;
  if(c){
   if(!safe(c,zone,2)||time>=c.end||c.object&&ctx.resolved(c)){
    ctx.despawn(c);ctx.notify('end',c);state.current=null;
    return;
   }
   if(!c.object&&time>=c.at){
    if(alive<rules.minimumAlive)return cancel();
    c.object=ctx.spawn(c);ctx.notify('live',c);
   }
   return;
  }
  const p=state.pending[state.next];
  if(!p||time<p.time||alive<rules.minimumAlive||zone.r<20)return;
  state.next++;
  const offset=Math.floor(p.angle/6.283*sites.length);
  for(let i=0;i<sites.length;i++){
   const site=sites[(i+offset)%sites.length];
   if(state.visited.has(site[0]))continue;
   const spot=siteSpot(site,v=>safe(v,zone)&&ctx.valid(v,p.type),p.angle);
   if(!spot)continue;
   state.visited.add(site[0]);
   state.current={...spot,id:state.next,type:p.type,at:time+rules.warning,
    end:time+rules.warning+(p.type==='guardian'?rules.guardianLife:rules.chestLife)};
   ctx.notify('warning',state.current);
   return;
  }
  function cancel(){
   ctx.notify('end',c);state.current=null;
  }
 }
 function guardianState(m,home){
  m.guardian=true;m.home=home;m.guardianReady=[];m.thinkAt=0;m.moveAt=0;m.scan=null;
  return m;
 }
 function guardianTick(m,ctx){
  const {time,actors,visible,move,strike}=ctx;
  if(m.dead)return;
  if(m.cast){
   const c=m.cast,impacted=time>=c.fire;
   if(!impacted&&ctx.interrupted(m)){m.cast=null;m.moveAt=time+.52;return;}
   if(impacted&&time<c.activeEnd+ctx.dt){
    for(const a of actors){
     if(!a.dead&&!c.hits.has(a)&&hits(c,a,time,ctx.dt)&&visible(c,a)){
      c.hits.add(a);strike(a,m,c.spec,c);
     }
    }
   }
   if(time>=c.end)m.cast=null;
   return;
  }
  if(time>=m.thinkAt){
   m.thinkAt=time+.26;
   m.scan=actors.reduce((best,a)=>!a.dead&&ctx.targetable(a)&&distance(a,m.home)<rules.guardianLeash&&
    distance(m,a)<(best?distance(m,best):rules.guardianSight)&&visible(m,a)?a:best,null);
  }
  const a=m.scan;
  if(!a||a.dead||distance(m,m.home)>rules.guardianLeash){
   if(m.guardianEngaged){m.guardianReturning=true;m.guardianEngaged=false;m.patrolGoal=null;}
   m.scan=null;
   if(m.guardianReturning&&distance(m,m.home)>.42)move(m,m.home,2.75);
   else{m.guardianReturning=false;ctx.patrol?.(m,m.home);}
   return;
  }
  m.guardianEngaged=true;m.patrolGoal=null;
  const d=distance(m,a);
  if(time<m.moveAt||ctx.interrupted(m))return;
  const choices=[];
  for(const [i,spec] of moves.entries()){
   if(d>spec.range*.76||m.guardianReady[i]>time)continue;
   const weight=(spec.id==='cleave'?(d<2.8?2.3:1):spec.id==='ring'?(d<2.6?2:1.2):d>3.25?2.8:1.25)*
    (m.lastGuardianMove===i?.59:1);
   choices.push({i,weight});
  }
  if(!choices.length){if(d>2.48)move(m,a,3);return;}
  let die=(ctx.random??Math.random)()*choices.reduce((sum,b)=>sum+b.weight,0),i=choices.at(-1).i;
  for(const b of choices)if((die-=b.weight)<0){i=b.i;break;}
  startGuardian(m,a,i,ctx);
 }
 function startGuardian(m,target,i,ctx){
  const spec=moves[i];
  if(!spec)return null;
  const time=ctx.time,angle=face(m,target),range=spec.id==='wave'?(ctx.path?.(m,angle,spec.range)??spec.range):spec.range;
  m.a=angle;m.lastGuardianMove=i;
  (m.guardianReady??=[])[i]=time+spec.wind+spec.active+spec.recover+spec.cooldown;
  return m.cast={x:m.x,y:m.y,angle,start:time,fire:time+spec.wind,activeEnd:time+spec.wind+spec.active,
   end:time+spec.wind+spec.active+spec.recover,spec,range,radius:range,guardian:m,hits:new Set()};
 }
 function guardianShape(id,range){
  if(id==='wave')return {shape:'strip',len:range,radius:.94};
  return id==='ring'?{shape:'circle',radius:range}:{shape:'cone',radius:range,arc:Math.acos(.55)};
 }
 function hits(c,p,time,dt){
  const x=p.x-c.x,y=p.y-c.y,d=Math.hypot(x,y),{id,active}=c.spec,range=c.range;
  const shape=guardianShape(id,range);
  if(id==='ring')return d<=shape.radius;
  const front=x*Math.sin(c.angle)+y*Math.cos(c.angle);
  if(id==='cleave')return d<=range&&front>=d*.55;
  const spread=Math.abs(x*Math.cos(c.angle)-y*Math.sin(c.angle));
  const along=Math.max(0,Math.min(1,(time-c.fire)/active))*range;
  return front>=0&&front<=range&&front<=along+.48&&front>=along-range*dt/active-.52&&spread<shape.radius;
 }
 function publicCast(c){
  if(!c)return null;
  const {x,y,angle,start,fire,activeEnd,end,spec,range}=c;
  return {x,y,angle,start,fire,activeEnd,end,range,id:spec.id};
 }
 function decideBot(p,c,index,health,max){
  if(!c||!c.object)return false;
  const ratio=health/max;
  if(c.type==='guardian')return index%7===2&&p.weapon&&ratio>.61;
  return index%5===1&&ratio>.46;
 }
 return {sites,rules,moves,distance,safe,isChest,isSpecial,holdTime,eligible,sanctuaryReady,siteSpot,create,tick,guardianState,guardianTick,startGuardian,guardianShape,publicCast,decideBot};
});
