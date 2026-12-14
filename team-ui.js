(function(){
 'use strict';
 const T=EmberTeams,N=EmberTeamsClient,S=EmberNet;
 const tr=s=>EmberI18n.t(s);
 const MODE='emberland-team-size-v1';
 const stage=document.createElement('label');
 stage.id='teamModeLabel';stage.innerHTML='<span>Formato</span><select id="teamMode" aria-label="Formato"><option value="1">Solo</option><option value="2">Duo</option><option value="3">Trio</option></select>';
 $('gameModes').before(stage);
 const select=$('teamMode');
 try{select.value=String(T.size(+localStorage.getItem(MODE)));}catch{}
 const size=()=>T.size(+select.value);
 select.addEventListener('change',()=>{if(size()>1)N.selectOnline();try{localStorage.setItem(MODE,select.value);}catch{}});
 if(size()>1)N.selectOnline();
 const party=document.createElement('div');
 party.id='teamParty';party.hidden=true;
 party.innerHTML='<ul id="teamPartyList"></ul><button id="teamReady" type="button">Marcar como pronto</button>'+
  '<label id="teamPublicLabel"><input id="teamPublicFill" type="checkbox"> Buscar outros jogadores</label>';
 $('privateOwner').before(party);
 $('teamReady').onclick=()=>N.send({type:'ready',ready:$('teamReady').dataset.ready!=='true'});
 $('teamPublicFill').onchange=()=>{partyKey='';};
 $('privateFillBots').addEventListener('change',()=>{partyKey='';});
 let partyKey='',selected=null,team=null,frameTick=0,gesture=null,held=null,resultKey='';
 function waiting(state,id){
  const current=state?.mode==='custom'&&state.teamSize>1&&Array.isArray(state.members);
  party.hidden=!current;
  if(!current){partyKey='';return;}
  const key=JSON.stringify(state.members)+state.owner+$('teamPublicFill').checked+$('privateFillBots').checked;
  if(key===partyKey)return;partyKey=key;
  const own=state.members.find(m=>m.id===id),owner=state.owner===id;
  const list=$('teamPartyList');list.replaceChildren();
  for(const member of state.members){
   const row=document.createElement('li'),name=document.createElement('span'),status=document.createElement('span');
   name.textContent=member.name;name.setAttribute('data-i18n-ignore','');
   status.textContent=(member.id===state.owner?tr('Líder')+' · ':'')+(member.ready?tr('Pronto'):tr('Aguardando'));
   row.append(name,status);list.append(row);
  }
  $('teamReady').dataset.ready=String(!!own?.ready);
  $('teamReady').textContent=tr(own?.ready?'Cancelar pronto':'Marcar como pronto');
  $('teamPublicLabel').hidden=!owner;
  if(owner)$('privateStart').disabled=state.members.some(m=>!m.ready)||!$('teamPublicFill').checked&&!$('privateFillBots').checked;
 }

 const panel=document.createElement('div'),pins=document.createElement('div'),warning=document.createElement('div'),count=document.createElement('span');
 panel.id='teamPanel';panel.hidden=true;
 panel.innerHTML='<b id="teamNumber"></b><div id="teamMembers"></div>';
 pins.id='teamPinLayer';warning.id='teamDown';warning.hidden=true;warning.setAttribute('role','status');
 count.id='teamAliveCount';count.hidden=true;$('brStatus').append(count);
 $('overlay').append(panel,pins,warning);
 const rows=new Map(),pinNodes=new Map();
 const heard=new Map();
 const pingColor='#edc888';
 function pointDistance(e,x,y,z){
  const r=cv.getBoundingClientRect(),[a,b]=proj(x,y,heightAt(x,y)+z);
  return Math.hypot(e.clientX-r.left-a*r.width/cv.width,e.clientY-r.top-b*r.height/cv.height);
 }
 function weaponUnder(e){
  let nearest=null,d=e.pointerType==='touch'?27:20;
  for(const c of caches){
   if(c.type!=='drop'||c.item?.kind!=='weapon'||c.used||c.netPending||c.land>N.tick||distBR(c,hero)>T.parameters.pingRange||!inRenderView(c.x,c.y,.4,1))continue;
   const offset=pointDistance(e,c.x,c.y,.55);
   if(offset<d&&rivalLineClear(hero.x,hero.y,c.x,c.y)){nearest=c;d=offset;}
  }
  return nearest;
 }
 const canPing=()=>team&&phaseBR==='match'&&!paused&&!hero.netDown&&!gameInputBlocked()&&aim===null&&!touchAim;
 function cancelGesture(){if(gesture)clearTimeout(gesture.timer);gesture=null;}
 function touchLoot(e){
  if(e.type!=='pointerdown'){
   if(gesture?.pointer===e.pointerId&&(e.type!=='pointermove'||Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>10))cancelGesture();
   return;
  }
  if(!canPing())return;
  const item=weaponUnder(e);if(!item)return;
  cancelGesture();
  gesture={pointer:e.pointerId,x:e.clientX,y:e.clientY,timer:setTimeout(()=>{
   if(canPing()&&caches.includes(item)&&!item.used&&!item.netPending)N.send({type:'teamPing',id:item.id});
   gesture=null;
  },500)};
 }
 window.addEventListener('blur',cancelGesture);
 window.addEventListener('pointerdown',e=>{
  if(e.target!==cv||e.button!==1||!canPing())return;
  const item=weaponUnder(e);if(!item)return;
  e.preventDefault();e.stopImmediatePropagation();N.send({type:'teamPing',id:item.id});
 },true);
 function mate(id){return team?.mates.find(m=>m[0]===id);}
 function target(){
  const r=mate(selected)||mate(N.id);
  if(!r||r[4]||r[5])return null;
  return {id:r[0],x:r[1],y:r[2]};
 }
 function setSelected(id,cast=false){
  const r=mate(id);if(!r||r[4]||r[5])return;
  selected=id;
  for(const [key,row] of rows)row.setAttribute('aria-pressed',String(id===key));
  if(cast&&!touchAim&&aim!==null&&currentClass().skills[aim]?.mode==='ally')startSkill(aim,[r[1],r[2]]);
 }
 function createRow(id){
  const row=document.createElement('button');row.className='teamMate';row.type='button';
  row.innerHTML='<span data-i18n-ignore></span><small></small><b aria-hidden="true"></b>';
  row.onclick=()=>setSelected(id,true);
  $('teamMembers').append(row);rows.set(id,row);return row;
 }
 function snapshot(frame,own){
  const hadTeam=!!team;team=frame.team||null;frameTick=frame.tick;
  panel.hidden=count.hidden=!team||!['match','spectate'].includes(phaseBR);
  if(!team)return;
  count.textContent=tr('Equipes')+' '+team.alive;
  $('teamNumber').textContent=tr('Equipe')+' '+team.id;
  warning.hidden=!own.down||own.dead||phaseBR!=='match';
  if(!warning.hidden)warning.textContent=tr('Derrubado')+' · '+Math.max(0,Math.ceil((own.down-frame.tick)/S.HZ))+'s';
  for(const m of team.mates){
   const [id,x,y,hp,down,dead,,,,ping]=m,row=rows.get(id)||createRow(id);
   if(ping&&ping.until!==heard.get(id)){
    heard.set(id,ping.until);
    if(hadTeam&&ping.until-frameTick>S.HZ*(T.parameters.pingLife-2)){toneS(525,711,.14,.045,'triangle');toneS(733,901,.10,.032,'sine',.07);}
   }
   const name=N.name(id),state=dead?'dead':down?'down':'ready',area=EmberInteriors.areaAt(x,y);
    row.title=area?.gate?EmberExpanseClient.name(area):'';
   if(row.firstElementChild.textContent!==name)row.firstElementChild.textContent=name;
   row.dataset.state=state;
   row.children[1].textContent=dead?tr('Eliminado'):down?tr('Derrubado')+' '+Math.max(0,Math.ceil((down-frame.tick)/S.HZ))+'s':Math.ceil(hp)+' PV';
   row.lastElementChild.style.width=cl(hp/combatRules.maxHealth,0,1)*100+'%';
   row.disabled=!!dead||!!down;
   row.setAttribute('aria-pressed',String(id===(selected||N.id)));
   if(id===selected&&(dead||down))selected=null;
  }
  for(const [id,row] of rows)if(!mate(id)){row.remove();rows.delete(id);}
 }
 function nearest(){
  if(!team||hero.netDown||phaseBR!=='match')return null;
  let best=null,d=T.parameters.reviveRadius;
  for(const m of team.mates){
   if(m[0]===N.id||!m[4]||m[5])continue;
   const q={type:'revive',id:m[0],x:m[1],y:m[2]};
   const away=distBR(q,hero);
   if(away<d&&rivalLineClear(hero.x,hero.y,q.x,q.y)){best=q;d=away;}
  }
  return best;
 }
 function beginRevive(source){
  const q=nearest();
  if(!q||!canInteractLoot())return false;
  if(held||lootPress!==null)return true;
  if(!N.send({type:'revive',id:q.id,down:true}))return true;
  held={id:q.id,source,at:performance.now()};lootPress=source;
  return true;
 }
 function cancelRevive(source=null){
  if(!held||source!==null&&held.source!==source)return false;
  N.send({type:'revive',id:held.id,down:false});endLootPress(held.source);held=null;$('chestProgress').hidden=true;return true;
 }
 function reviveProgress(){
  if(!held)return;
  const own=N.own,progress=own?.reviving;
  if(!progress&&performance.now()-held.at>500||hero.netDown||!canInteractLoot()||heroMoveInput().strength>.04){cancelRevive();return;}
  if(progress?.id!==held.id)return;
  const radius=cl(1-(progress.until-N.tick)/(T.parameters.reviveTime*S.HZ),0,1),bar=$('chestProgress');
  bar.hidden=false;bar.style.setProperty('--hold',(radius*360)+'deg');bar.setAttribute('aria-valuenow',Math.round(radius*100));
 }
 function map(canvas){
  if(!team||!['match','spectate'].includes(phaseBR))return;
  const ctx=canvas.getContext('2d');
  ctx.save();
  for(const [id,x,y,hp,down,dead,,revives,heal,ping] of team.mates){
    const local=canvas.id==='mini'&&EmberExpanseClient.area().gate;
    const p={x,y};
    if(id!==N.id&&!dead&&(!local||EmberInteriors.same(arenaViewer(),p))){
     const markerPos=local?p:EmberInteriors.worldPoint(p);
     marker(ctx,canvas,markerPos.x,markerPos.y,down?'#f0a473':'#8be3c1',2.7);
    }
    if(ping&&ping.until>frameTick&&(!local||EmberInteriors.same(arenaViewer(),ping))){
     const point=local?ping:EmberInteriors.worldPoint(ping);marker(ctx,canvas,point.x,point.y,pingColor,4);
    }
  }
  ctx.restore();
 }
 function marker(ctx,c,x,y,fill,r){
  const [a,b]=worldToMap(x,y,c),mini=c.id==='mini';
  if(mini&&Math.hypot(a-c.width/2,b-c.height/2)>c.width*.49)return;
  ctx.beginPath();ctx.moveTo(a,b-r);ctx.lineTo(a+r,b);ctx.lineTo(a,b+r);ctx.lineTo(a-r,b);ctx.closePath();
  ctx.fillStyle=fill;ctx.strokeStyle='#282433';ctx.lineWidth=1;ctx.fill();ctx.stroke();
 }
 function renderPins(){
  const show=team&&['match','spectate'].includes(phaseBR);
  panel.hidden=count.hidden=!show;
  for(const row of team?.mates||[]){
   const ping=row[9],key=row[0];
   let badge=pinNodes.get(key);
   if(!show||!ping||ping.until<=frameTick||!inRenderView(ping.x,ping.y,0,1)){if(badge)badge.hidden=true;continue;}
   if(!badge){
    badge=document.createElement('span');badge.className='teamWorldPing';badge.setAttribute('data-i18n-ignore','');pins.append(badge);pinNodes.set(key,badge);
   }
   const text='▼ '+tr(WEAPONS[ping.weapon]?.name||'Arma')+' · '+Math.round(distBR(ping,arenaViewer()))+' m · '+N.name(key);
   if(badge.textContent!==text)badge.textContent=text;
   const [x,y]=proj(ping.x,ping.y,heightAt(ping.x,ping.y)+.65);
   badge.style.left=(x/cv.width*100)+'%';badge.style.top=(y/cv.height*100)+'%';badge.style.borderColor=pingColor;
   badge.hidden=false;
  }
 }
 function result(frame,own,won){
  const m=frame.team?.mates;if(!m)return;
  const rank=won?1:own.teamRank,all=m.reduce((sum,r)=>sum+(r[6]||0),0);
  const survival=timeBR(own.survived??frame.tick/S.HZ);
  const values=[rank,all,own.kills,own.revives,Math.floor(own.healing||0),won,survival];
  const key=values.join('|');if(key===resultKey)return;resultKey=key;
  $('resultRank').textContent=rank?'#'+rank+'/'+Math.ceil(N.layout.count/N.layout.teamSize):tr('Equipe em jogo');
  if(won&&own.dead){
   $('resultTitle').textContent=tr('Vitória da equipe');$('brEnd').classList.add('cosWin');
   const glyph=$('brEnd').querySelector('.viResultHead > .viResultGlyph');
   if(glyph)glyph.innerHTML=EmberVisual.svg('crown','viResultGlyph');
  }
  const fields=[['Eliminações',own.kills],['Eliminações da equipe',all],['Reanimações',own.revives||0],['Cura realizada',Math.floor(own.healing||0)],['Sobrevivência',survival]];
  $('resultStats').replaceChildren(...fields.map(([key,value])=>{
   const entry=document.createElement('div'),n=document.createElement('strong'),caption=document.createElement('small');
   n.textContent=String(value);caption.textContent=tr(key);entry.append(n,caption);return entry;
  }));
 }
 function reset(){
  cancelRevive();cancelGesture();heard.clear();team=null;selected=null;resultKey=partyKey='';panel.hidden=count.hidden=warning.hidden=party.hidden=true;
  for(const row of rows.values())row.remove();rows.clear();
  for(const pin of pinNodes.values())pin.remove();pinNodes.clear();
 }
 const loot=nearbyLoot;
 nearbyLoot=function(){return nearest()||loot();};
 const verb=lootAction;
 lootAction=c=>c.type==='revive'?'Segure para reanimar':verb(c);
 const oldMap=drawMapTo;
 drawMapTo=function(canvas){oldMap(canvas);map(canvas);};
 const oldPrompt=updateLootPrompt;
 updateLootPrompt=function(){oldPrompt();const q=nearest();if(q&&canInteractLoot()){$('lootPrompt').hidden=false;$('lootAction').textContent=tr('Segure para reanimar');}};
 const oldLabels=updateLabels;
 updateLabels=function(){oldLabels();renderPins();};
 const oldSelect=selectSkill;
 selectSkill=function(i){
  if(hero.netDown)return;
  const r=selected&&target();
  if(r&&currentClass().skills[i]?.mode==='ally'){startSkill(i,[r.x,r.y]);return;}
  oldSelect(i);
 };
 const oldStart=startSkill;
 startSkill=function(i,p){
  if(hero.netDown)return;
  const q=currentClass().skills[i]?.mode==='ally'?target():null;
  if(q){
   const skill=currentClass().skills[i];
   if(distBR(q,hero)>skill.range+.06||!rivalLineClear(hero.x,hero.y,q.x,q.y)){showToast('Alvo fora de alcance ou inválido.');return;}
   p=[q.x,q.y];
  }
  oldStart(i,p);
 };
 function allyPointer(e){
  if(e.target!==cv||!team||phaseBR!=='match'||wid!==T.staffId||e.button!==0||gameInputBlocked()||touchAim||aim===null||currentClass().skills[aim]?.mode!=='ally')return;
  let closest=null,distance=e.pointerType==='touch'?41:32;
  const skill=currentClass().skills[aim];
  for(const m of team.mates){
   if(m[5]||m[4]||Math.hypot(hero.x-m[1],hero.y-m[2])>skill.range||!rivalLineClear(hero.x,hero.y,m[1],m[2]))continue;
   const d=Math.min(pointDistance(e,m[1],m[2],1.25),pointDistance(e,m[1],m[2],.7));
   if(d<distance){closest=m;distance=d;}
  }
  if(!closest)return false;
  setSelected(closest[0],true);return true;
 }
 window.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'&&allyPointer(e))e.stopImmediatePropagation();},true);
 window.EmberTeamUI=Object.freeze({size,waiting,snapshot,result,beginRevive,cancelRevive,reviveProgress,target,reset,touchLoot,allyPointer,ally:actor=>actor.team!=null&&(team?.id??N.own?.team)===actor.team});
})();
