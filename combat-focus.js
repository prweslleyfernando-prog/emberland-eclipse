(function combatFocus(){
 'use strict';
 const key='emberland-combat-focus-v1';
 let enabled=false,target=null,visible=false,lastSeen=0,nextCheck=0,tap=null;
 const shiftKeys=new Set();
 try{enabled=localStorage.getItem(key)==='on';}catch{}
 const labels={
  pt:['Modo Foco (Solo)','Clique ou toque num rival. TAB alterna. No celular, toque de novo para cancelar. Shift ou arraste mantém a mira manual.'],
  en:['Focus Mode (Solo)','Click or tap a rival. Tab cycles targets. On mobile, tap again to clear. Hold Shift or drag to aim manually.'],
  es:['Modo Foco (Solo)','Pulsa sobre un rival. Tab cambia de objetivo. En el móvil, vuelve a pulsar para cancelar. Mantén Shift o arrastra para apuntar manualmente.']
 };
 const label=document.createElement('label'),toggle=document.createElement('input'),caption=document.createElement('span');
 const hintText=document.createElement('small');
 hintText.id='combatFocusHint';hintText.hidden=!enabled;
 toggle.setAttribute('aria-describedby',hintText.id);
 label.className='focusSetting';toggle.type='checkbox';toggle.checked=enabled;label.append(toggle,caption);
 ds.querySelector('.obstacleSetting').before(label,hintText);
 function localize(){
  const [title,hint]=labels[document.documentElement.lang.slice(0,2)]||labels.en;
  caption.textContent=' '+title;label.title=hint;hintText.textContent=hint;
 }
 localize();
 new MutationObserver(localize).observe(document.documentElement,{attributeFilter:['lang']});
 toggle.onchange=()=>{enabled=toggle.checked;hintText.hidden=!enabled;clear();try{localStorage.setItem(key,enabled?'on':'off');}catch{}};
 const marker=document.createElement('div');
 marker.hidden=true;marker.setAttribute('aria-hidden','true');
 marker.style.cssText='position:absolute;left:0;top:0;width:10px;height:10px;border:2px solid #f0cc87;border-left:0;border-top:0;z-index:2;pointer-events:none;filter:drop-shadow(0 1px 2px #111)';
 cv.parentElement.append(marker);
 function active(){return enabled&&phaseBR==='match'&&!heroOut&&!paused&&!globalThis.EmberOnline?.active&&!gameInputBlocked()&&$('mapModal').hidden;}
 function valid(actor){
  return actor?.bot&&bots.includes(actor)&&rivalAlive(actor)&&!(actor.veilUntil>t)&&globalThis.EmberBlessingUI?.visible(actor,hero)!==false&&distBR(actor,hero)<=16&&
   inRenderView(actor.x,actor.y,heightAt(actor.x,actor.y)+1.8)&&rivalLineClear(hero.x,hero.y,actor.x,actor.y);
 }
 function screenBody(actor){
  const z=heightAt(actor.x,actor.y)+(actor.hop||0);
  const top=proj(actor.x,actor.y,z+1.80),bottom=proj(actor.x,actor.y,z+.20);
  const x=(top[0]+bottom[0])/2,y=(top[1]+bottom[1])/2;
  return {top,bottom,onScreen:x>=0&&x<cv.width&&y>=0&&y<cv.height};
 }
 function clear(){target=null;visible=false;marker.hidden=true;tap=null;}
 function lock(actor){target=actor;visible=true;lastSeen=performance.now();nextCheck=0;}
 function fromPointer(e){
  const r=cv.getBoundingClientRect();
  if(!r.width||!r.height)return null;
  const sx=r.width/cv.width,sy=r.height/cv.height;
  const x=e.clientX-r.left,y=e.clientY-r.top;
  const radius=Math.max(e.pointerType==='touch'?26:18,.46*r.height/span);
  let best=null,bestDistance=radius;
  for(const actor of bots){
   if(!actor.bot||distBR(actor,hero)>16)continue;
   const {top,bottom,onScreen}=screenBody(actor);
   if(!onScreen)continue;
   const ax=top[0]*sx,ay=top[1]*sy,dx=bottom[0]*sx-ax,dy=bottom[1]*sy-ay;
   const along=cl(((x-ax)*dx+(y-ay)*dy)/Math.max(1,dx*dx+dy*dy),0,1);
   const d=Math.hypot(x-ax-along*dx,y-ay-along*dy);
   if(d<bestDistance&&valid(actor)){best=actor;bestDistance=d;}
  }
  return best;
 }
 function click(e){
  if(!active()||e.shiftKey)return false;
  const actor=fromPointer(e);
  if(!actor||actor===target)return false;
  lock(actor);return true;
 }
 function touch(e){
  if(!active())return;
  if(e.type==='pointerdown'&&!tap&&!touchAim){
   tap={id:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now()};
  }
  if(tap?.id!==e.pointerId)return;
  if(e.type==='pointercancel'||e.type==='lostpointercapture'||Math.hypot(tap.x-e.clientX,tap.y-e.clientY)>6){tap=null;return;}
  if(e.type==='pointerup'){
   if(performance.now()-tap.time<330&&!touchAim){
    const actor=fromPointer(e);
    if(actor&&actor!==target)lock(actor);else clear();
   }
   tap=null;
  }
 }
 const directional=new Set(['cone','cross','stream','shot','parry','thrust']);
 function assist(point,skill,manual=false){
  if(manual||!point||!target||!active()||!valid(target))return point;
  if(skill&&(skill.mode!=='direction'||!directional.has(skill.shape)))return point;
  const w=WEAPONS[wid],spec=COMBAT.weapons[wid],move=spec?.moves?.[t<comboUntil?(comboIndex+1)%spec.moves.length:0];
  const range=skill?.range||(spec?.shot?w.range:move?.[4]||w.range);
  const dx=target.x-hero.x,dy=target.y-hero.y,d=Math.hypot(dx,dy);
  if(d>range||d<.01)return point;
  return [target.x,target.y];
 }
 window.addEventListener('keydown',e=>{
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')shiftKeys.add(e.code);
  if(e.key!=='Tab'||!active()||e.repeat||activeTextField()||document.querySelector('dialog[open]'))return;
  const candidates=bots.filter(actor=>valid(actor)&&screenBody(actor).onScreen).sort((a,b)=>a.id-b.id);
  if(!candidates.length){clear();return;}
  e.preventDefault();
  const i=candidates.indexOf(target);
  if(i<0){lock(candidates.reduce((a,b)=>distBR(a,hero)<=distBR(b,hero)?a:b));return;}
  lock(candidates[(i+(e.shiftKey?-1:1)+candidates.length)%candidates.length]);
 });
 window.addEventListener('keyup',e=>shiftKeys.delete(e.code));
 window.addEventListener('blur',()=>shiftKeys.clear());
 const draw=drawCombat;
 drawCombat=function(){
  draw();
  if(!active()||!target||!rivalAlive(target)){if(target)clear();return;}
  const now=performance.now();
  if(now>=nextCheck){
   visible=valid(target);nextCheck=now+80;
   if(visible)lastSeen=now;else if(now-lastSeen>550){clear();return;}
  }
  const show=visible&&!(target.veilUntil>t)&&globalThis.EmberBlessingUI?.visible(target,hero)!==false;
  marker.hidden=!show;
  if(show){
   const p=proj(target.x,target.y,heightAt(target.x,target.y)+1.98+(target.hop||0));
   marker.style.transform='translate('+Math.round(p[0]*cv.clientWidth/cv.width-5)+'px,'+Math.round(p[1]*cv.clientHeight/cv.height-5)+'px) rotate(45deg)';
  }
 };
 window.EmberFocus={clear,click,touch,assist,manual:()=>shiftKeys.size>0};
})();
