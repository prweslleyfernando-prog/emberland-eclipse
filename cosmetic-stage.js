(function cosmeticStage(){
 'use strict';
 if(!new URLSearchParams(location.search).has('cosmetic-stage')||!globalThis.EmberGreatswordLab)return;
 const animation=EmberGreatswordLab;
 const options={skin:EmberIdentity.evolution[0].id,back:'angel',motion:'idle'};
 globalThis.EmberCosmeticStage={
  get skin(){return options.skin;},
  get back(){return options.back;},
  setSkin(value){if(value==='base'||EmberIdentity.byId.has(value)){options.skin=value;dirty=true;}},
  setBack(value){options.back=EmberIdentity.back(value);dirty=true;},
  camera(value){animation.rotate(value);},
  select(value){
   options.motion=value;
   if(value==='idle'||value==='run')animation.pause();
   else{animation.select(Number(value));animation.play();}
  }
 };
 let last=performance.now();
 function frame(now){
  requestAnimationFrame(frame);
  if(now-last<28)return;
  const dt=Math.min(.10,(now-last)/1000);last=now;
  if(options.motion!=='idle'&&options.motion!=='run')return;
  const running=options.motion==='run';
  action=null;hero.x=hero.y=0;hero.hop=0;hero.a=0;
  hero.blend=hero.run=running?1:0;
  hero.phase=(hero.phase+dt*(running?2.65:.72))%1;
  t+=dt;dirty=true;
 }
 requestAnimationFrame(frame);
})();
