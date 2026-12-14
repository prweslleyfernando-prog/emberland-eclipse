(function premiumWardrobe(){
 'use strict';

 const fields=['skin','back','body','trail','dance'];
 let current=look(),previous=null;
 function look(){
  const result=Object.fromEntries(fields.map(field=>[field,cosProfile[field]]));
  return {...result,colors:{...freeLook}};
 }
 function same(a,b){
  return fields.every(k=>a[k]===b[k])&&['skin','hair','cloth'].every(k=>a.colors[k]===b.colors[k]);
 }
 function previewing(){
  return cosPreview!==null&&cosPreview!==cosProfile.skin||cosBackPreview!==null&&cosBackPreview!==cosProfile.back;
 }
 function restore(){
  if(!previewing()&&!previous)return;
  if(previewing()){cosPreview=null;cosBackPreview=null;cosEmote=null;}
  else{
   for(const field of fields)cosProfile[field]=previous[field];
   Object.assign(freeLook,previous.colors);
   cosPreview=null;cosBackPreview=null;cosEmote=null;
   identitySaveLook();cosSave();cosWheelBuild();
  }
  cosMenuNote='';cosRenderPanel();cosWallet();dirty=true;
 }
 const oldSave=cosSave;
 cosSave=function(){
  const next=look();
  if(!same(current,next)){previous=current;current=next;}
  return oldSave();
 };
 const oldRender=cosRenderPanel;
 cosRenderPanel=function(){
  oldRender();
  if(cosTab!=='vestiario')return;
  const head=$('cosPanel').querySelector('.cosHead');
  if(!head)return;
  let button=$('cosRestoreLook');
  if(!button){
   const tools=document.createElement('div');tools.className='cosRestoreTools';
   button=document.createElement('button');button.id='cosRestoreLook';button.type='button';
   button.onclick=restore;
   tools.append(button,$('cosClose'));head.append(tools);
  }
  const active=previewing(),label=active?'Limpar prévia':'Restaurar visual anterior';
  if(button.dataset.label!==label){button.dataset.label=label;button.textContent=label;}
  button.disabled=!active&&!previous;
 };
 const oldPlay=playTick;
 playTick=function(dt){
  if(cosEmote&&['match','warmup'].includes(phaseBR)&&
   (heroMoveInput().strength>.035||action||channel||mechDash||holdingAttack||keys[' ']))cosEmote=null;
  oldPlay(dt);
  if(cosEmote&&['match','warmup'].includes(phaseBR)&&(action||channel||mechDash))cosEmote=null;
 };
 cosWallet();
})();
