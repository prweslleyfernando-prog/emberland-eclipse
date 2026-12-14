(function(){
 'use strict';

 const E=EmberEquipment,F=EmberForge,tr=EmberI18n.t;
 const fmt=n=>EmberI18n.number(Math.round(n*1000)/10)+'%';
 const get=slot=>({weapon:equipped,armor,helmet:hero.helmet,boots:hero.boots})[slot];
 const paths={
  weapon:'M4 20l4-4m-1-3 4 4M8 14 19 3l2 2L10 16',
  helmet:'M4 18v-5a8 8 0 1 1 16 0v5h-6v-5h-4v5z',
  armor:'M4 7l5-3 3 3 3-3 5 3-3 5v8H7v-8z',
  boots:'M7 3h8v8l5 3v5H4v-4l3-3z M4 17h16'
 };
 const icon=slot=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[slot]+'"/></svg>';
 function attributes(item,healerHelmet=hero.helmet){
  if(item.kind==='weapon'){
   const lines=[tr('Dano básico')+' '+EmberI18n.number(COMBAT.weaponDamageUnits(item)/1000)];
   if(item.id===EmberTeams.staffId){
    const p=EmberTeams.support,heal=E.heal(F.benefit(item,'heal'),healerHelmet);
    lines.push(tr('Cura direta')+' '+EmberI18n.number(p.heal*heal),tr('Cura por pulso')+' '+EmberI18n.number(p.circleHeal*heal),
     tr('Escudo')+' '+EmberI18n.number(p.shield*F.benefit(item,'shield')));
   }
   return lines.join(' · ');
  }
  if(item.kind==='armor')return tr('Proteção')+' '+fmt(COMBAT.defense(item))+' · '+tr(COMBAT.armor[item.id].skill.name);
  const spec=E.spec(item);
  if(item.kind==='boots'&&spec?.trait==='volcanic')return tr('Resistência vulcânica');
  const lines=item.kind==='helmet'?[tr('Proteção')+' '+fmt(COMBAT.helmetDefense(item))]:[];
  if(spec?.trait&&spec.trait!=='guard')lines.push(tr(E.traits[spec.trait])+' '+fmt(E.trait(item,spec.trait)));
  return lines.join(' · ');
 }
 function set(slot,item){
  if(slot==='weapon'){
   equipped=item;wid=item?.id??bare;weaponRank=item?.rank??0;weaponVisible=!!item;loadSkills();
  }else if(slot==='armor'){
   armor=item;freeBare();
   if(item){Object.keys(outfit).forEach(k=>outfit[k]=ARM[item.id].out);outfit.head=-1;}
   loadSkills();
  }else hero[slot]=item;
  dirty=true;
 }
 const contextual=$('dropHelmet'),box=document.createElement('aside');
 box.id='equipmentContext';box.hidden=true;box.setAttribute('aria-label','Equipamentos');
 contextual.after(box);contextual.title='Equipamentos';contextual.setAttribute('aria-label','Equipamentos');
 contextual.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h7v7H3z M14 4h7v7h-7z M3 15h7v6H3z M14 15h7v6h-7z"/></svg>';
 let key='';
 function close(){if(box.hidden)return false;box.hidden=true;key='';return true;}
 function drop(slot){
  const item=get(slot);
  if(!item||!canInteractLoot()||hero.netDown||(EmberOnline.active?EmberTeamsClient.own?.forge?.job:hero.forge?.job))return;
  if(EmberOnline.active){EmberTeamsClient.send({type:'dropGear',slot});close();return;}
  const x=hero.x+arenaPath(hero.x,hero.y,1,0,.72,.22);
  addCache(x,hero.y,'drop',F.drop(item)).blockedPickupUntil=t+.8;
  F.changed(hero.forge,slot);set(slot,null);close();updateHud();
 }
 function refresh(){
  const show=phaseBR==='match'&&!heroOut&&F.slots.some(slot=>get(slot));
  contextual.hidden=!show;
  if(!show||gameInputBlocked()||heroMoveInput().strength>.06||action){close();return;}
  if(box.hidden)return;
  const next=F.slots.map(slot=>{const i=get(slot);return [i?.forgeId,i?.enhance].join('/');}).join('|');
  if(next===key)return;key=next;box.replaceChildren();
  for(const slot of F.slots){
   const item=get(slot);if(!item)continue;
   const button=document.createElement('button');button.type='button';
   button.innerHTML=icon(slot);
   const label=document.createElement('span');label.textContent=tr('Descartar')+' '+tr(E.labels[slot]).toLocaleLowerCase();
   button.title=tr(itemName(item));button.append(label);button.onclick=()=>drop(slot);box.append(button);
  }
 }
 contextual.onclick=()=>{if(!close()){globalThis.EmberForgeUI?.close();box.hidden=false;refresh();}};
 const old=updateCombatHud;
 updateCombatHud=function(){old();refresh();};
 window.EmberEquipmentUI=Object.freeze({get,set,close,icon,attributes});
})();

