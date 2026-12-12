(function weaponMasterLive(){
 'use strict';
 const arts=window.MasterPoses,art=window.WeaponMasterArt,actors=new WeakMap(),faces=[];
 const zero=[0,0,0];
 const active=()=>phaseBR==='match'||phaseBR==='spectate'||!!globalThis.EmberOnline?.practice;
 const face=(a,b,c,col,alpha)=>{
  if(alpha>.008&&faces.length<340)faces.push({points:[a,b,c],col,alpha});
 };
 function track(id,a){
  const model=arts[id];
  if(!model||!a||a.kind==='dive'||a.defense)return null;
  if(!a.skill)return a.kind==='slash'?model.cuts[a.index??0]:null;
  const slot=COMBAT.weapons[id].skills.findIndex(s=>s.style===a.skill.style&&s.shape===a.skill.shape);
  return model.skills[slot]||null;
 }
 function poseFor(rig,base){
  if(!active()||!rig.visible||rig.npc)return base;
  const {actor,weapon,action:a}=rig,id=weapon.id,move=track(id,a);
  if(!move)return base;
  const female=rig.body==='f';
  const row={a,track:move,contact:art.contact(a,move),end:a.dur,start:0,curve:art.curve(id,move)};
  const age=cl(a.time,0,a.dur);
  const ang=a.angle??actor.a,prior=actors.get(actor);
  const same=prior?.id===id&&(a.net?a.id!==undefined&&a.id===prior.actionId:a===prior.action)&&age>=prior.age;
  const start=same?prior.start:[actor.x,actor.y];
  const advance=move.advance===undefined?0:(actor.x-start[0])*Math.sin(ang)+(actor.y-start[1])*Math.cos(ang);
  const value=art.evaluate(id,female,row,age,zero,advance);
  const gait=cl(actor.blend||0,0,1),moving=gait*(actor.skillMotion?0:.65);
  if(moving){
   const walk=humanoidPose(actor,weapon,null);
   const lift=walk.hz-value.g.hz;
   value.g.legs=value.g.legs.map((leg,i)=>leg.map((p,j)=>mix(p,add(walk.legs[i][j],Z,lift),moving)));
  }
  const state={id,age,start,action:a,actionId:a.id,value,history:same?prior.history:[]};
  actors.set(actor,state);
  return {...value.g,master:state};
 }
 function gripFrame(rig,g,origin,rotate,R,L,compact){
  const frame=g.master,{id,value,age,history}=frame;
  const world=p=>add(origin,rotate(p));
  frame.hand=R;frame.off=L;frame.tip=world(value.tip);
  const bowPoint=id===35?art.bow(rig.weapon,L,{...value,hand:R},rotate):null;
  if(bowPoint&&rig.actor===hero)launchPoint=bowPoint;
  if(compact||!inRenderView(origin[0],origin[1],1,3))return;
  const ctx=art.context(id,face,world,rotate),clock=gfClock;
  // Store the emitted blade positions in world space, so moving a character does not drag its old trail.
  const current={...value,r:history[0]?.sample.r||value.r,tip:world(value.tip),edge:world(value.edge),off:L,leftDir:rotate(value.leftDir)};
  while(history.length&&clock-history[0].at>.16)history.shift();
  if(!history.length||clock-history.at(-1).at>=1/75)history.push({at:clock,sample:current});
  art.trailLine(art.context(id,face),current,clock,time=>{
   for(let i=history.length-1;i>0;i--){
    const a=history[i-1],b=history[i];if(a.at>time||b.at<time)continue;
    const p=(time-a.at)/(b.at-a.at);
    return {...a.sample,p:a.sample.p+(b.sample.p-a.sample.p)*p,off:mix(a.sample.off,b.sample.off,p),
     tip:mix(a.sample.tip,b.sample.tip,p),edge:mix(a.sample.edge,b.sample.edge,p)};
   }
   return null;
  });
  art.persistent(ctx,value,[],age);
 }
 function shot(e){
  const id=e.wid;if(!active()||!arts[id])return false;
  const angle=e.angle??Math.atan2(e.dx,e.dy),rotate=p=>transform(angle,p);
  const origin=[e.x,e.y,heightAt(e.x,e.y)+.99],world=p=>add(origin,rotate(p));
  const owner=typeof e.owner==='object'?e.owner:e.owner===globalThis.EmberOnline?.id?hero:
    e.owner!==undefined?bots.find(b=>b.id===e.owner):null;
  const hand=owner&&actors.get(owner)?.off;
  const style=e.style,kind=style==='chainPull'?'chain':style==='reapingCut'?'reap':style==='fireball'?'flame':null;
  art.projectile(art.context(id,face,world,rotate),zero,kind&&{projectile:kind},
   hand&&transform(-angle,sub(hand,origin)),style==='pierce');
  return true;
 }
 function impact(f){
  const id=f.wid;if(!active()||!arts[id])return false;
  const angle=f.angle||0,rotate=p=>transform(angle,p),ground=f.shape==='area'||f.shape==='trap';
  const style=f.attackStyle;
  const kit=COMBAT.weapons[id],skill=kit.skills.find(s=>s.style===style);
  if(!skill&&style!=='basic'&&style!==kit.shot?.[0])return false;
  const origin=[f.x,f.y,heightAt(f.x,f.y)],world=p=>add(origin,rotate(p)),ctx=art.context(id,face,world,rotate);
  const source=f.attackOwner,cast=source&&actors.get(source);
  const local=p=>p&&transform(-angle,sub(p,origin));
  const offset=ground||f.shape==='shot'?0:Math.min(f.r||1.6,style==='beam'?f.r:1.85);
  const event={position:[0,offset],plan:{type:f.shape,style,index:f.strikeIndex||0},rad:0,when:0,fire:0};
  art.impact(ctx,event,f.age,local(cast?.hand),local(cast?.off));
  if(skill&&['beam','flameStream','ice','tornado'].includes(style)){
   const row={a:{skill,release:0,target:[0,0]}};
   event.r=row;event.length=f.r;
   art.persistent(ctx,{tip:local(cast?.tip)||[0,.35,1.12],age:f.age,r:row},
    [event],f.age);
  }
  return true;
 }
 function groundEffect(e){
  if(!active()||!arts[e.wid])return;
  const style=e.type==='trap'?'trap':e.style;
  if(!['trap','meteor','arrows'].includes(style))return;
  const skill=COMBAT.weapons[e.wid].skills.find(s=>s.style===style);
  if(!skill)return;
  const origin=[e.x,e.y,heightAt(e.x,e.y)],angle=e.angle||0,rotate=p=>transform(angle,p);
  const row={start:0,a:{skill,release:0}};
  art.persistent(art.context(e.wid,face,p=>add(origin,rotate(p)),rotate),
   {r:row,age:e.age},[{position:[0,0],when:e.delay,fire:e.delay}],e.age);
 }
 window.EmberWeaponMaster={poseFor,gripFrame,shot,impact,groundEffect,supports:id=>!!arts[id],begin(){faces.length=0;}};
 const append=appendLootBeams,paint=paintLootBeams;
 appendLootBeams=function(vertex,right){
  append(vertex,right);for(const f of faces)for(const p of f.points)vertex(p,0,0,f.col,f.alpha);
 };
 paintLootBeams=function(project){
  paint(project);if(!faces.length)return;
  ig.save();
  for(const f of faces){
   const pts=f.points.map(p=>proj(...p)),p=mul(add(add(pts[0],pts[1]),pts[2]),1/3);
   if(depthPix&&p[0]>=0&&p[0]<cv.width&&p[1]>=0&&p[1]<cv.height&&p[2]<depthPix[(p[1]|0)*cv.width+(p[0]|0)]-.098)continue;
   const projected=f.points.map(project);
   ig.beginPath();projected.forEach(([x,y],i)=>i?ig.lineTo(x,y):ig.moveTo(x,y));
   ig.fillStyle='rgb('+f.col.map(v=>Math.round(255*v)).join(',')+')';ig.globalAlpha=f.alpha;ig.fill();
  }
  ig.restore();
 };
})();
