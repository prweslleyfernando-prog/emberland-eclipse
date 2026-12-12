(function greatswordStage(){
 'use strict';
 const art=globalThis.EmberGreatsword;
 if(!art?.lab)return;

 const weapon=WEAPONS[great],step=1/60;
 // Keep the approved rehearsal on the historical move set.
 const spec={...COMBAT.weapons[great],skills:[
  {...COMBAT.weapons[great].skills[0],name:'Talho Colossal',range:3.1,power:37},
  COMBAT.weapons[heavyAxe].skills[1],
  {...COMBAT.weapons[great].skills[2],name:'Redemoinho Brutal',radius:2.35,power:13}
 ]};
 const playback={sequence:[],time:0,total:0,playing:false,loop:true,rate:1,angle:.55,vfx:true};
 const replayRange=3.15;
 const viewCenter=meteorCameraCenter;
 meteorCameraCenter=function(){
  if(phaseBR==='greatsword-stage')return [0,.34+hero.y*.56,1.10+hero.hop*.32];
  return viewCenter();
 };
 phaseBR='greatsword-stage';
 paused=true;heroOut=false;
 document.body.classList.remove('lobby-menu');
 $('eclipseLobby').hidden=true;
 $('overlay').hidden=true;
 $('deviceSettingsBtn').hidden=true;
 for(const id of ['mobileControls','freeWait','freeWaitFooter','brEnd','mapModal'])$(id).hidden=true;
 hero.x=hero.y=0;hero.a=0;hero.hop=0;hero.blend=hero.run=0;
 equipItem({kind:'weapon',id:great,rank:0});
 wid=great;weaponVisible=true;sheathed=false;
 camTilt=tiltGoal=Math.tan(42*Math.PI/180);
 zoomGoal=span=4.75;
 function makeAction(slot,index){
  const target=[0,replayRange];
  if(slot<0)return arenaBasicAction(hero,weapon,target,spec.moves,index);
  const skill=spec.skills[slot];
  const [release,dur]=EmberNet.castTicks(skill).map(n=>n*EmberNet.STEP);
  return {kind:'ability',skill,angle:0,release,dur,target,index:0,time:0,fired:false};
 }
 function reset(){
  art.reset(hero);gfTrails.clear();fx.length=0;playback.time=0;update();
 }
 function select(slot){
  const entries=slot<0?[0,1,2].map(i=>makeAction(-1,i)):[makeAction(slot,0)];
  let cursor=0;
  playback.sequence=entries.map(a=>{
   const length=a.skill?.shape==='leap'?a.release+.65:a.dur+(slot<0?.065:.32);
   const row={a,start:cursor,length};
   cursor+=length;
   return row;
  });
  playback.total=cursor;reset();
 }
 function update(){
  const row=playback.sequence.find(entry=>playback.time<entry.start+entry.length)||playback.sequence.at(-1);
  if(!row)return;
  const {a,start}=row,age=Math.max(0,playback.time-start),shape=a.skill?.shape;
  const airborne=shape==='leap';
  const motion=airborne?cl((age-a.release)/.37,0,1):0;
  hero.x=0;hero.y=airborne?replayRange*(1-(1-motion)**2):a.combo&&age>=a.release?.21:0;
  hero.hop=airborne?Math.sin(motion*Math.PI)*.94:0;
  hero.a=0;hero.blend=hero.run=0;
  action=age<=a.dur||(art.modern()&&airborne)?a:null;
  a.time=age;a.fired=age>=a.release;
  gfClock=playback.time;t=playback.time;
  camAngle=camGoal=playback.angle;
  fx.length=0;
  if(playback.vfx){
   const plans=EmberNet.attackPackets(spec,a.skill,{angle:0,dx:0,dy:1,index:a.index,tx:0,ty:replayRange},hero,
    {path:(_x,_y,_dx,_dy,length)=>length},newSkillColors);
   for(const plan of plans){
    const impactAge=age-a.release-plan.delay;
    if(impactAge<0||impactAge>.33)continue;
    fx.push({style:'arenaBurst',attackStyle:plan.style,shape:plan.type,tint:plan.tint,wid:great,
     x:plan.x,y:plan.y,r:plan.range||plan.radius,arc:plan.arc,angle:plan.angle,strikeIndex:plan.index,duration:.33,age:impactAge});
   }
  }
  dirty=true;
 }
 let last=performance.now();
 function tick(now){
  requestAnimationFrame(tick);
  const dt=Math.min(.10,(now-last)/1000);
  last=now;
  if(!playback.playing||!playback.sequence.length)return;
  playback.time+=dt*playback.rate;
  if(playback.time>=playback.total){
   if(playback.loop)reset();
   else{playback.time=playback.total;playback.playing=false;}
  }
  update();
 }
 function frame(){
  playback.playing=false;
  playback.time=Math.min(playback.total,playback.time+step);
  update();
 }
 function rotate(angle){playback.angle=angle;update();}
 let drag=null;
 cv.addEventListener('pointerdown',event=>{
  drag={id:event.pointerId,x:event.clientX,angle:playback.angle};
  cv.setPointerCapture(event.pointerId);
 });
 cv.addEventListener('pointermove',event=>{
  if(drag?.id===event.pointerId)rotate(drag.angle+(event.clientX-drag.x)*.013);
 });
 cv.addEventListener('lostpointercapture',()=>{drag=null;});
 globalThis.EmberGreatswordLab={select,reset,frame,rotate,
  play(){if(playback.time>=playback.total)reset();playback.playing=true;},
  pause(){playback.playing=false;},
  speed(value){playback.rate=value;},loop(value){playback.loop=value;},
  compare(original,vfx){playback.vfx=vfx;art.configure(original,vfx);art.reset(hero);gfTrails.clear();update();},
  read(){return {time:playback.time,total:playback.total,playing:playback.playing,angle:playback.angle};}
 };
 select(-1);requestAnimationFrame(tick);
})();
