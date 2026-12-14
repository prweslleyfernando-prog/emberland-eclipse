(function(){
 'use strict';
 const glyphs={
  helmet:'M4 16v-3a8 8 0 0 1 16 0v5h-6v-5m-3 0H4m5 3v4H4v-4 M14 18l3 3 3-3',
  eye:'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  gear:'m10 3-1 3-3 1-3-.1 1 3-1 2 1 2-1 3 3 .1 3 1 1 3h4l1-3 3-1 3-.1-1-3 1-2-1-2 1-3-3 .1-3-1-1-3z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  expression:'M5 3h14l2 5-2 9-7 4-7-4-2-9z M7 9l3 1m7-1-3 1m-6 4c2 2 6 2 8 0',
  chest:'M3 10h18v9H3z M3 10l2-5h14l2 5 M10 10h4v5h-4z',
  crown:'m3 6 5 4 4-7 4 7 5-4-3 13H6z M7 16h10',
  defeat:'m12 2 8 4v8l-8 8-8-8V6z M11 6l3 5-3 2 2 5',
  arc:'M3 17c9 1 12-4 13-11 4 4 4 9 1 12-3 3-7 3-12 1z M3 10l6-4m1 13 10-6',
  heal:'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z',
  shot:'M3 18 19 4m-6 0h6v6 M4 12l3-3m1 11 3-3',
  arrows:'M4 4 8 14m-4-3 4 3 2-5M11 3l3 12m-4-3 4 3 2-5m2-5 3 11m-4-3 4 3 2-5M4 20h16',
  spin:'M20 9a8.5 8.5 0 0 0-15-4L3 9m0-5v5h5m-4 6a8.5 8.5 0 0 0 15 4l2-4m0 5v-5h-5',
  tornado:'M3 6c1-3 15-4 18 0 2 3-17 4-16 8 1 2 12 2 11 4-1 1-5 1-7 3',
  scythe:'M7 21 16 5m-7 2 7-3 6 4-6-.8-4 2.8m-8 2 2-2',
  cross:'M4 4l15 15m-5-2 3-3m3-10L5 19m2-5 3 3',
  step:'M3 18h6m-3-5h7m-2 7L21 7m-5 0h5v5',
  area:'M12 3v4m0 10v4M3 12h4m10 0h4 M6 12a6 6 0 1 0 12 0 6 6 0 0 0-12 0z M12 10v4m-2-2h4',
  meteor:'m4 3 11 10m-11-5 6 6m1-10 7 8 M14 12l5 1 2 5-4 3-5-3z',
  shield:'M12 3l8 3v6c0 4-8 9-8 9s-8-5-8-9V6z M12 7v9m-3-5h6',
  leap:'M3 14c3-10 10-11 15-5m-4-1h5v5M12 19h9M3 19h3',
  sprint:'M3 8h8m-5 4h10m-7 4h9m-3-9 6 5-6 5',
  chain:'m10 7 4-4 5 1 1 5-4 4m-2 4-4 4-5-1-1-5 4-4m0 3 8-8',
  frost:'M12 2v20M3.4 7l17.2 10m0-10L3.4 17M8 5l4 3 4-3m-8 14 4-3 4 3',
  flame:'M12 3c2 4 3 6 2 9l4-3c2 3 3 6 1 9-3 4-10 4-13 0-3-4 1-8 4-10 0 3 1 4 2 3z',
  trap:'M4 7l3 7 4-7 2 8 4-8 3 7M4 17h16M12 17v4',
  veil:'M4 18h16m-12-3c0-6 3-9 7-12 3 2 3 5-1 9m-7 0 2-2m9 4 2-2',
  dance:'M11 3a2 2 0 1 0 .1 4m-6 7 5-4 5 1 5-4m-9 3 2 6-5 5m5-5 6 4'
 };
 function svg(name,cls=''){
  return '<svg class="'+cls+'" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyphs[name]+'"/></svg>';
 }
 const art={
  arc:['crescent','execute','cleave','heavy'],
  scythe:['reapingCut'],spin:['spin','reapingSpin','whirlwind','rollingSpin'],cross:['crosscut'],step:['steelStep'],
  arrows:['arrows'],tornado:['tornado'],
  shot:['bow','pierce','beam','arcaneDart','fireball','lightPulse'],
  area:['arcaneNova','eclipseBurst','quake','seismic','impact','lightCircle'],
  meteor:['meteor','explosive'],
  frost:['ice','roots'],
  flame:['flameStream','burn'],
  shield:['parry','shieldBash','fortify','shield','holyshield','lightWard'],
  heal:['lightHeal'],
  sprint:['charge','blink','arcaneTeleport','agileDash'],
  leap:['leap','leapSmash','leapTrap'],
  chain:['chainPull','pull'],
  trap:['trap'],
  veil:['stealth','veil']
 };
 const byStyle=new Map(Object.entries(art).flatMap(([icon,styles])=>styles.map(style=>[style,icon])));
 function skill(s){
  if(s.style==='locked')return iconBR(s.style);
  const icon=byStyle.get(s.style)||({ground:'area',self:'shield',dir:'arc',line:'shot'}[s.mode])||'arc';
  return svg(icon,'viSkillIcon');
 }

 const replaceIcon=(id,name)=>{const el=$(id);if(el)el.innerHTML=svg(name);};
 $('brWitness').firstElementChild.innerHTML=svg('eye');
 replaceIcon('chestProgress','chest');
 $('cosQuick').childNodes[0].replaceWith(document.createRange().createContextualFragment(svg('expression')));
 dsBtn.querySelector('.settingsIcon').innerHTML=svg('gear');
 const equippedStrip=document.createElement('div');
 equippedStrip.className='vi-equipped';
 equippedStrip.innerHTML='<span id="viSkin"></span><span id="viBack"></span>';
 $('eclipseLobby').append(equippedStrip);
 const player=document.createElement('div');
 player.id='viPlayer';player.innerHTML='<span id="viWeaponIcon" aria-hidden="true"></span><div><b id="viNickname" data-i18n-ignore></b><small id="viWeaponName"></small></div>';
 $('overlay').prepend(player);
 const waitMark=document.createElement('span');
 waitMark.className='viLoadMark';waitMark.setAttribute('aria-hidden','true');
 $('waitCount').before(waitMark);

 const settings=ds.querySelector('article'),header=settings.querySelector('.settingsHeading');
 const body=document.createElement('div'),navigation=document.createElement('div'),sections=document.createElement('div'),footer=document.createElement('div');
 body.className='viSettingsBody';navigation.className='viSettingsNav';sections.className='viSettingsSections';footer.className='viSettingsFooter';
 navigation.setAttribute('role','tablist');navigation.setAttribute('aria-label','Configurações');body.append(navigation,sections);
 const move=(container,nodes)=>{for(const element of nodes)if(element)container.append(element);};
 const control=(id)=>[settings.querySelector('label[for="'+id+'"]'),$(id)];
 const tabs=[
  ['graphics','Gráficos',[$('graphicsSettings'),settings.querySelector('.obstacleSetting')]],
  ['sound','Áudio',[...control('deviceVolume'),$('deviceMute')]],
  ['controls','Controles',[...control('deviceMode'),settings.querySelector('.focusSetting'),$('combatFocusHint'),settings.querySelector('.trainingSettings'),settings.querySelector('p')]],
  ['interface','Interface',[$('touchEditorOpen')]],
  ['language','Idioma',[settings.querySelector('.languageSetting')]],
  ['performance','Desempenho',[settings.querySelector('.quickStatsSettings'),settings.querySelector('.netDiagnosticsSetting'),$('netDiagnosticsExport')]]
 ];
 const pairs=[];
 function changeTab(index,focus=false){
  pairs.forEach(([button,panel],i)=>{const selected=index===i;panel.hidden=!selected;button.tabIndex=selected?0:-1;button.setAttribute('aria-selected',String(selected));});
  sections.scrollTop=0;if(focus)pairs[index][0].focus();
 }
 for(const [key,label,nodes] of tabs){
  const button=document.createElement('button'),panel=document.createElement('section'),index=pairs.length;
  button.type='button';button.id='vi-tab-'+key;button.textContent=label;button.setAttribute('role','tab');
  panel.id='vi-settings-'+key;panel.className='viSettingPanel';panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',button.id);
  button.setAttribute('aria-controls',panel.id);button.onclick=()=>changeTab(index);
  button.onkeydown=e=>{
   const next=({ArrowRight:index+1,ArrowDown:index+1,ArrowLeft:index-1,ArrowUp:index-1,Home:0,End:pairs.length-1})[e.key];
   if(next===undefined)return;
   e.preventDefault();changeTab((next+pairs.length)%pairs.length,true);
  };
  navigation.append(button);sections.append(panel);pairs.push([button,panel]);move(panel,nodes);
 }
 const discard=$('dropHelmet');
 discard.innerHTML=svg('helmet');discard.title='Descartar capacete';discard.setAttribute('aria-label','Descartar capacete');
 player.append(discard);
 move(footer,[$('deviceLeave'),$('deviceClose')]);
 for(const node of [...settings.children])if(node!==header){
  const text=node.textContent.toLowerCase();
  const target=text.includes('hud')?3:text.includes('diagnóstic')||text.includes('diagnostic')?5:2;
  pairs[target][1].append(node);
 }
 settings.append(body,footer);$('graphicsSettings').open=true;changeTab(0);

 function syncCosmetics(){
  if(phaseBR!=='lobby')return;
  const skin=cosActiveSkin(),id=cosActiveBack(),back=EmberIdentity.backById.get(id);
  const skinText=EmberI18n.t(skin.name),backText=back?EmberI18n.t(back.name):'';
  const s=$('viSkin'),b=$('viBack');
  if(s.textContent!==skinText)s.textContent=skinText;
  if(b.textContent!==backText)b.textContent=backText;
  b.hidden=!backText;
 }
 const oldWardrobe=refreshWardrobe;
 refreshWardrobe=function(panel,shop){
  oldWardrobe(panel,shop);
  for(const row of panel.querySelectorAll('.cosItem')){
   const data=row.querySelector('.cosPreview')?.dataset;
   if(data)row.classList.toggle('equipped',data.preview===cosProfile.skin||data.previewBack===cosProfile.back||
     data.trail===cosProfile.trail||data.dance===cosProfile.dance);
  }
  syncCosmetics();
 };
 const oldWallet=cosWallet;
 cosWallet=function(){oldWallet();syncCosmetics();};
 const oldTab=cosOpenTab;
 cosOpenTab=function(tab){
  oldTab(tab);syncCosmetics();
  for(const button of document.querySelectorAll('#menuTabs .menuTab'))button.setAttribute('aria-pressed',String(button.dataset.tab===tab));
 };
 function syncWeapon(){
  const id=equipped?.id??bare,icon=$('viWeaponIcon'),name=$('viWeaponName'),nick=$('viNickname');
  if(icon.dataset.weapon!==String(id)){
   icon.dataset.weapon=String(id);icon.innerHTML=EmberWeaponIcons.forId(id)||iconBR('fist');
  }
  const text=EmberI18n.t(WEAPONS[id]?.name||'Punhos')+(equipped?' · '+EmberI18n.t(EmberForge.rarities[equipped.rank])+' +'+EmberForge.effective(equipped):'');
  if(name.textContent!==text)name.textContent=text;
  const nickname=$('profileNickname').textContent;
  if(nick.textContent!==nickname)nick.textContent=nickname;
  const rarity=equipped&&RCOL[equipped.rank]||'';
  if(player.dataset.rarity!==rarity){player.dataset.rarity=rarity;player.style.setProperty('--vi-weapon-rim',rarity);}
  player.hidden=phaseBR!=='match';
  $('dropHelmet').hidden=phaseBR!=='match'||!(equipped||hero.helmet||armor||hero.boots);
 }
 const oldStageCenter=meteorCameraCenter;
 meteorCameraCenter=function(){
  const center=oldStageCenter();
  if(phaseBR!=='lobby'||cosTab==='jogar')return center;
  return add(center,camera().right,-span*cv.width/Math.max(1,cv.height)*.16);
 };
 const oldHud=updateCombatHud;
 updateCombatHud=function(){
  oldHud();
  if(phaseBR!=='match'&&phaseBR!=='warmup'&&phaseBR!=='spectate')return;
  syncWeapon();
  const skills=currentClass().skills,cast=skills.indexOf(action?.skill||channel?.skill);
  for(let i=0;i<4;i++){
   const s=skills[i],button=$('skills').children[i],touch=touchBtns[i];
   if(!s||!button)continue;
   const state=cast===i?'casting':aim===i||touchAim?.i===i?'aiming':cooldowns[i]>.05?'cooldown':
    s.style==='locked'||resource<s.cost?'unavailable':'ready';
   if(button.dataset.phase!==state)button.dataset.phase=state;
   if(touch&&touch.dataset.phase!==state)touch.dataset.phase=state;
  }
 };
 const resultTitle=$('resultTitle'),resultGlyph=document.createElement('span'),resultHead=document.createElement('div');
 resultHead.className='viResultHead';resultGlyph.className='viResultGlyph';
 resultTitle.before(resultHead);resultHead.append(resultGlyph,resultTitle);
 const oldEnd=endMatch;
 endMatch=function(won,eliminator){
  if(matchEnded)return;
  oldEnd(won,eliminator);
  $('brEnd').dataset.outcome=won?'victory':'defeat';
  resultGlyph.innerHTML=svg(won?'crown':'defeat','viResultGlyph');
  if(!won){toneS(183,147,.25,.05,'triangle');toneS(122,93,.37,.052,'sine',.09);}
 };
 const interactive='#menuTopbar button,#menuTopbar summary,#menuBottomRight button,#menuBottomRight label,#lobbyContent button,#cosPanel button,#deviceSettings button,#profileDialog button,#freeWait button,#freeWaitFooter button,#brEnd button,#victoryContinue,#hudTools button';
 let lastHover=-Infinity,lastClick=-Infinity;
 const controlTarget=e=>e.target instanceof Element?e.target.closest(interactive):null;
 document.addEventListener('pointerover',e=>{
  if(e.pointerType!=='mouse')return;
  const control=controlTarget(e),now=performance.now();
  if(!control||control.disabled||control.contains(e.relatedTarget)||now-lastHover<125)return;
  lastHover=now;toneS(356,319,.043,.014,'sine');
 },true);
 document.addEventListener('click',e=>{
  if(e.button!==0||!e.isTrusted)return;
  const control=controlTarget(e),now=performance.now();
  if(!control||control.disabled||now-lastClick<72)return;
  lastClick=now;audioUnlock();
  const confirm=control.matches('#brStart,#brAgain,#privateStart,.cosAction,#profileDialog [type=submit]');
  toneS(confirm?440:302,confirm?569:260,confirm?.11:.07,confirm?.036:.021,'triangle');
  if(confirm)toneS(610,551,.14,.021,'sine',.045);
 },true);
 window.addEventListener('emberland-language',()=>{syncCosmetics();syncWeapon();});
 syncCosmetics();syncWeapon();
 window.EmberVisual=Object.freeze({skill,svg});
 cosWheelBuild();
})();
