(function(){
 'use strict';
 const T=EmberTeams;
 const circles=[],feedbackMarks=[];
 const layer=document.createElement('div');layer.id='teamAidLayer';$('overlay').append(layer);
 function aidMark(e,actor){
  if(!['heal','shield'].includes(e.kind)||distBR(e,arenaViewer())>24)return;
  if(feedbackMarks.length>=12)feedbackMarks.shift().node.remove();
  const node=document.createElement('span');node.className='teamAidMark '+e.kind;
  node.textContent=e.kind==='heal'?'✚ +'+EmberI18n.number(e.amount):'◇ '+EmberI18n.t('Proteção Divina');
  layer.append(node);feedbackMarks.push({node,actor,x:e.x,y:e.y,start:performance.now()});
 }
 function drawMarks(){
  const now=performance.now();
  for(let i=feedbackMarks.length-1;i>=0;i--){
   const mark=feedbackMarks[i],age=(now-mark.start)/1150;
   if(age>=1||!EmberOnline.active||!['match','spectate'].includes(phaseBR)){mark.node.remove();feedbackMarks.splice(i,1);continue;}
   const {x,y}=mark.actor&&!mark.actor.dead?mark.actor:mark;
   mark.node.hidden=!inRenderView(x,y,0,2);
   const [sx,sy]=proj(x,y,heightAt(x,y)+2.1+age*.62);
   mark.node.style.left=(sx/cv.width*100)+'%';mark.node.style.top=(sy/cv.height*100)+'%';
   mark.node.style.opacity=String(Math.min(1,(1-age)*3));
  }
 }
 const gold='#dab677',pale='#e8dcb5',light='#f8eec9',wood='#564756';
 function staff(w,grip,dir,right,forward,up){
  const shaft=norm(dir),side=norm(cross(shaft,Z)),a=len(side)>.2?side:right,b=norm(cross(a,shaft));
  const point=(v,x=0,y=0)=>add(add(add(grip,shaft,v),a,x),b,y);
  segment(point(-.63),point(.61),.077,.077,wood,a);
  segment(point(-.65),point(-.49),.106,.100,'#8b785f',a);
  for(const y of [-.17,.19,.57])segment(point(y-.034),point(y+.034),.103,.105,gold,a);
  const hub=point(.67),crest=point(1.08);
  for(const s of [-1,1]){
   const hinge=point(.78,s*.23),edge=point(1.00,s*.17);
   segment(hub,hinge,.072,.072,gold,b);
   segment(hinge,edge,.056,.056,pale,b);
   segment(edge,crest,.066,.066,gold,b);
   tip(edge,point(1.075,s*.235),.057,pale);
  }
  tip(point(.745),point(.96),.122,pale);
  tip(point(.95),point(.76),.122,light);
  if(phaseBR==='match')gfLight(point(.88),.15,'#f4dba6',.31);
 }
 function castPose(g,rig){
  if(rig.weapon?.id!==T.staffId||rig.action?.kind==='dive')return g;
  const a=rig.action;
  if(!a){
   g.arms[0]=[norm(mix(g.arms[0][0],[.32,.23,-.88],.32)),norm(mix(g.arms[0][1],[-.18,.64,.51],.43))];
   return g;
  }
  const p=cl(a.time/Math.max(.10,a.release),0,1);
  const weight=(a.fired?1-smooth((a.time-a.release)/Math.max(.10,a.dur-a.release)):smooth(p))*.85;
  const single=!a.skill,draw=single?[.18,.69,.23]:[.32,.44,.72];
  g.arms[0]=[norm(mix(g.arms[0][0],draw,weight)),norm(mix(g.arms[0][1],single?[-.17,.94,.24]:[-.28,.61,.79],weight))];
  g.arms[1]=[norm(mix(g.arms[1][0],[-.28,.38,-.34],weight*.7)),norm(mix(g.arms[1][1],[.23,.85,.33],weight*.7))];
  return g;
 }
 function crawl(g,s){
  const wave=.054*Math.sin((s.phase||0)*TAU);
  g.hz=.255+Math.abs(wave)*.23;g.side=X;g.up=norm([0,.78,.625]);g.forward=norm(cross(g.up,g.side));
  for(let i=0;i<2;i++){
   const d=i===0?1:-1,k=wave*d;
   g.legs[i]=[[d*.17,0,0],[d*.19,-.25,-.112],[d*.21,-.58+k,-.175],[d*.21,-.66+k,-.18]];
   g.arms[i]=[norm([d*.22,.57+k,-.82]),norm([-d*.16,.92+k,-.20])];
  }
  return g;
 }
 function isDown(a){return !!a.netDown;}
 function ward(a,z){
  if(!a.netShield||!inRenderView(a.x,a.y,.4,1))return;
  ring(a.x,a.y,.72,'#f0cb7e',.095,.055);
  const hue='#e8bd79';
  const ribs=(globalThis.EmberPresentation?.quality.effects??1)<.65?3:6;
  for(let i=0;i<ribs;i++){
   const ang=TAU*i/ribs,k=Math.sin(ang),m=Math.cos(ang);
   segment([a.x+k*.63,a.y+m*.63,z+.37],[a.x+k*.88,a.y+m*.88,z+1.16],.034,.022,hue);
   segment([a.x+k*.88,a.y+m*.88,z+1.16],[a.x+k*.54,a.y+m*.54,z+1.70],.033,.021,hue);
  }
  gfLight([a.x,a.y,z+1.0],.46,'#ffe4b3',.20);
 }
 function pulseImpact(e){
  pushFX('spellAura',e.x,e.y,.38,.24,0,{style2:'heal'});
 }
 function feedback(e,actor){
  aidMark(e,actor);
  if(e.kind==='circle'){
   if(circles.length>=8)circles.shift();
   circles.push({x:e.x,y:e.y,r:e.r,end:e.until});
   if(distBR(e,arenaViewer())<10){toneS(322,459,.22,.037,'sine');toneS(585,697,.25,.032,'triangle',.09);}
  }else{
   if(distBR(e,arenaViewer())<13){pushFX('spellAura',e.x,e.y,.65,.48,0,{style2:'heal'});
    if(e.kind==='shield'||e.type==='revived')toneS(371,607,.23,.047,'triangle');}
   if(e.type==='revived'&&e.actor===EmberOnline.id)showToast(EmberI18n.t('Você foi reanimado'));
  }
 }
 const original=drawEncounters;
 drawEncounters=function(){
  original();drawMarks();
  if(!EmberOnline.active){circles.length=0;return;}
  const at=EmberTeamsClient.viewTick;
  for(let i=circles.length-1;i>=0;i--){
   const e=circles[i];if(e.end<=at){circles.splice(i,1);continue;}
   if(!inRenderView(e.x,e.y,e.r,1))continue;
   ring(e.x,e.y,e.r,'#e3ce89',.13,.075);
   ring(e.x,e.y,e.r*.88,'#83cbb0',.05,.081);
   const pulse=(at%(EmberNet.HZ*.85))/(EmberNet.HZ*.85);
   ring(e.x,e.y,e.r*(.18+pulse*.62),'#aadbaf',.075*(1-pulse)+.018,.10);
   for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]){
    const x=e.x+dx*e.r*.91,y=e.y+dy*e.r*.91,h=heightAt(x,y);
    tip([x,y,h+.04],[x,y,h+.36],.095,'#f4dc95');
   }
   const amp=(e.end-at)/EmberNet.HZ;
   gfLight([e.x,e.y,heightAt(e.x,e.y)+.17],.84,'#ead9ad',Math.min(.21,amp*.10));
  }
 };
 const soundBefore=sound;
 sound=function(kind,style){
  if(['lightPulse','lightHeal','lightCircle','lightWard'].includes(style)){
   toneS(kind==='prepare'?260:550,kind==='prepare'?405:778,.115,.041,'sine');
   if(kind!=='prepare')toneS(731,1073,.16,.028,'triangle',.037);
   return;
  }
  soundBefore(kind,style);
 };
 window.EmberTeamArt=Object.freeze({staff,castPose,crawl,isDown,ward,feedback,pulseImpact});
})();
