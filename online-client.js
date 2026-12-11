(function bindOnline(){
  'use strict';
  const S=globalThis.EmberNet;
  if(!S)return;

  const urlField=$('onlineUrl'),nameField=$('onlineName'),status=$('onlineStatus'),waitLabel=wait.querySelector('.muted');
  const localDefault=location.protocol==='file:'?'ws://localhost:3000':
    (location.protocol==='https:'?'wss://':'ws://')+location.host;
  const settingsKey='emberland-multiplayer-v1';
  const modeChoices=[...document.querySelectorAll('input[name=gameMode]')];
  const playButton=$('brStart'),privateJoin=$('privateJoin'),codeField=$('privateCode'),modeNotice=$('modeNotice');
  const privatePanel=$('privateRoom'),privateOwner=$('privateOwner'),privateStart=$('privateStart');
  let selectedMode='public';
  const feedback=$('sanctuaryFeedback'),labels=$('labels'),expressions=$('rivalExpressions');
  const labelParent=labels.parentNode,labelAnchor=expressions.nextSibling;

  function sanctuaryLabels(show){
    if(show){feedback.append(labels,expressions);feedback.hidden=false;}
    else if(labels.parentNode===feedback){
      labelParent.insertBefore(labels,labelAnchor);labelParent.insertBefore(expressions,labelAnchor);feedback.hidden=true;
    }
  }
  try{
    const saved=JSON.parse(localStorage.getItem(settingsKey)||'{}');
    if(typeof saved.url==='string')urlField.value=saved.url;
    if(typeof saved.name==='string')nameField.value=saved.name;
    if(modeChoices.some(radio=>radio.value===saved.mode))selectedMode=saved.mode;
  }catch{}
  if(!urlField.value)urlField.value=localDefault;
  function saveSettings(){
    try{localStorage.setItem(settingsKey,JSON.stringify({url:urlField.value.trim(),name:nameField.value.trim(),mode:selectedMode}));}catch{}
  }
  urlField.addEventListener('change',saveSettings);
  nameField.addEventListener('change',saveSettings);
  function notice(message=''){
    modeNotice.hidden=!message;modeNotice.textContent=message;
  }
  function syncModes(){
    for(const radio of modeChoices)radio.checked=radio.value===selectedMode;
    privateJoin.hidden=selectedMode!=='custom';
    playButton.firstElementChild.textContent=selectedMode==='custom'?'CRIAR SALA':'JOGAR';
  }
  for(const radio of modeChoices)radio.addEventListener('change',()=>{
    selectedMode=radio.value;notice();syncModes();saveSettings();
  });
  codeField.addEventListener('input',()=>{codeField.value=codeField.value.replace(/[^0-9]/g,'').slice(0,4);notice();});
  privateJoin.addEventListener('submit',event=>{
    event.preventDefault();
    if(phaseBR==='lobby'&&selectedMode==='custom'&&/^[0-9]{4}$/.test(codeField.value))connect({mode:'custom',operation:'join',code:codeField.value});
  });
  privateStart.addEventListener('click',()=>{
    if(!waiting()||online.waitState?.owner!==online.id||online.waitState?.mode!=='custom')return;
    if(transmit({type:'startMatch',fillBots:$('privateFillBots').checked}))privateStart.disabled=true;
  });
  syncModes();

  const base={
    warm:setupWarmup,start:startMatch,lobby,play:playTick,spectate:spectateFrame,
    moveWatch:followContestant,viewers:viewerCount,basic:basicAttack,skill:startSkill,
    interact:startLootInteraction,cancel:cancelChestHold,release:releaseLootInteraction,potion:usePotion,
    dance:cosUseDance,emoji:cosUseEmoji
  };
  const online={
    mode:'idle',socket:null,id:null,layout:null,latest:null,snapshots:[],
    roster:new Map(),mobs:new Map(),actors:new Map(),loot:new Map(),events:[],
    unacked:[],seq:0,attackSeq:0,prediction:null,fixX:0,fixY:0,viewTick:0,sent:0,
    timer:0,connectionTimer:0,gearKey:null,latestAt:0,waitState:null,finished:false,
    playerRows:new Map(),mobRows:new Map(),shotRows:new Map(),dead:new Set(),aspect:0,request:null
  };
  const playing=()=>online.mode==='playing';
  const waiting=()=>online.mode==='connecting'||online.mode==='waiting';
  const practice=()=>online.mode==='waiting'&&!online.layout&&!!online.latest;
  const simulated=()=>playing()||practice();
  globalThis.EmberOnline=Object.freeze({
    get active(){return playing();},get waiting(){return waiting();},get practice(){return practice();},
    get tick(){return online.latest?.tick??0;},get id(){return online.id;},
    contestants(){return [...online.roster.keys()].filter(id=>id!==online.id&&!online.dead.has(id)).map(id=>getActor(id));},
    contestant(id){return online.roster.has(id)&&!online.dead.has(id);},
    warmFrame(dt){netFrame(dt,false,true);}
  });

  function serverURL(value){
    const text=value.trim()||localDefault;
    const url=new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text)?text:(location.protocol==='https:'?'wss://':'ws://')+text);
    if(url.protocol==='https:')url.protocol='wss:';
    if(url.protocol==='http:')url.protocol='ws:';
    if(!['ws:','wss:'].includes(url.protocol)||url.username||url.password||url.hash)throw Error('URL inválida');
    return url.href;
  }

  function transmit(message){
    const socket=online.socket;
    if(socket?.readyState===WebSocket.OPEN&&socket.bufferedAmount<64*1024){
      socket.send(JSON.stringify({...message,...(message.type==='join'?{}:{status:online.layout?S.IN_MATCH:S.WAITING})}));return true;
    }
    return false;
  }

  function disconnect(){
    const socket=online.socket;online.socket=null;
    clearTimeout(online.connectionTimer);clearInterval(online.timer);
    if(socket&&socket.readyState<2)socket.close();
    online.mode='idle';online.id=null;online.layout=null;online.latest=null;online.finished=false;online.request=null;
    privatePanel.hidden=privateOwner.hidden=true;privateStart.disabled=false;
    online.snapshots=[];online.events=[];online.unacked=[];online.seq=0;online.attackSeq=0;
    online.prediction=null;online.actors.clear();online.loot.clear();online.waitState=null;online.pending=null;
    online.fixX=online.fixY=online.viewTick=online.sent=0;online.gearKey=null;online.waitArrived=0;
    online.lastRoll=null;online.watched=null;online.lastVisual=0;online.hudAt=0;online.aspect=0;
    online.roster.clear();online.mobs.clear();clearStream();sanctuaryLabels(false);
  }

  function returnToModes(message){
    disconnect();base.lobby();syncModes();notice(message);status.textContent='Indisponível';
  }

  function startSolo(){
    disconnect();notice();focusGameplay();requestTouchLandscape();audioUnlock();base.start();
    status.textContent='Solo offline';
  }

  function fallback(reason='Servidor indisponível'){
    const wasPlaying=playing()&&phaseBR==='match';
    const wasWaiting=waiting()&&phaseBR==='warmup';
    const wasPracticing=practice();
    const wasSpectating=playing()&&phaseBR==='spectate';
    if(wasWaiting&&online.request?.mode==='custom'){
      returnToModes('Servidor indisponível. Confira a conexão para usar salas personalizadas.');
      return;
    }
    disconnect();
    status.textContent='Solo offline';status.title=reason;
    waitLabel.textContent='Solo offline · rivais simulados · sem dano';
    if(wasPlaying){
      base.lobby();base.warm();base.start();
      showToast('Conexão encerrada · nova partida Solo');
    }else if(wasWaiting){
      if(wasPracticing){bots=[];enemiesLive=[];clearInput();freeNeutral();resetRivalEffects();}
      $('waitTime').textContent='Preparando partida Solo';
    }else if(wasSpectating){
      base.lobby();
    }
  }

  function clearStream(){
    online.playerRows=new Map();online.mobRows=new Map();online.shotRows=new Map();online.dead=new Set();
  }

  function text(node,value){if(node.textContent!==value)node.textContent=value;}

  function showWaiting(){
    if(!waiting()||phaseBR!=='warmup')return;
    const state=online.waitState;
    if(state?.mode==='custom'){
      privatePanel.hidden=false;privateOwner.hidden=state.owner!==online.id;
      text($('privateRoomCode'),state.code||'');
      text($('waitCount'),'Sala personalizada · '+state.players+'/'+S.ROOM_SIZE);
      text($('waitTime'),state.owner===online.id?'Inicie quando todos estiverem prontos':'Aguardando o dono iniciar a partida');
      text(waitLabel,'Santuário online · pratique sem dano');
      return;
    }
    privatePanel.hidden=true;
    if(state){
      const seconds=Math.max(0,state.seconds-(performance.now()-online.waitArrived)/1000);
      text($('waitCount'),'Jogadores conectados: '+state.players+'/'+S.ROOM_SIZE);
      text($('waitTime'),seconds>0?'Procurando jogadores online... '+Math.ceil(seconds)+' s':'Preparando a arena online');
      text(waitLabel,'Santuário online · pratique sem dano');
    }else{
      const custom=online.request?.mode==='custom';
      text($('waitCount'),custom?'Conectando à sala personalizada':'Procurando jogadores online...');
      text($('waitTime'),custom?'Aguardando o servidor':'Buscando uma sala');
      text(waitLabel,custom?'Santuário dos sobreviventes':'Entraremos no Solo se o servidor estiver indisponível.');
    }
  }

  function connect(request={mode:'public'}){
    disconnect();notice();saveSettings();online.request=request;online.mode='connecting';
    status.textContent='Conectando…';base.warm();
    if(phaseBR!=='warmup'){disconnect();return;}
    showWaiting();
    let socket;
    try{socket=new WebSocket(serverURL(urlField.value));}catch{fallback();return;}
    online.socket=socket;
    online.connectionTimer=setTimeout(()=>{if(online.socket===socket&&online.mode==='connecting')fallback();},2300);
    socket.onopen=()=>{
      if(online.socket!==socket)return;
      transmit({type:'join',version:S.VERSION,...request,profile:{
        name:nameField.value,skin:cosProfile.skin,trail:cosProfile.trail,dance:cosProfile.dance,
        skinTone:freeLook.skin,hair:freeLook.hair,cloth:freeLook.cloth
      }});
    };
    socket.onmessage=event=>{
      if(online.socket!==socket)return;
      let data;
      try{data=JSON.parse(event.data);}catch{return;}
      if(!data||typeof data!=='object')return;
      if(data.type==='roomError'&&waiting()){
        returnToModes(data.message||'Sala indisponível.');return;
      }
      if(data.type==='welcome'&&data.version===S.VERSION){
        clearTimeout(online.connectionTimer);
        online.mode='waiting';online.id=data.id;online.waitState=data.wait;online.waitArrived=performance.now();
        online.roster=new Map(data.roster.map(a=>[a.id,a]));online.geometry=S.sanctuaryCollider();
        status.textContent='Sala online';showWaiting();
        if(request.mode==='public')online.connectionTimer=setTimeout(()=>{if(online.socket===socket&&waiting())fallback();},22000);
      }else if(data.type==='waiting'&&online.mode==='waiting'){
        online.waitState=data;online.waitArrived=performance.now();showWaiting();
      }else if(data.type==='roster'&&online.mode==='waiting'&&!online.layout){
        for(const row of data.add||[])online.roster.set(row.id,row);
        for(const id of data.remove||[])online.roster.delete(id);
      }else if(data.type==='start'&&online.mode==='waiting'&&data.status===S.IN_MATCH){
        clearTimeout(online.connectionTimer);online.layout=data;
        online.roster=new Map(data.roster.map(a=>[a.id,a]));
        online.mobs=new Map(data.mobs.map(m=>[m.id,m]));
        online.geometry=S.collider(data.walls,data.half);
        online.latest=null;online.snapshots=[];online.events=[];online.unacked=[];online.pending=null;
        online.prediction=null;online.fixX=online.fixY=0;online.gearKey=null;
        online.actors.clear();online.loot.clear();clearStream();
      }else if(data.type==='state'&&(online.layout?data.status===S.IN_MATCH:
        online.mode==='waiting'&&data.status===S.WAITING))readState(data);
    };
    socket.onerror=()=>{if(online.socket===socket&&waiting())fallback();};
    socket.onclose=event=>{
      if(online.socket!==socket)return;
      if(online.finished&&phaseBR!=='spectate'){disconnect();return;}
      fallback(event.reason||'Conexão com o servidor encerrada');
    };
  }

  function startInputTimer(){
    clearInterval(online.timer);online.timer=setInterval(netInput,1000/S.HZ);
  }

  function sanctuary(state,self){
    Object.assign(hero,{x:self.x,y:self.y,a:self.a,netViewers:0});
    cam=[hero.x,hero.y];camReset(true);
    online.viewTick=Math.max(0,state.tick-S.BUFFER_TICKS);online.sent=performance.now();
    sanctuaryLabels(true);updateRegion(true);startInputTimer();
  }

  function scene(state,self){
    clearTimeout(online.connectionTimer);online.mode='playing';sanctuaryLabels(false);focusGameplay();
    privatePanel.hidden=privateOwner.hidden=true;
    const oldRandom=Math.random,liveBiome=biomeAt;
    phaseBR='loading';clearInput();resetAudience();cosClearSession();cosRewarded=false;mechReset();gfReset();
    try{
      Math.random=S.worldRandom();biomeAt=brBaseBiomeAt;worldBR(online.layout.seed);
    }finally{Math.random=oldRandom;biomeAt=liveBiome;}
    carveBR24();makeMap();freeNeutral();
    bots=[];enemiesLive=[];caches=[];drops=[];feed=[];eliminations=0;placeBR=0;picked=0;matchEnded=false;protect=0;
    Object.assign(hero,{x:self.x,y:self.y,a:self.a,netViewers:0});
    cam=[hero.x,hero.y];camReset(true);
    online.viewTick=state.tick;online.sent=performance.now();online.hudAt=0;
    phaseBR='match';paused=false;wait.hidden=waitFooter.hidden=true;
    $('eclipseLobby').hidden=true;$('overlay').hidden=false;$('brEnd').hidden=true;$('mapModal').hidden=true;
    $('brFeed').textContent='';updateRegion(true);deviceApply();
    showToast('Partida online · '+online.layout.count+' sobreviventes');
    startInputTimer();
  }

  function estimate(now=performance.now()){
    return online.latest?online.latest.tick+S.clamp((now-online.latestAt)/(1000/S.HZ),0,4):0;
  }

  function predictedState(self){
    return {x:self.x,y:self.y,a:self.a,hop:self.hop,dead:self.dead,root:self.root,slow:self.slow,
      action:self.ac?{speed:self.ac.speed}:null,motion:self.motion?{...self.motion}:null};
  }

  function intent(){
    if(paused&&!practice()||!movementInputAllowed()||heroOut)return {x:0,y:0};
    const movement=heroMoveInput();
    return {x:movement.direction[0]*movement.strength,y:movement.direction[1]*movement.strength};
  }

  function netInput(){
    if(!simulated()||!online.prediction)return;
    if(phaseBR==='spectate'){
      const aspect=cv.width/Math.max(1,cv.height);
      if(Math.abs(aspect-online.aspect)>.02&&transmit({type:'view',aspect}))online.aspect=aspect;
      return;
    }
    if(heroOut||(!practice()&&phaseBR!=='match'))return;
    const now=performance.now(),aspect=cv.width/Math.max(1,cv.height);
    const changed=Math.abs(aspect-online.aspect)>.02;
    const input={seq:++online.seq,...intent()};
    if(transmit({type:'input',...input,...(changed?{aspect}:{})})){
      if(changed)online.aspect=aspect;
      online.unacked.push(input);
      if(online.unacked.length>45)online.unacked.shift();
      S.walk(online.prediction,input,online.geometry,online.latest.tick+online.unacked.length);
      online.sent=now;
    }
  }

  function reconcile(self,tick,snap){
    online.unacked=online.unacked.filter(m=>m.seq>self.ack);
    const before=online.prediction,state=predictedState(self);
    for(let i=0;i<online.unacked.length;i++)S.walk(state,online.unacked[i],online.geometry,tick+i+1);
    if(snap){online.fixX=online.fixY=0;hero.x=state.x;hero.y=state.y;}
    else if(before){
      online.fixX+=before.x-state.x;
      online.fixY+=before.y-state.y;
    }
    online.prediction=state;
  }

  function actionFrom(row,at){
    if(row.roll>at)return {kind:'dive',dur:.50,time:.50-(row.roll-at)/S.HZ,fired:false,net:true};
    const a=row.ac;
    if(!a)return null;
    const skill=a.slot<0?null:a.slot===3?mechArmor({id:a.armorId,rank:0}):weaponLootSkills(a.wid)[a.slot];
    const w=WEAPONS[a.wid],moves=arenaBasicMoves(w);
    const out={kind:skill?'ability':'slash',skill,combo:!skill&&!!moves,move:!skill?moves?.[a.index]:null,
      profile:weaponProfile(w,'human'),target:[a.tx,a.ty],angle:a.angle,index:a.index,
      time:Math.max(0,(at-a.start)/S.HZ),release:(a.fire-a.start)/S.HZ,dur:(a.end-a.start)/S.HZ,
      fired:at>=a.fire,net:true,sequence:a.sequence};
    return out;
  }

  function syncSelf(self,time){
    const key=[self.w?.id,self.w?.rank,self.r?.id,self.r?.rank].join('/');
    if(key!==online.gearKey){
      online.gearKey=key;equipped=self.w;armor=self.r;wid=equipped?.id??bare;weaponRank=equipped?.rank||0;
      freeBare();
      if(armor){Object.keys(outfit).forEach(k=>outfit[k]=ARM[armor.id].out);outfit.head=-1;}
      weaponVisible=!!equipped;
      if(practice())loadSkills(true);else loadSkills();
    }
    if(online.pending&&self.ac?.sequence===online.pending.seq)online.pending=null;
    const predicted=online.pending&&performance.now()<online.pending.until;
    resource=Math.max(0,self.mp-(predicted?online.pending.cost:0));
    stats.hp=self.hp;stats.pots=self.pots;eliminations=self.kills;
    cooldowns=self.cd.map(n=>Math.max(0,(n-time)/S.HZ));
    hero.slowUntil=t+Math.max(0,(self.slow-time)/S.HZ);hero.rootedUntil=t+Math.max(0,(self.root-time)/S.HZ);
    hero.silencedUntil=t+Math.max(0,(self.silence-time)/S.HZ);hero.netViewers=self.viewers;
    stealthTime=Math.max(0,(self.veil-time)/S.HZ);
    shieldTime=Math.max(0,(self.fort-time)/S.HZ);
    if(!predicted&&(self.ac||self.roll>time)){
      const incoming=actionFrom(self,time);
      if(incoming&&action&&incoming.sequence&&incoming.sequence===action.sequence)incoming.time=Math.max(incoming.time,action.time);
      action=incoming;sheathed=false;
    }else if(!predicted&&!(action?.kind==='dive'&&!action.net))action=null;
    const bar=$('chestProgress');
    if(chestHold&&self.hold?.id===chestHold.cache.id){
      const percent=S.clamp((time-self.hold.start)/(S.HZ*.8),0,1);
      bar.hidden=false;bar.style.setProperty('--hold',(percent*360)+'deg');bar.setAttribute('aria-valuenow',Math.round(percent*100));
    }else if(chestHold?.cache.used)base.cancel();
  }

  function syncLoot(frame){
    const delta=frame.loot;
    if(!delta)return;
    for(const id of delta.drop||[]){
      if(chestHold?.cache.id===id)cancelChestHold();
      online.loot.delete(id);
    }
    for(const record of delta.set||[]){
      const c=online.loot.get(record.id)||{};
      Object.assign(c,record);
      if(Object.hasOwn(record,'used')){
        c.used=!!record.used;
        if(record.type==='chest'||c.type==='chest')c.openedAt=c.used?t-(frame.tick-record.used)/S.HZ:null;
      }else if(c.type==='chest'&&c.openedAt===undefined)c.openedAt=null;
      if(record.origin&&record.land>frame.tick){
        const [x,y]=record.origin;
        c.netFlight=record;
        c.flight={x,y,z:heightAt(x,y)+.62,age:0,duration:(record.land-record.flightStart)/S.HZ,rotation:record.id*.21};
      }
      online.loot.set(c.id,c);
    }
    caches=[...online.loot.values()];
  }

  function applyRows(previous,delta,tuple=false){
    if(!delta)return previous;
    const next=new Map(previous);
    for(const id of delta.drop||[])next.delete(id);
    for(const row of delta.set||[]){
      if(tuple)next.set(row[0],row);
      else next.set(row.id,{...next.get(row.id),...row});
    }
    return next;
  }

  function readState(frame){
    if(online.latest&&frame.tick<=online.latest.tick)return;
    const first=!online.latest;
    online.playerRows=applyRows(online.playerRows,frame.players);
    online.mobRows=applyRows(online.mobRows,frame.mobs,true);
    online.shotRows=applyRows(online.shotRows,frame.shots);
    if(frame.dead)online.dead=new Set(frame.dead);
    const self=online.playerRows.get(online.id);
    if(!self)return;
    frame.players=online.playerRows;frame.mobs=online.mobRows;frame.shots=online.shotRows;
    frame.zone=frame.zone||online.latest?.zone;
    if(!Object.hasOwn(frame,'winner'))frame.winner=online.latest?.winner||null;
    frame.events=frame.events||[];
    online.latest=frame;online.latestAt=performance.now();
    if(first&&frame.status===S.WAITING)sanctuary(frame,self);
    else if(waiting()&&frame.status===S.IN_MATCH)scene(frame,self);
    online.snapshots.push(frame);
    while(online.snapshots.length>4&&online.snapshots[1].tick<=online.viewTick)online.snapshots.shift();
    if(online.snapshots.length>65)online.snapshots.shift();
    const blink=frame.events.some(e=>e.type==='blink'&&e.actor===online.id);
    reconcile(self,frame.tick,blink);
    syncLoot(frame);
    online.events.push(...frame.events);
    if(frame.events.some(e=>e.type==='rejected'&&e.actor===online.id&&e.sequence===online.pending?.seq)){
      online.pending=null;action=null;
    }
    if(simulated())syncSelf(self,frame.tick);
    if(phaseBR==='match'){
      if(self.dead||frame.winner===online.id){
        updateActors(0,frame,frame,0,frame.tick);
        const won=frame.winner===online.id;
        hero.netRank=self.rank;endMatch(won,getActor(self.watch));
        placeBR=self.rank||1;$('resultRank').textContent='#'+placeBR+'/'+online.layout.count;
      }
    }
    if(frame.stage==='finished')online.finished=true;
    if(playing()&&performance.now()-online.hudAt>=145){online.hudAt=performance.now();updateHud();}
    dirty=true;
  }

  function getActor(id,meta=null){
    if(id===online.id)return hero;
    let a=online.actors.get(id);
    if(a)return a;
    const entry=online.roster.get(id);
    if(entry){
      a={id,name:entry.profile.name,netProfile:entry.profile,bot:true,kind:'Rival',hp:120,max:120,
        phase:0,blend:0,run:0,netMotes:[],dead:false};
    }else if(meta){
      a={id,name:meta.name,kind:meta.kind,max:meta.max,elite:meta.elite,giant:meta.giant,walk:0,mobGait:0,dead:false};
    }else return null;
    online.actors.set(id,a);return a;
  }

  function stamp(visual,at){
    if(!visual||at>=visual.end)return null;
    return {id:visual.id,start:t-(at-visual.start)/S.HZ,until:t+(visual.end-at)/S.HZ};
  }

  function trail(a,d,dt){
    a.netMotes=a.netMotes.filter(p=>(p.age+=dt)<.75);
    if(d<.022||t<(a.nextMote||0))return;
    const name=a.netProfile.trail;
    const item=TRAILS.find(v=>v.id===name&&v.id!=='none');
    if(!item)return;
    const x=a.x-Math.sin(a.a)*.35,y=a.y-Math.cos(a.a)*.35;
    a.netMotes.push({x,y,z:heightAt(x,y)+.05,age:0,color:item.color});a.nextMote=t+.067;
  }

  function updateActors(dt,earlier,later,mixAt,at){
    for(const previous of bots)previous.netInView=false;
    bots=[];
    for(const row of earlier.players.values()){
      if(row.id===online.id)continue;
      const other=later.players.get(row.id)||row,a=getActor(row.id);
      if(!a)continue;
      const x=S.lerp(row.x,other.x,mixAt),y=S.lerp(row.y,other.y,mixAt),fresh=!Number.isFinite(a.x);
      const d=fresh?0:Math.hypot(x-a.x,y-a.y);
      Object.assign(a,{x,y,a:S.angleMix(row.a,other.a,mixAt),hp:row.hp,dead:row.dead,hop:S.lerp(row.hop,other.hop,mixAt),
        netInView:true,netViewers:row.viewers,slowUntil:t+Math.max(0,(row.slow-at)/S.HZ),veilUntil:t+Math.max(0,(row.veil-at)/S.HZ),
        weapon:row.w,armor:row.r,ci:freeStyle(row.w?.id),atk:actionFrom(row,at),netDance:stamp(row.emote,at),emoji:stamp(row.emoji,at),netWinner:earlier.winner===row.id});
      if(a.atk)a.drawUntil=t+1.8;
      if(dt>0){updateActorGait(a,d,dt);trail(a,d,dt);}
      bots.push(a);
    }
    const wildlife=[];
    for(const row of earlier.mobs.values()){
      const other=later.mobs.get(row[0])||row;
      const meta=online.mobs.get(row[0])||(row[0]==='boss'?{name:'Colosso do Eclipse',kind:'Guardião',max:320,elite:true,giant:true}:null);
      const a=getActor(row[0],meta);
      if(!a)continue;
      const x=S.lerp(row[1],other[1],mixAt),y=S.lerp(row[2],other[2],mixAt);
      const d=Number.isFinite(a.x)?Math.hypot(x-a.x,y-a.y):0;
      Object.assign(a,{x,y,a:S.angleMix(row[3],other[3],mixAt),hp:row[4],dead:!!row[5],
        slowUntil:t+Math.max(0,(row[6]-at)/S.HZ),flash:(a.gfFlash||0)>gfClock?.2:0});
      a.mobGait=S.lerp(a.mobGait,S.clamp(d/Math.max(.01,dt*2.7),0,1),.28);
      a.walk+=d*4;wildlife.push(a);
    }
    enemiesLive=[...bots,...wildlife];
  }

  function renderPackets(a,b,f,at){
    arenaAttacks.length=0;
    for(const p of a.shots.values()){
      const q=b.shots.get(p.id)||p;
      if(p.owner===online.id)continue;
      arenaAttacks.push({...p,x:S.lerp(p.x,q.x,f),y:S.lerp(p.y,q.y,f),
        age:Math.max(0,(at-p.start)/S.HZ),delay:Math.max(0,(p.at-p.start)/S.HZ)});
    }
    for(const p of online.latest.shots.values()){
      if(p.owner!==online.id)continue;
      arenaAttacks.push({...p,age:Math.max(0,(estimate()-p.start)/S.HZ),delay:Math.max(0,(p.at-p.start)/S.HZ)});
    }
  }

  function effects(viewTick){
    const events=[];
    for(const e of online.events){
      const own=e.actor===online.id;
      if(!own&&e.tick>viewTick){events.push(e);continue;}
      const who=online.actors.get(e.actor);
      const x=e.x,y=e.y;
      if(e.type==='impact'&&distBR(e,arenaViewer())<29){
        pushFX('arenaBurst',x,y,e.r,.33,0,{shape:e.shape,angle:e.angle,arc:e.arc,radius:e.radius,tint:e.tint,attackStyle:e.style});
        if(e.style==='meteor')pushFX('meteor',x,y,e.r,1.05,0,{delay:.32,hit:true,visualOnly:true});
        if(e.style==='tornado'||e.style==='ice')pushFX(e.style,x,y,e.radius,.55);
      }else if(e.type==='practiceHit'){
        if(gfHitSparks.length>=18)gfHitSparks.shift();
        gfHitSparks.push({x,y,z:heightAt(x,y)+1,start:gfClock,col:e.tint||'#ffca72'});
      }else if(e.type==='hit'){
        const target=own?hero:who;
        if(target)target.gfFlash=gfClock+.13;
        if(distBR(e,arenaViewer())<22){
          const z=heightAt(x,y)+(target?.giant?2.2:1.51);
          if(damageTexts.length>=24)damageTexts.shift();
          damageTexts.push({x,y,z,value:Math.ceil(e.amount),crit:false,age:0});
          if(gfHitSparks.length>=18)gfHitSparks.shift();
          gfHitSparks.push({x,y,z:z-.5,start:gfClock,col:gfColor(e.style)});
          if(own||e.source===online.id)combatShake=Math.max(combatShake,.48);
        }
      }else if(e.type==='elimination'){
        const source=e.sourceName||online.roster.get(e.source)?.profile.name||'Arena';
        const target=own?'Você':online.roster.get(e.actor)?.profile.name||'Sobrevivente';
        if(!own)logBR((e.source===online.id?'Você':source)+' eliminou '+target);
      }else if(e.type==='collect'&&own){
        if(e.item.kind==='fragment'){cosProfile.embers+=e.item.amount;cosSave();}
        else{picked++;audioFX(e.item.kind==='potion'?'heal':'coin');}
      }else if(e.type==='chest'){
        const c=online.loot.get(e.id);
        if(c){c.used=true;c.openedAt=t;}
        if(distBR(e,arenaViewer())<10)audioFX('chest');
        if(own)base.cancel();
      }else if(e.type==='blink'&&distBR(e,arenaViewer())<24){
        pushFX('castLine',x,y,.20,.3,0,{to:[e.tx,e.ty],color:e.tint||'#bcb4ff'});
        pushFX('stealthSmoke',e.tx,e.ty,.80,.45);
      }else if(e.type==='pull'&&distBR(e,arenaViewer())<24){
        pushFX('chainPull',x,y,.70,.4,0,{from:[e.tx,e.ty]});
      }else if(e.type==='potion'||e.type==='attack'){
        if(distBR(e,arenaViewer())<12){
          if(e.type==='potion')audioFX('heal');
          else if(!own||action?.skill){
            if(e.style==='longArrow')audioFX('bow');
            else if(e.style==='fireball'||e.style==='arcaneDart')audioFX('magic');
            else sound('impact',e.style);
          }
        }
      }else if(e.type==='boss')logBR('O Colosso despertou');
    }
    online.events=events.slice(-100);
  }

  function interpolate(dt){
    const snapshots=online.snapshots;
    if(!snapshots.length)return;
    const last=online.latest.tick,now=estimate();
    const desired=Math.min(last,now-S.BUFFER_TICKS);
    if(desired>online.viewTick)online.viewTick=Math.min(desired,online.viewTick+dt*S.HZ*1.45);
    const at=online.viewTick;
    let a=snapshots[0],b=a;
    for(const s of snapshots){
      b=s;
      if(s.tick>=at)break;
      a=s;
    }
    const f=b.tick>a.tick?S.clamp((at-a.tick)/(b.tick-a.tick),0,1):0;
    if(playing()){
      zone={x:S.lerp(a.zone.x,b.zone.x,f),y:S.lerp(a.zone.y,b.zone.y,f),r:S.lerp(a.zone.r,b.zone.r,f)};
      matchTime=now/S.HZ;
    }
    updateActors(dt,a,b,f,at);
    renderPackets(a,b,f,at);effects(at);
    for(const c of caches){
      const flying=c.netFlight;
      if(!flying||!c.flight)continue;
      c.flight.age=Math.max(0,(at-flying.flightStart)/S.HZ);
      if(at>=flying.land)c.flight=null;
    }
  }

  function netFrame(dt,spectator=false,inSanctuary=false){
    t+=dt;
    advanceCombatEffects(dt);damageTexts=damageTexts.filter(f=>(f.age+=dt)<.8);
    fx=fx.filter(f=>(f.age+=dt)<f.duration);
    interpolate(dt);
    if(spectator){
      if(!isLiveContestant(spectatorTarget))followContestant(chooseWatchTarget(hero,lastEliminator));
      if(spectatorTarget?.netInView){
        cam=mix(cam,[spectatorTarget.x,spectatorTarget.y],1-Math.exp(-dt*10));
        updateRegion(false,spectatorTarget);
      }
      updateSpectatorControls();dirty=true;return;
    }
    const p=online.prediction;
    if(p){
      const partial=S.clamp((performance.now()-online.sent)/1000,0,S.STEP);
      const visual={...p};
      S.walk(visual,intent(),online.geometry,online.latest.tick+online.unacked.length+partial*S.HZ,partial);
      online.fixX*=Math.exp(-dt*13);online.fixY*=Math.exp(-dt*13);
      const x=hero.x,y=hero.y;
      hero.x=visual.x+online.fixX;hero.y=visual.y+online.fixY;hero.hop=visual.hop||0;
      if(!action)hero.a=visual.a;
      const movement=Math.hypot(hero.x-x,hero.y-y);
      hero.vx=dt>0?(hero.x-x)/dt:0;hero.vy=dt>0?(hero.y-y)/dt:0;
      updateHeroGait(movement,dt);
      if(cosEmote&&(movement>.01||action))cosEmote=null;
    }
    if(inSanctuary&&keys[' ']&&!action&&!online.spaceWasDown)action={kind:'dive',time:0,dur:.50,fired:false};
    online.spaceWasDown=!!keys[' '];
    if(action?.kind==='dive'&&!action.net&&online.lastRoll!==action){
      online.lastRoll=action;transmit({type:'dodge'});
    }
    if(action){
      action.time+=dt;
      if(!action.fired&&action.kind!=='dive'&&action.time>=action.release){
        action.fired=true;
        if(!action.skill){const family=WEAPONS[wid].family;audioFX(family==='bow'?'bow':family==='staff'?'magic':'sword');}
      }
      if(action.time>=action.dur)action=null;
    }
    if(!action&&aim===null&&(holdingAttack||queuedAttack)){
      const point=queuedAttack||attackPointer;queuedAttack=null;basicAttack(point);
    }
    camRotateKeys(dt);camAngle+=(camGoal-camAngle)*(1-Math.exp(-dt*14));
    camTilt=tiltGoal=CAM_TILT;span=zoomGoal=CAM_SPAN;
    cam=mix(cam,[hero.x,hero.y],1-Math.exp(-dt*9));camUpdateLead(dt);updateRegion();checkOcclusion(dt);
    if(pointerAim&&aim!==null&&!touchAim)updateAim(pointerAim);
    if(camPointer&&holdingAttack)attackPointer=pick(camPointer);
    if(!inSanctuary){updateLootPrompt();updateChestAudio();updateDoomAudio(eclipseIntensity24());}
    if(action||performance.now()-(online.combatHudAt||0)>=90){online.combatHudAt=performance.now();updateCombatHud();}
    cosTickParticles(dt);dirty=true;
  }

  function requestAttack(previous,slot,args){
    const before=action,wasPaused=paused;
    if(practice())paused=false;
    try{previous(...args);}finally{paused=wasPaused;}
    if(!simulated()||!action||action===before)return;
    const id=++online.attackSeq,a=action,angle=a.angle??hero.a;
    const [tx,ty]=a.target||[hero.x,hero.y];
    if(transmit({type:'attack',seq:id,slot,dx:Math.sin(angle),dy:Math.cos(angle),tx,ty,viewTick:Math.floor(online.viewTick)})){
      a.sequence=id;
      online.pending={seq:id,cost:a.skill?.cost||0,until:performance.now()+425};
    }
  }

  setupWarmup=function(){
    if(phaseBR!=='lobby'||rotationInputBlocked())return;
    if(selectedMode==='solo'){startSolo();return;}
    connect(selectedMode==='custom'?{mode:'custom',operation:'create'}:{mode:'public'});
  };
  startMatch=function(){if(!waiting()&&!playing())base.start();};
  lobby=function(){
    disconnect();status.textContent='Automática';waitLabel.textContent='Solo offline · rivais simulados · sem dano';
    notice();base.lobby();syncModes();
  };
  $('brStart').onclick=setupWarmup;
  playTick=function(dt){if(playing())netFrame(dt);else base.play(dt);};
  spectateFrame=function(dt){if(playing())netFrame(dt,true);else base.spectate(dt);};
  followContestant=function(target){
    base.moveWatch(target);
    if(playing()&&target){online.watched=target.id;transmit({type:'watch',id:target.id});}
  };
  viewerCount=function(target){return playing()?(target?.netViewers||0):base.viewers(target);};

  basicAttack=function(p){requestAttack(base.basic,-1,[p]);};
  startSkill=function(i,p){requestAttack(base.skill,i,[i,p]);};
  usePotion=function(){if(!playing())return base.potion();if(canInteractLoot())transmit({type:'potion'});};
  $('potionSlot').onclick=()=>usePotion();
  startLootInteraction=function(source){
    if(!playing())return base.interact(source);
    if(!canInteractLoot()||chestHold)return;
    const cache=nearbyLoot();
    if(!cache||!transmit({type:'loot',id:cache.id,down:true}))return;
    if(cache.type==='chest'){chestHold={cache,source,started:performance.now()};}
  };
  cancelChestHold=function(source=null){
    if(playing()&&chestHold&&(source===null||chestHold.source===source))transmit({type:'loot',id:chestHold.cache.id,down:false});
    base.cancel(source);
  };
  releaseLootInteraction=function(source){
    if(playing())cancelChestHold(source);else base.release(source);
  };
  cosUseDance=function(id){
    const before=cosEmote;base.dance(id);
    if(simulated()&&cosEmote!==before)transmit({type:'emote',kind:'dance',id});
  };
  cosUseEmoji=function(id){
    const before=cosEmoji;base.emoji(id);
    if(simulated()&&cosEmoji!==before)transmit({type:'emote',kind:'emoji',id});
  };

  function extraFrame(now){
    requestAnimationFrame(extraFrame);
    if(waiting())showWaiting();
    else if(playing()&&phaseBR==='match'&&paused&&!orientationBlocked){
      const dt=Math.min(.05,Math.max(0,(now-(online.lastVisual||now))/1000));
      if(dt>0){t+=dt;interpolate(dt);dirty=true;}
    }
    online.lastVisual=now;
  }
  requestAnimationFrame(extraFrame);
})();
