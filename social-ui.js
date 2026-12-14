
(function(){
 'use strict';
 if(window!==parent&&new URLSearchParams(location.search).has('forge-stage'))return;
 const tr=EmberI18n.t;
 const profiles=globalThis.EmberProgressionRules;
 const symbols={
  people:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M22 21v-2a4 4 0 0 0-3-4',
  leader:'M3 7l5 4 4-7 4 7 5-4-3 12H6z',
  plus:'M12 5v14M5 12h14'
 };
 const presence={offline:'Offline',online:'Online',lobby:'No lobby',warmup:'No aquecimento',match:'Em partida',result:'Nos resultados'};
 function el(tag,value,attrs={}){
  const node=document.createElement(tag);
  if(value!=null)node.textContent=value;
  for(const [name,text] of Object.entries(attrs))node.setAttribute(name,text);
  return node;
 }
 function icon(name){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbols[name]+'"/></svg>';}
 function button(label,action,symbol){
  const node=el('button',null,{type:'button'});
  if(symbol)node.innerHTML=icon(symbol);
  node.append(el('span',label));node.onclick=action;return node;
 }
 function dialog(id,title){
  const modal=el('dialog',null,{id,'aria-labelledby':id+'Title',class:'lobbyDialog'});
  const head=el('header'),close=button('Fechar',()=>modal.close());
  close.textContent='×';close.setAttribute('aria-label','Fechar');
  head.append(el('h2',title,{id:id+'Title'}),close);modal.append(head);
  modal.addEventListener('keydown',event=>event.stopPropagation());
  document.body.append(modal);return modal;
 }
 const play=$('brStart'),format=$('teamMode'),settings=$('deviceSettings');
 $('menuLogoWrap').hidden=true;
 $('menuTopbar').prepend($('profileEdit'));
 const settingsLobby=el('section',null,{id:'lobbyPreferences'});
 settingsLobby.append(el('h3','Lobby'),$('lobbyContent').querySelector('.entryAccess'),$('onlineSetup'));
 ($('vi-settings-controls')||settings.querySelector('article')).append(settingsLobby);
 $('tutorialOffer').addEventListener('click',()=>{if(!settings.hidden)$('deviceCloseX').click();},true);

 const nav=button('Amigos',()=>open('friends'),'people');nav.id='socialOpen';nav.setAttribute('aria-label','Amigos');
 const badge=el('small',null,{id:'socialBadge',hidden:''});nav.append(badge);
 $('lobbyActions').prepend(nav);
 const modal=dialog('socialDialog','Convidar jogadores');
 const tabs=el('nav',null,{id:'socialTabs','aria-label':'Social'});
 const body=el('div',null,{id:'socialBody'}),status=el('footer',null,{id:'socialStatus',role:'status'});
 modal.append(tabs,body,status);
 const card=dialog('publicProfileDialog','Perfil público'),cardBody=el('div',null,{class:'publicCareer'});
 card.append(cardBody);
 const modeDialog=dialog('lobbyModeDialog','Modo de jogo');
 modeDialog.append($('gameModes'),$('teamModeLabel'));
 modeDialog.append(button('Confirmar',()=>modeDialog.close()));
 $('lobbyModeOpen').onclick=()=>modeDialog.showModal();
 const custom=dialog('lobbyCustomDialog','Partida personalizada');
 const create=button('Criar sala',()=>{custom.close();EmberPublicMatch.createCustom();});
 create.id='lobbyCreateRoom';
 custom.append(create,$('privateJoin'));
 custom.addEventListener('submit',()=>custom.close());
 const openCustom=()=>{if(!custom.open)custom.showModal();return true;};
 const controls=el('div',null,{id:'lobbyPartyControls'});
 const manage=button('Meu grupo',()=>open('group'),'people');manage.id='socialGroupSummary';
 const reason=el('p',null,{id:'lobbyActionReason',role:'status',hidden:''});
 const queue=el('div',null,{id:'socialQueue',hidden:''});
 const clock=el('b','0:00'),cancelSearch=button('Cancelar busca',cancel);
 queue.append(clock,cancelSearch);queue.setAttribute('aria-label','Buscando partida');
 controls.append(manage);play.before(controls,reason);play.after(queue);
 const stage=el('div',null,{id:'socialStageLabels'});
 $('eclipseLobby').append(stage);
 const prompts=el('aside',null,{id:'socialInvite',hidden:'','aria-live':'polite'});
 document.body.append(prompts);

 let socket,retry,state=null,view='',tab='friends',query='',finds=[],recent=[],guestSearch=false,searchSince=0;
 let inviteId=null,inviteClock=null,inviteExpiry=0,serverNow=0,serverSeenAt=0;
 const actors=new Map(),plates=new Map(),slots=[];
 const group=()=>state?.group;
 const leader=g=>!!g&&g.leader===state?.me;
 const own=g=>g?.members.find(m=>m.id===state.me);
 const formatName=value=>value===3?'Trio':value===2?'Duo':'Solo';
 const selected=()=>EmberPublicMatch.selected;
 const send=(type,fields={})=>{
  if(socket?.readyState!==WebSocket.OPEN)return false;
  socket.send(JSON.stringify({type,...fields}));return true;
 };
 const note=value=>{status.textContent=value||'';};
 function setText(node,value){if(node.textContent!==value)node.textContent=value;}
 function cancel(){if(group()?.searching)send('partyCancel');else EmberPublicMatch.cancel();}
 function gate(g){
  if(!g)return '';
  if(!leader(g))return own(g)?.presence==='lobby'?'':'Você está fora do lobby.';
  if(g.members.some(m=>m.presence!=='lobby'))return 'Todos os integrantes precisam voltar ao lobby.';
  if(g.members.some(m=>m.id!==g.leader&&!m.ready))return 'Aguardando os integrantes ficarem prontos.';
  return '';
 }
 function refreshLobby(){
  const g=group(),mode=selected(),searching=guestSearch||!!g?.searching;
  if(searching&&!searchSince)searchSince=performance.now();
  if(!searching)searchSince=0;
  document.body.classList.toggle('hasSocialGroup',!!g);
  if(g)format.value=String(g.mode);
  for(const option of format.options)option.disabled=!!g&&Number(option.value)<Math.max(2,g.members.length);
  const solo=mode==='solo';
  $('teamModeLabel').hidden=solo;
  format.disabled=searching||!!g&&!leader(g);
  $('lobbyModeOpen').disabled=searching||!!g&&!leader(g);
  for(const radio of document.querySelectorAll('#gameModes input'))radio.disabled=!!g&&radio.value!=='public';
  const name=mode==='custom'?'Partida personalizada':solo?'Treinamento Solo':'Battle Royale';
  setText($('lobbyModeName'),tr(name)+(solo?'':' · '+formatName(g?.mode||Number(format.value))));
  const blocked=gate(g);
  reason.hidden=!blocked||searching;setText(reason,blocked);
  manage.hidden=!g;
  queue.hidden=!searching;
  cancelSearch.hidden=!!g&&!leader(g);
  const label=searching?'BUSCANDO PARTIDA':g&&!leader(g)?own(g)?.ready?'CANCELAR PRONTO':'PRONTO':
   solo?'JOGAR':mode==='custom'?'PARTIDA PERSONALIZADA':'BUSCAR PARTIDA';
  play.disabled=searching||!!blocked;
  setText(play.firstElementChild,tr(label));
  const seconds=Math.max(0,Math.floor((performance.now()-searchSince)/1000));
  setText(clock,Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'));
  const n=(state?.invites.length||0)+(state?.relationships.filter(r=>r.status==='incoming').length||0);
  badge.hidden=!n;setText(badge,String(n));
  refreshInvite();dirty=true;
 }
 function setTab(next){
  tab=next;note('');body.scrollTop=0;
  setText($('socialDialogTitle'),next==='group'?tr('Meu grupo'):tr('Convidar jogadores'));
  if(next==='recent')send('recent');
  render(true);
 }
 function open(section='friends'){
  setTab(section);
  if(!modal.open)modal.showModal();
  if(!state)connect();
 }
 function syncView(){
  if(!EmberProgression?.connected){
   clearTimeout(retry);
   const previous=socket;socket=null;if(previous?.readyState<2)previous.close();
   state=null;view='';refreshLobby();return;
  }
  if(!socket){connect();return;}
  const next=phaseBR==='lobby'?'lobby':'online';
  if(view!==next&&send('view',{lobby:next==='lobby'})){view=next;refreshInvite();}
 }
 function connect(){
  if(!EmberProgression?.connected||socket)return;
  const ws=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/social');
  socket=ws;
  ws.onopen=()=>{view='';syncView();if(modal.open&&tab==='recent')send('recent');};
  ws.onmessage=message=>{
   if(ws!==socket)return;
   let data;try{data=JSON.parse(message.data);}catch{return;}
   if(data.type==='socialState'){
    const before=new Set(state?.invites.map(x=>x.id));
    state=data;serverNow=data.now;serverSeenAt=performance.now();
    EmberPublicMatch.recovery(data.resume||null);
    if(data.group&&selected()!=='public')document.querySelector('#gameModes [value=public]').click();
    if(data.invites.some(x=>!before.has(x.id)))audioFX('click');
    refreshLobby();if(modal.open)render();
    const m=own(data.group);
    if(m?.emote&&m.emote.until>data.now&&m.emote.until!==actors.get(data.me)?.emoteAt){
     actors.set(data.me,{emoteAt:m.emote.until});
     const remain=(m.emote.until-data.now)/1000;
     cosEmote={id:m.emote.id,start:t-(4-remain),until:t+remain};
    }
   }else if(data.type==='socialList'){
    if(data.list==='recent')recent=data.items;else finds=data.items;
    if(modal.open)render(true);
   }else if(data.type==='publicProfile')showProfile(data.profile);
   else if(data.type==='matchFound'){
    for(const panel of [card,modal,modeDialog,custom])if(panel.open)panel.close();
    EmberPublicMatch.accept(data.room);
   }else if(data.type==='socialError'){
    if(modal.open)note(data.message);else showToast(tr(data.message));
   }
  };
  ws.onclose=event=>{
   if(ws!==socket)return;
   socket=null;state=null;view='';refreshLobby();
   if(modal.open)render(true);
   if(event.code!==4001&&event.code!==4003&&EmberProgression?.connected)retry=setTimeout(connect,1900);
  };
 }
 window.addEventListener('emberland-account',()=>{syncView();refreshLobby();if(modal.open)render();});
 window.addEventListener('emberland-language',()=>{refreshLobby();if(modal.open)render(true);});
 new MutationObserver(syncView).observe($('eclipseLobby'),{attributeFilter:['hidden']});
 format.addEventListener('change',()=>{
  const g=group();if(g&&leader(g))send('partyMode',{mode:Number(format.value)});
  else refreshLobby();
 });
 function playParty(mode){
  const g=group();if(!g)return false;
  if(mode!=='public')return true;
  if(g.searching||gate(g))return true;
  if(leader(g))send('partyQueue');
  else send('partyReady',{ready:!own(g)?.ready});
  return true;
 }
 function avatar(profile){
  const node=el('span',null,{class:'socialAvatar','aria-hidden':'true'});
  const badge=EmberProgression.avatar?.(profile?.emblem);
  if(badge)node.append(badge);
  else node.textContent=Array.from(profile?.name||'?').slice(0,2).join('').toUpperCase();
  return node;
 }
 function level(profile){return profile?.level?tr('Nível')+' '+EmberI18n.number(profile.level):'';}
 function title(profile){return profiles?.achievements.find(a=>a.id===profile?.title)?.name||'';}
 function inviteAnswer(id,accept){send('inviteAnswer',{id,accept});}
 function refreshInvite(){
  const time=serverNow+performance.now()-serverSeenAt;
  const invite=state?.invites.find(x=>x.from&&x.expires>time), interactive=phaseBR==='lobby';
  const key=invite?invite.id+':'+interactive:'';
  if(key!==inviteId){
   inviteId=key;prompts.replaceChildren();inviteClock=null;prompts.hidden=!invite;
   prompts.classList.toggle('inMatch',!interactive);
   if(invite){
    const labels=el('div');labels.append(el('b',invite.from.name,{'data-i18n-ignore':''}),
     el('span',tr('Convidou você para jogar')+' · '+formatName(invite.mode)));
    prompts.append(avatar(invite.from),labels);
    if(interactive){
     const actions=el('div',null,{class:'inviteActions'});
     actions.append(button('Aceitar',()=>inviteAnswer(invite.id,true)),button('Recusar',()=>inviteAnswer(invite.id,false)));
     inviteClock=el('time',null,{'aria-live':'off'});inviteExpiry=invite.expires;actions.append(inviteClock);prompts.append(actions);
    }
   }
  }
  if(inviteClock)setText(inviteClock,Math.max(0,Math.ceil((inviteExpiry-time)/1000))+' s');
 }
 function showProfile(profile){
  cardBody.replaceChildren(avatar(profile),el('strong',profile.name,{'data-i18n-ignore':''}),
   el('span',[level(profile),presence[profile.presence]].filter(Boolean).join(' · ')));
  if(title(profile))cardBody.append(el('span',title(profile)));
  if(!card.open)card.showModal();
 }
 function action(text,type,id,payload={}){
  return button(text,()=>{note('');send(type,{id,...payload});});
 }
 function row(name,detail){
  const line=el('li'),label=el('div',null,{class:'socialName'});
  label.append(el('b',name,{'data-i18n-ignore':''}));
  if(detail)label.append(el('small',detail));
  const actions=el('div',null,{class:'socialActions'});line.append(label,actions);
  return {line,actions};
 }
 function list(items,build,empty){
  if(!items.length){if(empty)body.append(el('p',empty));return;}
  const ul=el('ul');for(const item of items)ul.append(build(item).line);body.append(ul);
 }
 function inviteAllowed(person){
  const g=group(),mode=g?.mode||Number(format.value);
  return selected()==='public'&&mode>1&&person.presence!=='offline'&&!!person.presence&&
   (!g||leader(g)&&!g.searching&&g.members.length<g.mode&&!g.members.some(m=>m.id===person.id));
 }
 function person(item){
  const known=state.relationships.find(f=>f.id===item.id);
  const entry=row(item.name,presence[item.presence]||({outgoing:'Pendente',incoming:'Recebida'})[known?.status]);
  if(known?.status==='friend'&&inviteAllowed(item)){
   const invite=button('Convidar',()=>send('invite',{id:item.id,mode:group()?.mode||Number(format.value)}));entry.actions.append(invite);
  }else if(!known)entry.actions.append(action('Adicionar amigo','friendRequest',item.id));
  else if(known.status==='incoming')entry.actions.append(action('Aceitar','friendAnswer',item.id,{accept:true}));
  else if(known.status==='outgoing')entry.actions.append(action('Cancelar solicitação','friendRemove',item.id));
  const options=el('details',null,{class:'socialMore'});
  options.append(el('summary','···',{'aria-label':'Mais ações'}),action('Visualizar perfil','publicProfile',item.id));
  if(known?.status==='friend')options.append(action('Remover amizade','friendRemove',item.id));
  options.append(action('Bloquear','friendBlock',item.id));entry.actions.append(options);
  return entry;
 }
 function searchPanel(){
  const form=el('form',null,{class:'socialSearch'}),input=el('input',null,{
   type:'search',placeholder:'Nome público ou ID','aria-label':'Nome público ou ID',maxlength:36
  });
  input.value=query;input.oninput=()=>{query=input.value;};
  form.append(input,el('button','Buscar',{type:'submit'}));
  form.onsubmit=event=>{event.preventDefault();input.blur();send('find',{query});};
  body.append(form);list(finds,person,query?'Nenhum jogador encontrado.':'');
  const details=el('details'),id=el('code',state.me,{'data-i18n-ignore':''});
  details.append(el('summary','Meu ID público'),id,button('Copiar',async()=>{
   try{await navigator.clipboard.writeText(state.me);note('ID copiado.');}catch{
    const selection=getSelection(),range=document.createRange();range.selectNodeContents(id);selection.removeAllRanges();selection.addRange(range);
   }
  }));body.append(details);
 }
 function requests(){
  const received=state.relationships.filter(f=>f.status==='incoming'),out=state.relationships.filter(f=>f.status==='outgoing');
  body.append(el('h3','Recebidas'));
  list(received,item=>{
   const entry=row(item.name,'Solicitação de amizade');
   entry.actions.append(action('Aceitar','friendAnswer',item.id,{accept:true}),action('Recusar','friendAnswer',item.id,{accept:false}),
    action('Bloquear','friendBlock',item.id));return entry;
  },'Nenhuma solicitação recebida.');
  if(out.length){body.append(el('h3','Enviadas'));list(out,person);}
  if(state.blocks?.length){
   body.append(el('h3','Bloqueados'));list(state.blocks,item=>{
    const entry=row(item.name);entry.actions.append(action('Desbloquear','friendUnblock',item.id));return entry;
   });
  }
 }
 function groupPanel(){
  const g=group();
  if(state.invites.length)list(state.invites.filter(i=>i.from),i=>{
   const entry=row(i.from.name,formatName(i.mode));
   entry.actions.append(button('Aceitar',()=>inviteAnswer(i.id,true)),button('Recusar',()=>inviteAnswer(i.id,false)));return entry;
  });
  if(!g){body.append(button('Convidar jogadores',()=>setTab('friends')));return;}
  list(g.members,m=>{
   const entry=row(m.profile?.name||'Sobrevivente',[level(m.career),m.id===g.leader?tr('Líder'):
    m.presence!=='lobby'?presence[m.presence]:m.ready?tr('Pronto'):tr('Não pronto')].filter(Boolean).join(' · '));
   if(leader(g)&&m.id!==state.me&&!g.searching)
    entry.actions.append(action('Transferir liderança','partyLead',m.id),action('Remover','partyKick',m.id));
   return entry;
  });
  const commands=el('div',null,{class:'socialActions socialGroupActions'});
  commands.append(button('Dançar',()=>send('emote')),button('Sair do grupo',()=>{send('partyLeave');modal.close();}));
  body.append(commands);
 }
 function render(force=false){
  if(!force&&body.contains(document.activeElement)&&document.activeElement.type==='search')return;
  tabs.replaceChildren();
  for(const [key,text] of [['friends','Amigos'],['recent','Recentes'],['search','Buscar jogador'],['requests','Solicitações'],['group','Grupo']]){
   const b=button(text,()=>setTab(key));if(key===tab)b.setAttribute('aria-current','page');tabs.append(b);
  }
  const top=body.scrollTop;body.replaceChildren();
  if(!state){
   body.append(el('p',EmberProgression?.connected?'Conectando ao serviço social…':'Entre na sua conta para convidar jogadores.'));
   if(!EmberProgression?.connected)body.append(button('Abrir perfil',()=>{modal.close();$('profileEdit').click();}));
   return;
  }
  if(tab==='friends')list(state.relationships.filter(x=>x.status==='friend'),person,'Nenhum amigo adicionado.');
  else if(tab==='recent')list(recent,person,'Nenhum jogador recente.');
  else if(tab==='search')searchPanel();
  else if(tab==='requests')requests();
  else groupPanel();
  body.scrollTop=top;
 }
 function place(node,x,y,z){
  const [px,py]=proj(x,y,z);
  node.style.left=px/cv.width*100+'%';node.style.top=py/cv.height*100+'%';
 }
 function tag(member,isLocal,g){
  const id=member.id;let node=plates.get(id);
  if(!node){
   node=el('div',null,{class:'socialStageTag'});node.innerHTML=icon('leader');
   node.append(el('b',null,{'data-i18n-ignore':''}),el('small'),el('span',null,{class:'socialTitle'}));
   stage.append(node);plates.set(id,node);
  }
  const profile=member.career;
  const isLeader=id===g?.leader;
  const readiness=g?(isLeader?tr('Líder'):member.presence!=='lobby'?tr(presence[member.presence]||'Offline'):
   member.ready?tr('Pronto'):tr('Não pronto')):'';
  node.classList.toggle('isLocal',isLocal);
  node.dataset.leader=String(isLeader);node.dataset.ready=String(!!member.ready||isLeader);
  setText(node.children[1],member.profile?.name||profile?.name||savedProfileName||tr('Sobrevivente'));
  setText(node.children[2],[level(profile),readiness].filter(Boolean).join(' · '));
  setText(node.children[3],title(profile));
  return node;
 }
 function drawStage(){
  const visible=cosTab==='jogar',g=group();
  stage.hidden=!visible;if(!visible)return;
  const id=state?.me||'guest',local=own(g)||{id,profile:EmberProgression?.lobbyProfile,career:EmberProgression?.lobbyProfile};
  const members=g?.members.filter(m=>m.id!==id)||[];
  const size=selected()==='public'?g?.mode||Number(format.value):1;
  const active=new Set([id,...members.map(m=>m.id)]);
  for(const [key,node] of plates)if(!active.has(key)){node.remove();plates.delete(key);actors.delete(key);}
  place(tag(local,true,g),hero.x,hero.y,-.25);
  const {right,eye}=camera();
  const offsets=size===3?[-1.56,1.56]:[1.56];
  const showSlots=size>1;
  for(let i=0;i<2;i++){
   let slot=slots[i];
   if(!slot){
    slot=button('Convidar jogador',()=>open('friends'),'plus');slot.className='lobbySlot';
    slot.setAttribute('aria-label','Convidar jogador');stage.append(slot);slots[i]=slot;
   }
   const offset=offsets[i];
   const m=members[i];
   slot.hidden=!showSlots||offset===undefined||!!m;slot.disabled=!!g&&(!leader(g)||g.searching);
   if(!showSlots||offset===undefined)continue;
   const x=hero.x+right[0]*offset-eye[0]*.53,y=hero.y+right[1]*offset-eye[1]*.53;
   const z=heightAt(x,y);
   if(!m){place(slot,x,y,z+.72);continue;}
   let actor=actors.get(m.id);
   if(!actor){actor={id:i+1,blend:0,run:0,phase:0,ci:FREE};actors.set(m.id,actor);}
   Object.assign(actor,{x,y,a:Math.atan2(eye[0],eye[1]),netProfile:m.profile,hop:.08});
   if(actor.emoteAt!==m.emote?.until){
    actor.emoteAt=m.emote?.until;
    const remain=Math.min(4,Math.max(0,(m.emote?.until-state.now)/1000||0));
    actor.netDance=remain?{id:m.emote.id,start:t-(4-remain),until:t+remain}:null;
   }
   box([x,y,z+.02],[1.05,.91,.106],'#4b4058');
   if(m.profile)drawRival(actor);
   place(tag(m,false,g),x,y,z-.15);
  }
 }
 const oldDance=cosUseDance;
 cosUseDance=function(id){oldDance(id);if(phaseBR==='lobby'&&group()&&id===cosProfile.dance)send('emote');};
 setInterval(()=>{
  if(searchSince)refreshLobby();
  else if(state?.invites.length)refreshInvite();
 },250);
 window.EmberSocial=Object.freeze({search(active){guestSearch=active;refreshLobby();},sync:()=>send('sync'),
  get inGroup(){return !!group();},playParty,drawStage,refreshLobby,openCustom});
 syncView();refreshLobby();
})();

