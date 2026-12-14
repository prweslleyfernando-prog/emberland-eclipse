(function(){
 'use strict';
 if(window!==parent&&new URLSearchParams(location.search).has('forge-stage'))return;

 const R=EmberProgressionRules;
 const tr=EmberI18n.t,number=n=>EmberI18n.number(n||0);
 const http=location.protocol==='http:'||location.protocol==='https:';
 let profile=null,guest=null,section='profile',mode=1,category='all',register=false,available=http;
 let timer,writing=null,revision=0,board=null,boardRequest=0,refreshRequest=0,busy=false;
 const errors={
  registration:'Confira nome, e-mail e confirmação. Use uma senha com pelo menos 12 caracteres.',
  credentials:'Nome, e-mail ou senha inválidos.',
  unavailable:'Nome de usuário ou e-mail indisponível.',
  rate:'Muitas tentativas. Tente novamente mais tarde.',
  session:'Sua sessão expirou. Entre novamente.',
  profile:'Confira o nome e os itens de perfil selecionados.',
  equipment:'Esse cosmético não está disponível nesta conta.'
 };
 function element(tag,text,attrs={}){
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  for(const [name,value] of Object.entries(attrs))node.setAttribute(name,value);
  return node;
 }
 function privateText(tag,value){return element(tag,value,{'data-i18n-ignore':''});}
 function button(text,run,className){
  const node=element('button',text,{type:'button'});
  if(className)node.className=className;
  node.onclick=run;return node;
 }
 function icon(i){
  const value=R.divisions[i]||R.divisions[0];
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  svg.classList.add('progBadge');svg.style.color=value.color;
  const shape=document.createElementNS(svg.namespaceURI,'path');shape.setAttribute('d',value.glyph);svg.append(shape);
  return svg;
 }
 function selectInput(options,value,change){
  const select=element('select');
  for(const [key,label] of options)select.append(element('option',label,{value:key}));
  select.value=String(value);
  if(change)select.onchange=()=>change(select.value);
  return select;
 }
 function labeled(text,field){const label=element('label',text);label.append(field);return label;}
 function input(id,type,value,optional={}){
  const node=element('input',null,{id,type,...optional});node.value=value;return node;
 }
 function metricGrid(items){
  const grid=element('div',null,{class:'progGrid'});
  for(const [label,value] of items){
   const cell=element('div',null,{class:'progMetric'});
   cell.append(element('small',label),privateText('strong',value));
   grid.append(cell);
  }
  return grid;
 }
 const summary=element('span',null,{class:'progLobbySummary'});
 const caption=$('profileEdit').querySelector('small');
 caption.textContent='Perfil e carreira';
 caption.after(summary);
 const dialog=element('dialog',null,{id:'progressionDialog','aria-labelledby':'progressionTitle'});
 dialog.innerHTML='<header><div><h2 id="progressionTitle">Perfil e carreira</h2></div><button id="progressionClose" type="button" aria-label="Fechar">×</button></header>'+
  '<nav id="progressionTabs" aria-label="Carreira"></nav><div id="progressionBody"></div>'+
  '<footer id="progressionStatus" role="status" aria-live="polite"></footer>';
 document.body.append(dialog);
 const tabs=$('progressionTabs'),body=$('progressionBody'),status=$('progressionStatus');
 $('progressionClose').onclick=()=>dialog.close();
 dialog.addEventListener('keydown',event=>event.stopPropagation());
 dialog.addEventListener('close',()=>{status.textContent='';});
 const reward=element('div',null,{id:'progressionReward',hidden:''});
 $('cosReward').after(reward);
 function notice(text){status.textContent=text||'';}
 const currentFormat=()=>Number($('teamMode')?.value)||1;
 function decorateBadge(index,name){
  const wrapper=element('span',null,{title:name,'aria-label':name});wrapper.append(icon(index));return wrapper;
 }
 function syncLobby(){
  summary.replaceChildren();
  if(!profile)return;
  const level=element('span','Nível '+number(profile.level));
  const bar=element('progress',null,{value:profile.current,max:profile.next,'aria-label':'Progresso de experiência'});
  summary.append(level,bar);
  const rated=profile.ratings.find(row=>row.mode===currentFormat());
  if(rated)summary.append(decorateBadge(rated.division,R.divisions[rated.division].name));
  const title=R.achievements.find(item=>item.id===profile.title);
  if(title)summary.append(element('small',title.name,{class:'progLobbyTitle',title:title.name}));
 }
 function connectionError(message){notice(errors[message]||'Serviço de contas indisponível.');}
 async function request(route,params){
  if(!http)throw Error('server');
  const init={credentials:'same-origin',signal:AbortSignal.timeout(4500),cache:'no-store'};
  if(params!==undefined)Object.assign(init,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(params)});
  const response=await fetch('/api/progression/'+route,init);
  const data=await response.json().catch(()=>({error:'server'}));
  if(!response.ok)throw Error(data.error||'server');
  return data;
 }
 function equipment(){
  return {skin:cosProfile.skin,back:cosProfile.back,trail:cosProfile.trail,dance:cosProfile.dance,
   body:EmberIdentity.body(cosProfile.body,cosProfile.skin),skinTone:freeLook.skin,hair:freeLook.hair,cloth:freeLook.cloth};
 }
 function applyEquipment(appearance){
  const {skinTone,hair,cloth,...worn}=appearance;
  Object.assign(cosProfile,worn);
  Object.assign(freeLook,{skin:skinTone,hair,cloth});
  cosPreview=cosBackPreview=null;freeBare();cosWallet();cosWheelBuild();cosRenderPanel();dirty=true;
 }
 function setProfile(next){
  revision++;
  const hadAccount=!!profile;
  if(next&&!profile)guest={name:savedProfileName,cosmetics:{...cosProfile},look:{...freeLook}};
  profile=next;
  if(profile){
   register=false;
   cosProfile.owned=[...profile.allowed.skin];
   cosProfile.backOwned=profile.allowed.back.filter(id=>EmberIdentity.backById.has(id));
   syncProfileName(profile.name);applyEquipment(profile.appearance);
  }else if(guest){
   cosProfile=guest.cosmetics;syncProfileName(guest.name);
   Object.assign(freeLook,guest.look);freeBare();cosPreview=cosBackPreview=null;cosWallet();cosWheelBuild();cosRenderPanel();dirty=true;
   guest=null;
  }
  syncLobby();
  if(hadAccount!==!!profile)window.dispatchEvent(new Event('emberland-account'));
  else if(profile)globalThis.EmberSocial?.sync();
 }
 async function flush(){
  clearTimeout(timer);
  if(writing)await writing;
  if(!profile)return;
  const current=equipment(),old=profile.appearance;
  const changes=Object.fromEntries(Object.entries(current).filter(([key,value])=>value!==old[key]));
  if(!Object.keys(changes).length)return;
  const owner=revision;
  const save=request('equipment',changes).then(data=>{
   if(owner===revision){profile.appearance=data.appearance;globalThis.EmberSocial?.sync();}
  }).catch(error=>{
   if(owner!==revision)return;
   if(error.message==='session'){setProfile(null);if(dialog.open)render();}
   else applyEquipment(old);
   if(dialog.open)connectionError(error.message);
   else showToast(tr(errors[error.message]||'Serviço de contas indisponível.'));
  });
  writing=save;
  try{await save;}finally{if(writing===save)writing=null;}
 }
 const legacySave=cosSave,legacyLook=identitySaveLook;
 cosSave=function(){legacySave();if(profile){clearTimeout(timer);timer=setTimeout(flush,110);}};
 identitySaveLook=function(){legacyLook();if(profile){clearTimeout(timer);timer=setTimeout(flush,110);}};
 async function refresh(){
  if(!http)return;
  const id=++refreshRequest;
  const before=revision;
  try{
   await flush();
   const data=await request('profile');
   if(id!==refreshRequest||before!==revision)return;
   const active=!!profile;
   available=true;setProfile(data.profile);
   if(dialog.open&&(!active||!profile||section!=='profile'))render();
  }catch{
   if(id!==refreshRequest||before!==revision)return;
   available=false;if(dialog.open)render();
  }
 }
 async function submit(run,after){
  if(busy)return;
  busy=true;notice('Aguarde…');
  const buttons=[...body.querySelectorAll('button[type=submit]')];
  buttons.forEach(node=>{node.disabled=true;});
  try{await run();notice('');after?.();}
  catch(error){connectionError(error.message);}
  finally{busy=false;buttons.forEach(node=>{node.disabled=false;});}
 }
 function authPanel(){
  body.append(element('h3','Conta EMBERLAND'),element('p','Jogue como visitante ou entre para registrar sua carreira online.'));
  if(!available){
   body.append(element('p','Contas precisam do servidor do jogo.'),button('Tentar novamente',refresh),button('Editar apelido de visitante',guestName));
   return;
  }
  const form=element('form',null,{class:'progForm'});
  const login=input('progressionLogin','text','',{required:'',maxlength:register?20:254,autocomplete:'username',autocapitalize:'none'});
  form.append(labeled(register?'Nome de usuário':'Nome de usuário ou e-mail',login));
  const mail=register?input('progressionEmail','email','',{required:'',maxlength:254,autocomplete:'email'}):null;
  if(mail)form.append(labeled('E-mail',mail));
  const secret=input('progressionPassword','password','',{required:'',minlength:12,maxlength:128,autocomplete:register?'new-password':'current-password'});
  form.append(labeled('Senha',secret));
  const confirm=register?input('progressionConfirm','password','',{required:'',minlength:12,maxlength:128,autocomplete:'new-password'}):null;
  if(confirm)form.append(labeled('Confirme a senha',confirm),element('small','De 3 a 20 letras latinas sem acento, números ou sublinhados no nome de usuário.'));
  const submitBtn=element('button',register?'Criar conta':'Entrar',{type:'submit',class:'gold'});
  const actions=element('div',null,{class:'progActions'});
  actions.append(submitBtn,button(register?'Já tenho conta':'Criar uma conta',()=>{register=!register;notice('');render();}),
   button('Editar apelido de visitante',guestName),button('Continuar como visitante',()=>dialog.close()));
  form.append(actions);body.append(form);
  form.onsubmit=e=>{
   e.preventDefault();
   const data=register?{username:login.value,email:mail.value,password:secret.value,confirm:confirm.value}:{login:login.value,password:secret.value};
   void submit(async()=>{
    const response=await request(register?'register':'login',data);
    refreshRequest++;setProfile(response.profile);
   },render);
  };
 }
 function guestName(){dialog.close();profileName.value=savedProfileName;profileDialog.showModal();profileName.select();}
 const unlocked=kind=>R.achievements.filter(a=>a.reward===kind&&profile.achievements.some(row=>row.id===a.id&&row.unlockedAt!==null));
 function career(){
  if(!profile){authPanel();return;}
  const head=element('div',null,{class:'progProfileHead'});
  const avatar=element('div',null,{class:'progPortrait'});
  avatar.innerHTML=cosSkinBadge(skinsById.get(cosProfile.skin)||SKINS[0],EmberIdentity.body(cosProfile.body,cosProfile.skin));
  const detail=element('div');detail.append(privateText('h3',profile.name),element('small','Nível '+number(profile.level)+' · '+number(profile.current)+' / '+number(profile.next)+' XP'));
  const title=R.achievements.find(a=>a.id===profile.title);
  if(title)detail.append(element('small',title.name));
  detail.append(element('progress',null,{value:profile.current,max:profile.next,'aria-label':'Progresso de experiência'}));
  head.append(avatar,detail);
  const rated=profile.ratings.find(row=>row.mode===currentFormat());
  if(rated)head.append(decorateBadge(rated.division,R.divisions[rated.division].name));
  const emblem=R.achievements.find(item=>item.id===profile.emblem);
  if(emblem)head.append(decorateBadge(emblem.glyph,emblem.name));
  body.append(head);
  const ratings=Object.keys(R.modes).map(k=>{
   const line=profile.ratings.find(row=>row.mode===Number(k));
   return [R.modes[k],line?tr(R.divisions[line.division].name)+' · '+number(line.rating):tr('Sem classificação')];
  });
  body.append(metricGrid(ratings));
  const form=element('form',null,{class:'progForm'});
  const name=input('progressionName','text',profile.name,{required:'',minlength:2,maxlength:22,autocomplete:'nickname'});
  const titleField=selectInput([['','Nenhum'],...unlocked('title').map(a=>[a.id,a.name])],profile.title||'');
  const emblemField=selectInput([['','Nenhum'],...unlocked('emblem').map(a=>[a.id,a.name])],profile.emblem||'');
  form.append(labeled('Apelido',name),labeled('Título equipado',titleField),labeled('Emblema equipado',emblemField));
  const actions=element('div',null,{class:'progActions'});
  actions.append(element('button','Salvar perfil',{type:'submit',class:'gold'}),
   button('Editar aparência',()=>{dialog.close();cosOpenTab('vestiario');}),
   button('Sair da conta',()=>submit(async()=>{await flush();await request('logout',{});refreshRequest++;setProfile(null);},render)));
  form.append(actions);body.append(form);
  form.onsubmit=e=>{
   e.preventDefault();
   const payload={name:name.value,title:titleField.value||null,emblem:emblemField.value||null};
   void submit(async()=>{await flush();setProfile((await request('profile',payload)).profile);},()=>{render();notice('Perfil salvo.');});
  };
 }
 const cats=[['all','Todos os tipos'],['competitive','Competitiva'],['bots','Com bots'],['public','Pública sem bots'],['custom','Personalizada']];
 function filters(kind){
  const filter=element('div',null,{class:'progFilters'});
  const modes=selectInput(Object.entries(R.modes),mode,value=>{mode=Number(value);if(kind)loadBoard();else render();});
  filter.append(labeled('Formato',modes));
  if(!kind)filter.append(labeled('Tipo de partida',selectInput(cats,category,value=>{category=value;render();})));
  body.append(filter);
 }
 const group=row=>row.competitive?'competitive':row.bots?'bots':row.kind==='custom'?'custom':'public';
 const namesByCategory=Object.fromEntries(cats);
 const weaponLabel=id=>WEAPONS[Number(id)]?.name||'Arma';
 const clock=time=>Math.floor(time/60)+':'+String(Math.floor(time%60)).padStart(2,'0');
 function statistics(){
  filters(false);
  const stats=profile.stats.filter(row=>row.mode===mode&&(category==='all'||row.category===category));
  const sum=k=>stats.reduce((n,row)=>n+(row[k]||0),0);
  const best=stats.length?Math.min(...stats.map(row=>row.best)):null;
  body.append(metricGrid([
   ['Partidas disputadas',number(sum('played'))],['Vitórias',number(sum('wins'))],['Eliminações',number(sum('kills'))],
   ['Mortes',number(sum('deaths'))],['Melhor colocação',best?'#'+best:'—'],['Sobrevivência',clock(sum('survival'))],
   ['Dano causado',number(Math.round(sum('damage')))],['Cura efetiva',number(Math.round(sum('healing')))],
   ['Reanimações',number(sum('revives'))],['Guardiões derrotados',number(sum('guardians'))],['Eventos especiais',number(sum('events'))]
  ]));
  const weapons=new Map();
  for(const row of stats)for(const [id,counts] of Object.entries(row.weapons)){
   const old=weapons.get(id)||0;weapons.set(id,old+counts.uses);
  }
  body.append(element('h3','Armas utilizadas'));
  const sorted=[...weapons].sort((a,b)=>b[1]-a[1]).filter(pair=>pair[1]>0);
  if(sorted.length)body.append(metricGrid(sorted.map(([id,n])=>[weaponLabel(id),number(n)])));
  else body.append(element('p','Nenhum uso confirmado neste filtro.'));
 }
 function history(){
  filters(false);
  const rows=profile.history.filter(row=>row.mode===mode&&(category==='all'||group(row)===category));
  if(!rows.length){body.append(element('p','Nenhum resultado neste filtro.'));return;}
  const list=element('ul',null,{class:'progHistory'});
  const dates=new Intl.DateTimeFormat(document.documentElement.lang,{dateStyle:'medium'});
  for(const row of rows){
   const entry=element('li'),xp='+'+number(row.xp)+' XP';
   entry.append(privateText('strong','#'+row.rank+'/'+row.field),element('span',row.won?'Vitória':'Partida concluída'),
    element('small',namesByCategory[group(row)]),privateText('time',dates.format(row.completedAt)),privateText('b',xp),
    element('small',row.kills+' · '+clock(row.survival),{title:'Eliminações · Sobrevivência'}));
   list.append(entry);
  }
  body.append(list);
 }
 function achievements(){
  const list=element('ul',null,{class:'progAchievements'});
  for(const a of R.achievements){
   const row=profile.achievements.find(p=>p.id===a.id),desc=element('div');
   desc.append(element('strong',a.name),element('small',a.desc));
   const progress=element('div');
   progress.append(element('small',row.unlockedAt!==null?'Desbloqueado':(a.reward==='title'?'Título':'Emblema')),
    privateText('small',number(row.progress)+' / '+number(a.goal)));
   const item=element('li');item.append(icon(a.glyph),desc,progress);list.append(item);
  }
  body.append(list);
 }
 function collection(){
  const slots={skin:['Skins',SKINS],back:['Costas',[{id:'signature',name:'Manto da skin'},{id:'none',name:'Sem acessório'},...EmberIdentity.backs]],
   trail:['Rastros',TRAILS],dance:['Dancinhas',DANCES]};
  if(profile.development)body.append(element('p','Cosméticos de avaliação liberados neste ambiente.'));
  for(const [key,[label,items]] of Object.entries(slots)){
   const equipped=items.find(item=>item.id===profile.appearance[key]);
   const count=profile.owned.filter(item=>item.slot===key).length;
   const detail=element('details',null,{class:'progCollection'}),summary=element('summary',null,{class:'progCollectionRow'});
   summary.append(element('strong',label),element('span',equipped?.name||'Nenhum'),
    privateText('span',number(count)+' / '+items.length));
   const list=element('ul',null,{class:'progCollectionItems'});
   for(const item of items){
    const owned=profile.owned.some(entitlement=>entitlement.slot===key&&entitlement.item===item.id);
    const access=owned?'Possuído':profile.allowed[key].includes(item.id)?'Liberado para avaliação':'Bloqueado';
    const entry=element('li');
    entry.append(element('span',item.name),element('small',(item.id===equipped?.id?'Equipado · ':'')+access));
    list.append(entry);
   }
   detail.append(summary,list);body.append(detail);
  }
  const adorned=R.achievements.filter(a=>profile.achievements.some(row=>row.id===a.id&&row.unlockedAt!==null));
  body.append(element('h3','Recompensas de conquistas'));
  if(adorned.length)body.append(metricGrid(adorned.map(a=>[a.name,tr(a.reward==='title'?'Título':'Emblema')])));
  else body.append(element('p','Nenhuma recompensa desbloqueada.'));
  body.append(button('Abrir vestiário',()=>{dialog.close();cosOpenTab('vestiario');}));
 }
 function leaderboard(){
  filters(true);
  const legend=element('div',null,{class:'progDivisions'});
  R.divisions.forEach((item,i)=>{
   const label=element('span');label.append(icon(i),element('small',item.name));legend.append(label);
  });
  body.append(legend);
  if(!board||board.mode!==mode){body.append(element('p','Consultando classificação…'));return;}
  if(board.error){body.append(element('p','Classificação indisponível.'),button('Tentar novamente',loadBoard));return;}
  if(!board.enabled)body.append(element('p','Pontuação competitiva desativada neste servidor.'));
  if(!board.leaders.length){body.append(element('p','Ainda não há resultados competitivos elegíveis.'));return;}
  if(profile)body.append(element('p',board.self?'Sua posição · #'+board.self.place:'Sem classificação'));
  const list=element('ol',null,{class:'progHistory progLeaderboard'});
  for(const entry of board.leaders){
   const li=element('li');
   if(entry.own)li.classList.add('own');
   li.append(privateText('strong','#'+entry.place),icon(entry.division),privateText('span',entry.name),privateText('b',number(entry.rating)));
   list.append(li);
  }
  body.append(list);
 }
 function loadBoard(){
  const requestId=++boardRequest;
  board=null;render();
  void request('leaderboard?mode='+mode).then(result=>{
   if(requestId===boardRequest){board=result;if(section==='board'&&dialog.open)render();}
  }).catch(()=>{
   if(requestId===boardRequest){board={mode,error:true};if(section==='board'&&dialog.open)render();}
  });
 }
 const panels={profile:['Perfil',career],stats:['Estatísticas',statistics],history:['Histórico',history],
  achievements:['Conquistas',achievements],collection:['Coleção',collection],board:['Classificação',leaderboard]};
 function render(){
  if(!profile&&section!=='profile'&&section!=='board')section='profile';
  tabs.replaceChildren();
  for(const [key,[label]] of Object.entries(panels)){
   if(!profile&&key!=='profile'&&key!=='board')continue;
   const node=button(label,()=>{section=key;notice('');body.scrollTop=0;if(key==='board')loadBoard();else render();});
   if(key===section)node.setAttribute('aria-current','page');
   tabs.append(node);
  }
  body.replaceChildren();panels[section][1]();
 }
 $('teamMode')?.addEventListener('change',syncLobby);
 $('profileEdit').onclick=()=>{section='profile';mode=currentFormat();render();dialog.showModal();void refresh();};
 function receipt(data){
  if(!profile||!Number.isSafeInteger(data.xp)||data.xp<=0||data.xp>10000||
     data.ratingDelta!==null&&!Number.isSafeInteger(data.ratingDelta))return;
  reward.hidden=false;reward.textContent='+'+number(data.xp)+' XP'+(data.ratingDelta!==null?' · '+(data.ratingDelta>=0?'+':'')+number(data.ratingDelta)+' CP':'');
  const a=R.achievements.find(item=>item.id===data.unlocked?.[0]);
  if(a)showToast(tr('Conquista desbloqueada')+' · '+tr(a.name));
  profile.xp+=data.xp;Object.assign(profile,R.level(profile.xp));syncLobby();
 }
 function resetReceipt(){reward.hidden=true;reward.textContent='';}
 window.EmberProgression=Object.freeze({avatar(emblem){const badge=R.achievements.find(item=>item.id===emblem);return badge?icon(badge.glyph):null;},get connected(){return !!profile;},get lobbyProfile(){return profile?{name:profile.name,level:profile.level,title:profile.title,emblem:profile.emblem}:null;},get guestName(){return guest?.name??savedProfileName;},flush,receipt,resetReceipt});
 void refresh();
})();

