(function characterStage(){
 'use strict';
 if(window===window.parent||!location.search.includes('character-stage'))return;
 const opts=window.parent.characterOptions;
 const studio=!opts.solo;
 window.EmberCharacterStudy={get preview(){return studio;},current(){
  if(globalThis.EmberOnline?.active)return null;
  return (studio||phaseBR==='match'||phaseBR==='spectate')&&characterRenderers[opts.style];
 }};
 if(!studio){
  const draw=drawHumanoid;
  drawHumanoid=function(x,y,ang,g,rig){
   if(rig.actor===hero&&!rig.npc&&!globalThis.EmberOnline?.active)rig={...rig,body:opts.body};
   return draw(x,y,ang,g,rig);
  };
  $('freeWait').hidden=true;
  startMatch();return;
 }
 const actors=Array.from({length:24},(_,i)=>({id:87000+i,phase:0,run:0,blend:0,netProfile:{skin:'base'},hop:0}));
 const weapons={sword:oneHanded,axe:heavyAxe,great,bow:longbow,staff:meteorStaff,daggers};
 phaseBR='greatsword-stage';paused=true;heroOut=true;
 document.body.classList.remove('lobby-menu');
 for(const id of ['eclipseLobby','overlay','deviceSettingsBtn','mobileControls','freeWait','freeWaitFooter','brEnd','mapModal','languageWelcome']){
  const e=$(id);if(e)e.hidden=true;
 }
 heightAt=()=>0;meteorCameraCenter=()=>[0,0,opts.count===1?.94:.77];
 drawEncounters=()=>{};
 let seconds=0,lastFrame=performance.now(),submitted=0;
 const gear={head:-1,torso:0,legs:0,boots:0,gloves:-1,cape:-1};
 function drawActor(actor,i){
  const w=WEAPONS[weapons[opts.weapon]],spec=COMBAT.weapons[w.id];
  const cols=opts.count===1?1:opts.count===12?4:6,rows=Math.ceil(opts.count/cols);
  const x=(i%cols-(cols-1)/2)*1.62,y=(Math.floor(i/cols)-(rows-1)/2)*1.67;
  const time=seconds+i*.074,move=opts.motion;
  actor.phase=(time*(move==='run'?2.2:1.4))%1;actor.blend=Number(move==='walk'||move==='run');actor.run=Number(move==='run');
  actor.x=x;actor.y=y;actor.a=0;actor.netProfile.back=opts.back;
  let a=null,poseOverride,angle=0,hop=0;
  if(move==='dodge')a={kind:'dive',dur:.5,time:time%1.55,fired:true};
  if(move==='attack'||move.startsWith('skill')){
   const basic=move==='attack',slot=basic?0:Number(move.slice(-1));
   const durations=[0,.64,.61,1.39];
   const local=time%(basic?1.75:Math.max(1.65,durations[slot]+.3));
   if(basic){
    let age=local;
    for(let j=0;j<(spec.moves?.length||1);j++){
     const candidate=arenaBasicAction(actor,w,[x,y+2],spec.moves,j);
     if(age<candidate.dur){a=candidate;a.time=age;break;}
     age-=candidate.dur;
    }
   }else{
    const skill=spec.skills[slot-1];
    if(skill){const [wind,dur]=EmberNet.castTicks(skill);
     if(local<dur/20)a={kind:'ability',skill,index:0,angle:0,target:[x,y+2],time:local,dur:dur/20,release:wind/20};
    }
   }
   if(a)a.fired=a.time>=a.release;
   if(w.id===oneHanded){
    const sample=characterSwordPose(slot,local,opts.body);
    poseOverride=sample.g;actor.y+=sample.origin[1];
   }
   if(w.id===great&&slot===2)hop=.94*Math.sin(Math.PI*cl((local-.25)/.40,0,1));
  }
  if(a?.kind==='dive'&&a.time>a.dur)a=null;
  actor.hop=hop;
  const g=poseOverride||humanoidPose(actor,w,a,false,true);
  drawHumanoid(actor.x,actor.y,angle,g,{actor,npc:false,body:opts.body,look:gear,skin:'#d3a281',hair:'#513832',profile:0,
   weapon:w,action:a,visible:true,sheathed:false,rank:0,compact:false,channel:null});
 }
 drawCombat=function(){
  const base=verts.length;
  for(let i=0;i<opts.count;i++)drawActor(actors[i],i);
  submitted=(verts.length-base)/18;
 };
 EmberPresentation.setDiagnostics(true);
 let lastConfiguration='';
 function tick(now){
  const dt=Math.min(.08,(now-lastFrame)/1000);lastFrame=now;
  if(opts.play)seconds+=dt;
  t=gfClock=seconds;
  camAngle=camGoal=opts.angle*Math.PI/180;camTilt=tiltGoal=Math.tan((opts.count===1?19:39)*Math.PI/180);
  const widthRatio=cv.height/Math.max(1,cv.width);
  const configuration=[opts.style,opts.count,opts.weapon,opts.back,opts.body,opts.motion,opts.zoom].join('/');
  if(configuration!==lastConfiguration){
   EmberPresentation.setDiagnostics(false);EmberPresentation.setDiagnostics(true);
   lastConfiguration=configuration;
  }
  span=zoomGoal=Math.max(opts.count===1?2.65:opts.count===12?6.6:8.45,(opts.count===1?2.5:opts.count===12?9:13)*widthRatio)/opts.zoom;
  dirty=true;requestAnimationFrame(tick);
 }
 window.CharacterMetrics=()=>({...EmberPresentation.snapshot(),mesh:submitted,renderer:gl?'WebGL':'Canvas 2D'});
 requestAnimationFrame(tick);
})();
