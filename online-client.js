(function bindOnline(){
  'use strict';
  const S=globalThis.EmberNet;
  if(!S)return;

  const urlField=$('onlineUrl'),nameField=$('onlineName'),status=$('onlineStatus'),waitLabel=wait.querySelector('.muted');
  const chooseOffline=document.createElement('button');
  chooseOffline.id='waitingSolo';chooseOffline.type='button';chooseOffline.textContent='Jogar Solo agora';chooseOffline.hidden=true;
  wait.append(chooseOffline);
  chooseOffline.addEventListener('click',startSolo);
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
    if(typeof saved.name==='string')syncProfileName(saved.name);
    if(modeChoices.some(radio=>radio.value===saved.mode))selectedMode=saved.mode;
  }catch{}
  if(!urlField.value)urlField.value=localDefault;
  function saveSettings(){
    try{localStorage.setItem(settingsKey,JSON.stringify({url:urlField.value.trim(),name:savedProfileName,mode:selectedMode}));}catch{}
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
    actions:new Map(),pendingLoot:new Map(),autoTried:new Set(),lootSeq:0,combat:null,
    unacked:[],seq:0,attackSeq:0,prediction:null,fixX:0,fixY:0,viewTick:0,sent:0,
    connectionTimer:0,gearKey:null,latestAt:0,waitState:null,finished:false,
    playerRows:new Map(),mobRows:new Map(),shotRows:new Map(),dead:new Set(),aspect:0,request:null
  };
  const playing=()=>online.mode==='playing';
  const waiting=()=>online.mode==='connecting'||online.mode==='waiting';
  const practice=()=>online.mode==='waiting'&&!online.layout&&!!online.latest;
  const simulated=()=>playing()||practice();
  const panel=document.createElement('pre'),diagnosticsToggle=document.createElement('input');
  panel.id='netDiagnostics';panel.hidden=true;panel.setAttribute('aria-label','Diagnóstico de rede');
  diagnosticsToggle.type='checkbox';diagnosticsToggle.id='deviceNetDiagnostics';
  const diagnosticsLabel=document.createElement('label');
  diagnosticsLabel.className='netDiagnosticsSetting';
  diagnosticsLabel.append(diagnosticsToggle,'Diagnóstico de rede (F8)');
  ds.querySelector('article').append(diagnosticsLabel);document.body.append(panel);
  const diagnosticExport=document.createElement('button');
  diagnosticExport.type='button';diagnosticExport.id='netDiagnosticsExport';
  diagnosticExport.textContent='Exportar diagnóstico da sessão';
  ds.querySelector('article').append(diagnosticExport);
  const metrics={};
  const encoder=new TextEncoder();
  const clearMetrics=()=>Object.assign(metrics,{ping:null,jitter:0,tickHz:null,snapshotHz:null,bytes:null,
    queue:null,serverStep:null,serverStepMean:null,small:0,hard:0,correction:0,visual:null,ack:null,probe:null,previousProbe:null,probeAt:0,
    frames:0,fps:null,frameMs:null,count:0,reportAt:performance.now(),press:null,ackInput:null});
  clearMetrics();
  function toggleDiagnostics(){
    panel.hidden=!diagnosticsToggle.checked;
    globalThis.EmberPresentation?.setDiagnostics(diagnosticsToggle.checked);
  }
  diagnosticsToggle.addEventListener('change',toggleDiagnostics);
  diagnosticExport.addEventListener('click',()=>{
    const data={createdAt:new Date().toISOString(),phase:phaseBR,network:globalThis.EmberOnline.diagnostics,
      render:globalThis.EmberPresentation?.snapshot(),mode:playing()?'online':practice()?'santuário online':'local',
      queueUp:online.socket?.bufferedAmount??null,queueDown:metrics.queue};
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const link=document.createElement('a');
    link.href=url;link.download='emberland-diagnostico-'+Date.now()+'.json';
    link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  window.addEventListener('keydown',event=>{
    if(event.key!=='F8'&&event.code!=='F8'||event.repeat||rotationInputBlocked())return;
    event.preventDefault();
    diagnosticsToggle.checked=!diagnosticsToggle.checked;toggleDiagnostics();
  });

  function diagnosticsFrame(now){
    if(online.socket?.readyState===WebSocket.OPEN&&online.id&&now-metrics.probeAt>=(panel.hidden?3500:1000)&&
      transmit({type:'ping',id:Math.floor(now)})){
      metrics.probeAt=now;metrics.probe={id:Math.floor(now),sent:now};
    }
    const interval=now-metrics.reportAt;
    if(interval<1000)return;
    metrics.fps=metrics.frames*1000/interval;
    metrics.frameMs=metrics.frames?interval/metrics.frames:null;
    metrics.snapshotHz=online.latest?metrics.count*1000/interval:null;
    metrics.frames=metrics.count=0;metrics.reportAt=now;
    if(panel.hidden)return;
    const value=(n,digits=1)=>n==null?'—':n.toFixed(digits);
    const renderStats=globalThis.EmberPresentation?.snapshot();
    const display=[
      'FPS '+value(renderStats?.fps??metrics.fps,0)+' · média '+value(renderStats?.averageFps,0)+' | quadro '+value(renderStats?.last??metrics.frameMs)+' ms',
      'p95 '+value(renderStats?.p95)+' ms · p99 '+value(renderStats?.p99)+' ms · >50 ms '+value(renderStats?.over50,0),
      (renderStats?.gl?(renderStats.knownSoftware?'WebGL (software)':'WebGL'):'Canvas 2D')+
        ' · '+value(renderStats?.width,0)+' × '+value(renderStats?.height,0),
      'Chamadas '+value(renderStats?.draws,0)+' · Triângulos '+value(renderStats?.triangles,0)+
        ' · Objetos '+value(renderStats?.objects,0)+' · Partículas '+value(renderStats?.particles,0),
      'Cliente '+value(renderStats?.cpuUpdate)+' ms · Render CPU '+value(renderStats?.cpuDraw)+' ms · Servidor '+value(metrics.serverStep)+' ms',
      'Heap JS '+value(renderStats?.memory==null?null:renderStats.memory/1048576)+' MiB',
      'Ping '+value(metrics.ping)+' ms  |  Jitter '+value(online.latest?metrics.jitter:null)+' ms',
      'Servidor '+value(metrics.tickHz)+' Hz  |  Snapshots '+value(metrics.snapshotHz)+' Hz',
      'Snapshot '+value(metrics.bytes,0)+' B  |  Fila ida/volta '+value(online.socket?.bufferedAmount,0)+' / '+value(metrics.queue,0)+' B',
      'Correções '+metrics.small+' suaves / '+metrics.hard+' instantâneas ('+value(metrics.correction,3)+' u)',
      'Input → visual '+value(metrics.visual)+' ms  |  Input → confirmação '+value(metrics.ack)+' ms'
    ];
    panel.textContent=display.join('\n');
  }

  function noteProbe(data){
    const probe=metrics.probe;
    if(!probe||data.id!==probe.id)return;
    const rtt=performance.now()-probe.sent,previous=metrics.previousProbe;
    if(previous&&data.clock>previous.clock){
      metrics.tickHz=(data.tick-previous.tick)*1000/(data.clock-previous.clock);
      metrics.jitter=S.lerp(metrics.jitter,Math.abs(rtt-metrics.ping),.25);
    }
    metrics.ping=rtt;metrics.queue=data.queue;metrics.serverStep=data.stepMs;metrics.serverStepMean=data.stepMeanMs;metrics.previousProbe=data;metrics.probe=null;
  }

  globalThis.EmberOnline=Object.freeze({
    dropHelmet(){if(simulated())transmit({type:'dropHelmet'});},
    get active(){return playing();},get waiting(){return waiting();},get practice(){return practice();},
    get tick(){return online.latest?.tick??0;},get id(){return online.id;},
    get diagnostics(){return {fps:metrics.fps,frameMs:metrics.frameMs,ping:metrics.ping,jitter:metrics.jitter,
      tickHz:metrics.tickHz,snapshotHz:metrics.snapshotHz,bytes:metrics.bytes,corrections:metrics.small,
      snaps:metrics.hard,visual:metrics.visual,ack:metrics.ack,serverStep:metrics.serverStep,serverStepMean:metrics.serverStepMean};},
    markFrame(){metrics.frames++;},
    markInput(at){if(simulated()&&Number.isFinite(at))metrics.press={at,visual:false,sent:false};},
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
    clearTimeout(online.connectionTimer);
    if(socket&&socket.readyState<2)socket.close();
    online.mode='idle';online.id=null;online.layout=null;online.latest=null;online.finished=false;online.request=null;
    wait.classList.remove('privateWaiting');privatePanel.hidden=privateOwner.hidden=true;privateStart.disabled=false;
    online.snapshots=[];online.events=[];online.unacked=[];online.seq=0;online.attackSeq=0;clearMetrics();
    online.prediction=null;online.actors.clear();online.loot.clear();online.waitState=null;clearInteractions();online.combat=null;online.lootSeq=0;
    online.fixX=online.fixY=online.viewTick=0;resetLocalInput();online.gearKey=null;online.waitArrived=0;online.lastTeleport=0;online.effectAt=0;
    online.lastRoll=null;online.watched=null;online.lastVisual=0;online.hudAt=0;online.aspect=0;
    online.roster.clear();online.mobs.clear();clearStream();sanctuaryLabels(false);
  }

  function returnToModes(message){
    disconnect();base.lobby();syncModes();notice(message);status.textContent='Indisponível';
  }

  function startSolo(){
    disconnect();notice();chooseOffline.hidden=true;focusGameplay();requestTouchLandscape();audioUnlock();base.start();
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
      startSolo();showToast('Servidor indisponível · Solo iniciado');
    }else if(wasSpectating){
      base.lobby();
    }
  }

  function clearInteractions(){
    online.actions.clear();online.pendingLoot.clear();online.autoTried.clear();
  }

  function clearStream(){
    online.playerRows=new Map();online.mobRows=new Map();online.shotRows=new Map();online.dead=new Set();
  }

  function text(node,value){if(node.textContent!==EmberI18n.t(value))node.textContent=value;}

  function showWaiting(){
    if(!waiting()||phaseBR!=='warmup')return;
    const state=online.waitState;
    chooseOffline.hidden=online.mode!=='connecting';
    if(state?.mode==='custom'){
      wait.classList.add('privateWaiting');
      privatePanel.hidden=false;privateOwner.hidden=state.owner!==online.id;
      text($('privateRoomCode'),state.code||'');
      text($('waitCount'),'Sala personalizada · '+state.players+'/'+S.ROOM_SIZE);
      text($('waitTime'),state.owner===online.id?'Inicie quando todos estiverem prontos':'Aguardando o dono iniciar a partida');
      text(waitLabel,'Santuário online · pratique sem dano');
      return;
    }
    wait.classList.remove('privateWaiting');privatePanel.hidden=true;
    if(state){
      const seconds=Math.max(0,state.seconds-(performance.now()-online.waitArrived)/1000);
      text($('waitCount'),'Jogadores conectados: '+state.players+'/'+S.ROOM_SIZE);
      text($('waitTime'),seconds>0?'Procurando jogadores online... '+Math.ceil(seconds)+' s':'Preparando a arena online');
      text(waitLabel,'Santuário online · pratique sem dano');
    }else{
      const custom=online.request?.mode==='custom';
      text($('waitCount'),custom?'Conectando à sala personalizada':'Procurando jogadores online...');
      text($('waitTime'),'Aguardando resposta do servidor multiplayer…');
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
    online.connectionTimer=setTimeout(()=>{if(online.socket===socket&&online.mode==='connecting')fallback();},10000);
    socket.onopen=()=>{
      if(online.socket!==socket)return;
      transmit({type:'join',version:S.VERSION,...request,profile:{
        name:savedProfileName,skin:cosProfile.skin,body:cosProfile.body,back:cosProfile.back,trail:cosProfile.trail,dance:cosProfile.dance,
        skinTone:freeLook.skin,hair:freeLook.hair,cloth:freeLook.cloth
      }});
    };
    socket.onmessage=event=>{
      if(online.socket!==socket)return;
      let data;
      try{data=JSON.parse(event.data);}catch{return;}
      if(!data||typeof data!=='object')return;
      if(data.type==='pong'){noteProbe(data);return;}
      if(data.type==='roomError'&&waiting()){
        returnToModes(data.message||'Sala indisponível.');return;
      }
      if(data.type==='welcome'&&data.version===S.VERSION){
        clearTimeout(online.connectionTimer);
        chooseOffline.hidden=true;online.mode='waiting';online.id=data.id;online.waitState=data.wait;online.waitArrived=performance.now();online.combat=data.combat;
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
        online.latest=null;online.snapshots=[];online.events=[];online.unacked=[];clearInteractions();
        online.prediction=null;online.fixX=online.fixY=0;online.gearKey=null;online.lastTeleport=0;
        online.actors.clear();online.loot.clear();clearStream();
      }else if(data.type==='state'&&(online.layout?data.status===S.IN_MATCH:
        online.mode==='waiting'&&data.status===S.WAITING)){
        metrics.count++;
        if(diagnosticsToggle.checked)metrics.bytes=encoder.encode(event.data).byteLength;
        readState(data);
      }
    };
    socket.onerror=()=>{if(online.socket===socket&&waiting())fallback();};
    socket.onclose=event=>{
      if(online.socket!==socket)return;
      if(online.finished&&phaseBR!=='spectate'){disconnect();return;}
      fallback(event.reason||'Conexão com o servidor encerrada');
    };
  }

  function resetLocalInput(at=0){
    online.localAt=at;online.renderAt=at;online.sampleAge=online.sampleX=online.sampleY=0;
    online.snapshotJitter=0;
  }

  function sanctuary(state,self){
    Object.assign(hero,{x:self.x,y:self.y,a:self.a,netViewers:0});
    cam=[hero.x,hero.y];camReset(true);
    online.viewTick=Math.max(0,state.tick-S.BUFFER_TICKS);resetLocalInput(performance.now());
    sanctuaryLabels(true);updateRegion(true);
  }

  function scene(state,self){
    clearTimeout(online.connectionTimer);online.mode='playing';sanctuaryLabels(false);focusGameplay();
    wait.classList.remove('privateWaiting');privatePanel.hidden=privateOwner.hidden=true;
    const oldRandom=Math.random,liveBiome=biomeAt;
    phaseBR='loading';clearInput();resetAudience();cosClearSession();cosRewarded=false;mechReset();gfReset();
    try{
      Math.random=S.worldRandom();biomeAt=brBaseBiomeAt;worldBR(online.layout.seed,true);
    }finally{Math.random=oldRandom;biomeAt=liveBiome;}
    carveBR24();makeMap();freeNeutral();
    bots=[];enemiesLive=[];caches=[];drops=[];feedSeen.clear();$('brFeed').replaceChildren();eliminations=0;placeBR=0;picked=0;matchEnded=false;protect=0;
    Object.assign(hero,{x:self.x,y:self.y,a:self.a,netViewers:0});
    cam=[hero.x,hero.y];camReset(true);
    online.viewTick=Math.max(0,state.tick-S.BUFFER_TICKS);resetLocalInput(performance.now());online.hudAt=0;online.effectAt=0;
    phaseBR='match';paused=false;wait.hidden=waitFooter.hidden=true;
    $('eclipseLobby').hidden=true;$('overlay').hidden=false;$('brEnd').hidden=true;$('mapModal').hidden=true;
    feedSeen.clear();$('brFeed').replaceChildren();updateRegion(true);deviceApply();
    showToast('Partida online · '+online.layout.count+' sobreviventes');
  }

  function estimate(now=performance.now()){
    return online.latest?online.latest.tick+S.clamp((now-online.latestAt)*S.HZ/1000,0,S.HZ*.42):0;
  }

  function predictedState(self){
    return {x:self.x,y:self.y,a:self.a,hop:self.hop,dead:self.dead,root:self.root,slow:self.slow,
      action:self.ac,motion:self.motion};
  }

  function intent(){
    if(paused&&!practice()||!movementInputAllowed()||heroOut)return {x:0,y:0};
    const movement=heroMoveInput();
    return {x:movement.direction[0]*movement.strength,y:movement.direction[1]*movement.strength};
  }

  function sendView(){
    const aspect=cv.width/Math.max(1,cv.height);
    if(Math.abs(aspect-online.aspect)>.02&&transmit({type:'view',aspect}))online.aspect=aspect;
  }

  function advanceLocalInput(now){
    const p=online.prediction;
    let dt=S.clamp((now-online.localAt)/1000,0,.10);
    online.localAt=now;
    if(!p||heroOut)return;
    const input=intent(),aspect=cv.width/Math.max(1,cv.height);
    online.drive=input;
    const limit=Math.ceil(.52/S.STEP);
    while(dt>1e-6&&online.unacked.length<limit){
      const part=Math.min(dt,S.STEP-online.sampleAge);
      online.sampleAge+=part;online.sampleX+=input.x*part;online.sampleY+=input.y*part;
      dt-=part;
      if(online.sampleAge<S.STEP-1e-6)continue;
      const sample={seq:online.seq+1,x:online.sampleX/S.STEP,y:online.sampleY/S.STEP};
      const changed=Math.abs(aspect-online.aspect)>.02;
      if(!transmit({type:'input',...sample,...(changed?{aspect}:{})}))break;
      online.sampleAge=online.sampleX=online.sampleY=0;online.seq=sample.seq;
      if(changed)online.aspect=aspect;
      online.unacked.push(sample);
      const press=metrics.press;
      if(press&&!press.sent&&now-press.at<600&&Math.hypot(sample.x,sample.y)>.05){
        metrics.ackInput={seq:sample.seq,at:press.at};press.sent=true;
      }
      S.walk(p,sample,online.geometry,online.latest.tick+online.unacked.length);
    }
  }

  function projectedPosition(){
    const p={...online.prediction},age=online.sampleAge;
    if(age>0)S.walk(p,{x:online.sampleX/age,y:online.sampleY/age},online.geometry,
      online.latest.tick+online.unacked.length+age*S.HZ,age);
    return p;
  }

  function reconcile(self,tick,snap){
    online.unacked=online.unacked.filter(m=>m.seq>self.ack);
    const before=online.prediction,state=predictedState(self);
    for(let i=0;i<online.unacked.length;i++)S.walk(state,online.unacked[i],online.geometry,tick+i+1);
    const correction=S.predictionError(before,state,snap);
    if(metrics.ackInput&&self.ack>=metrics.ackInput.seq){
      metrics.ack=performance.now()-metrics.ackInput.at;metrics.ackInput=null;
    }
    if(correction.snap){metrics.hard++;metrics.correction=correction.distance;}
    else if(correction.distance>.006){metrics.small++;metrics.correction=correction.distance;}
    if(correction.snap){
      online.fixX=online.fixY=0;hero.x=state.x;hero.y=state.y;
    }else if(correction.distance>.002){
      online.fixX+=correction.x;online.fixY+=correction.y;
      const magnitude=Math.hypot(online.fixX,online.fixY);
      if(magnitude>1.2){online.fixX*=1.2/magnitude;online.fixY*=1.2/magnitude;}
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
      fired:at>=a.fire,net:true,id:a.id,sequence:a.sequence,countered:a.countered};
    return out;
  }

  function syncSelf(self,time){
    hero.helmet=self.h||null;
    $('dropHelmet').hidden=!hero.helmet||phaseBR!=='match';
    const key=[self.w?.id,self.w?.rank,self.w?.damageUnits,self.r?.id,self.r?.rank].join('/');
    if(key!==online.gearKey){
      online.gearKey=key;equipped=self.w;armor=self.r;wid=equipped?.id??bare;weaponRank=equipped?.rank||0;
      freeBare();
      if(armor){Object.keys(outfit).forEach(k=>outfit[k]=ARM[armor.id].out);outfit.head=-1;}
      weaponVisible=!!equipped;
      if(practice())loadSkills(true);else loadSkills();
    }
    const confirmed=online.actions.get(self.ac?.sequence);
    if(confirmed){
      confirmed.confirmed=true;
      if(!confirmed.fired){
        confirmed.target=[self.ac.tx,self.ac.ty];confirmed.angle=self.ac.angle;
        confirmed.index=self.ac.index;
        confirmed.countered=self.ac.countered;
      }
    }
    const predicted=action?.local&&!action.confirmed;
    resource=Math.max(0,self.mp-(predicted?action.skill?.cost||0:0));
    if(phaseBR==='match'&&self.hp<stats.hp)noteLootCombat();
    stats.hp=self.hp;stats.pots=self.pots;eliminations=self.kills;
    cooldowns=self.cd.map(n=>Math.max(0,(n-time)/S.HZ));
    if(predicted&&action.slot>=0)cooldowns[action.slot]=Math.max(cooldowns[action.slot],action.skill.cd-action.time);
    hero.slowUntil=t+Math.max(0,(self.slow-time)/S.HZ);hero.rootedUntil=t+Math.max(0,(self.root-time)/S.HZ);
    hero.silencedUntil=t+Math.max(0,(self.silence-time)/S.HZ);hero.netViewers=self.viewers;
    stealthTime=Math.max(0,(self.veil-time)/S.HZ);
    shieldTime=Math.max(0,(self.fort-time)/S.HZ);
    hero.breachedUntil=t+Math.max(0,((self.breach||0)-time)/S.HZ);
    if(self.roll>time){
      if(!action||action.kind!=='dive')action=actionFrom(self,time);
    }else if(!action?.local&&!(action?.kind==='dive'&&!action.net)){
      action=confirmed?null:actionFrom(self,time);
      if(action)sheathed=false;
    }
  }

  function restoreLoot(id){
    online.pendingLoot.delete(id);
    const cache=online.loot.get(id);
    if(cache)cache.netPending=false;
  }

  function syncLoot(frame){
    const delta=frame.loot;
    if(!delta)return;
    for(const id of delta.drop||[]){
      if(chestHold?.cache.id===id)base.cancel();
      online.loot.delete(id);online.pendingLoot.delete(id);online.autoTried.delete(id);
    }
    for(const record of delta.set||[]){
      const c=online.loot.get(record.id)||{};
      Object.assign(c,record);
      if(Object.hasOwn(record,'used')){
        c.used=!!record.used;
        if(c.type==='chest'&&c.used){
          c.openTick=record.used;
          if(chestHold?.cache.id===c.id)base.cancel();
        }
      }
      if(c.type==='chest'&&c.openedAt===undefined)c.openedAt=null;
      if(record.origin&&record.land>online.viewTick){
        const [x,y]=record.origin;
        c.netFlight=record;c.netUnreleased=online.viewTick<record.flightStart;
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
    const arrived=performance.now();
    if(!first){
      const elapsed=arrived-online.latestAt,expected=(frame.tick-online.latest.tick)*1000/S.HZ;
      const sample=Math.min(100,Math.abs(elapsed-expected));
      online.snapshotJitter=S.lerp(online.snapshotJitter||0,sample,.14);
    }
    online.latest=frame;online.latestAt=arrived;
    for(const shot of frame.shots.values()){
      if(shot.owner!==online.id||shot.type!=='shot')continue;
      const cast=online.actions.get(shot.sequence),packet=cast?.packets?.[shot.index];
      if(!packet)continue;
      const distance=(frame.tick-shot.start+1)*shot.speed*S.STEP;
      packet.anchorX=shot.x-shot.dx*distance;packet.anchorY=shot.y-shot.dy*distance;
    }
    if(first&&frame.status===S.WAITING)sanctuary(frame,self);
    else if(waiting()&&frame.status===S.IN_MATCH)scene(frame,self);
    online.snapshots.push(frame);
    while(online.snapshots.length>4&&online.snapshots[1].tick<=online.viewTick)online.snapshots.shift();
    if(online.snapshots.length>65)online.snapshots.shift();
    const blink=!!self.teleport&&self.teleport!==online.lastTeleport;
    online.lastTeleport=self.teleport;
    reconcile(self,frame.tick,blink);
    syncLoot(frame);
    for(const event of frame.events){
      if(event.type==='hit'&&(event.actor===online.id||event.source===online.id))noteLootCombat();
      if(event.type==='elimination'){
        const own=event.source===online.id,victim=event.actor===online.id;
        const source=own?'Você':event.sourceName||online.roster.get(event.source)?.profile.name||'Arena';
        const target=victim?'Você':event.targetName||online.roster.get(event.actor)?.profile.name||'Sobrevivente';
        logBR({id:event.actor+':'+event.tick,source,target,cause:event.cause,family:event.family,own,victim,
          customSource:!own&&source!=='Sobrevivente'&&online.roster.has(event.source),
          customTarget:!victim&&target!=='Sobrevivente'&&online.roster.has(event.actor)});
        continue;
      }
      online.events.push(event);
      if(event.actor!==online.id)continue;
      if(event.type==='rejected')rejectAttack(event.sequence);
      else if(event.type==='lootRejected'){
        if(online.pendingLoot.get(event.id)?.attempt===event.attempt)restoreLoot(event.id);
        if(chestHold?.attempt===event.attempt)base.cancel();
      }else if(event.type==='collect')restoreLoot(event.id);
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

  function remotePosition(row,next,mixAt,at,baseTick,previous,priorTick,mobile=false){
    const [xi,yi]=mobile?[1,2]:['x','y'];
    let x=row[xi],y=row[yi];
    if(next!==row&&(mobile||row.teleport===next.teleport)){
      x=S.lerp(x,next[xi],mixAt);y=S.lerp(y,next[yi],mixAt);
    }
    if(!previous||at<=baseTick||(!mobile&&row.teleport!==previous.teleport))return {x,y};
    const elapsed=(baseTick-priorTick)*S.STEP;
    if(elapsed<=0||elapsed>.15)return {x,y};
    const lead=S.clamp((at-baseTick)*S.STEP,0,.065);
    const [vx,vy]=S.direction((x-previous[xi])/elapsed,(y-previous[yi])/elapsed,5.2);
    const predicted={x,y};
    S.slide(predicted,vx*lead,vy*lead,online.geometry);
    return predicted;
  }

  function updateActors(dt,earlier,later,mixAt,at,prior=null){
    for(const previous of bots)previous.netInView=false;
    bots=[];
    for(const row of earlier.players.values()){
      if(row.id===online.id)continue;
      const other=later.players.get(row.id)||row,a=getActor(row.id);
      if(!a)continue;
      const {x,y}=remotePosition(row,other,mixAt,at,earlier.tick,prior?.players.get(row.id),prior?.tick);
      const fresh=!Number.isFinite(a.x)||row.teleport!==a.netTeleport;
      a.netTeleport=row.teleport;
      const d=fresh?0:Math.hypot(x-a.x,y-a.y);
      Object.assign(a,{x,y,a:S.angleMix(row.a,other.a,mixAt),hp:row.hp,dead:row.dead,hop:S.lerp(row.hop,other.hop,mixAt),
        netInView:true,netViewers:row.viewers,slowUntil:t+Math.max(0,(row.slow-at)/S.HZ),veilUntil:t+Math.max(0,(row.veil-at)/S.HZ),
        weapon:row.w,armor:row.r,helmet:row.h,ci:freeStyle(row.w?.id),atk:actionFrom(row,at),netDance:stamp(row.emote,at),emoji:stamp(row.emoji,at),netWinner:earlier.winner===row.id});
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
      const {x,y}=remotePosition(row,other,mixAt,at,earlier.tick,prior?.mobs.get(row[0]),prior?.tick,true);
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
      if(p.owner===online.id)continue;
      const q=b.shots.get(p.id)||p;
      const extra=p.type==='shot'&&q===p?S.clamp((at-a.tick)*S.STEP,0,.065)*p.speed:0;
      const lead=extra>0?online.geometry.path(p.x,p.y,p.dx,p.dy,Math.min(extra,p.distance),.075):0;
      arenaAttacks.push({...p,x:S.lerp(p.x,q.x,f)+p.dx*lead,y:S.lerp(p.y,q.y,f)+p.dy*lead,
        age:Math.max(0,(at-p.start)/S.HZ),delay:Math.max(0,(p.at-p.start)/S.HZ)});
    }
    for(const p of online.latest.shots.values()){
      if(p.owner!==online.id)continue;
      const cast=online.actions.get(p.sequence);
      if(cast&&!cast.fired&&action===cast)continue;
      if(cast?.packets?.some(visual=>visual.index===p.index))continue;
      arenaAttacks.push({...p,age:Math.max(0,(estimate()-p.start)/S.HZ),delay:Math.max(0,(p.at-p.start)/S.HZ)});
    }
  }

  function soundRelease(slot,wid,style){
    if(slot<0){
      const w=WEAPONS[wid];
      audioFX(w.family==='bow'?'bow':w.ranged?'magic':w.heavy||w.family==='mace'?'heavy':'sword');
    }else sound('impact',style);
  }

  function showImpact(e,sequence,source){
    const style=e.style,range=e.r??(e.range||e.radius);
    pushFX('arenaBurst',e.x,e.y,range,style==='ice'&&e.wid===36?COMBAT.weapons[36].skills[1].freeze:.33,0,{shape:e.shape||e.type,angle:e.angle,arc:e.arc,attackOwner:source,
      wid:e.wid,strikeIndex:e.index,radius:e.radius,tint:e.tint,attackStyle:style,cross:e.cross,netSequence:sequence});
    if(style==='meteor'&&!e.meteorVisual)pushFX('meteor',e.x,e.y,range,1.05,0,{delay:.32,hit:true,visualOnly:true,netSequence:sequence});
    if(style==='tornado'||style==='ice')pushFX(style,e.x,e.y,e.radius,.55,0,{netSequence:sequence});
  }

  function rejectAttack(sequence){
    if(action?.sequence===sequence)action=null;
    online.actions.delete(sequence);
    fx=fx.filter(effect=>effect.netSequence!==sequence);
  }

  function releaseLocal(cast,now){
    if(cast.fired)return;
    cast.fired=true;cast.released=now;
    const kit=online.combat,w=kit.weapons[cast.wid],skill=cast.slot<0?null:
      cast.slot===3?kit.armor[armor?.id]?.skill:w.skills[cast.slot];
    const angle=cast.angle,dx=Math.sin(angle),dy=Math.cos(angle);
    const [tx,ty]=cast.target;
    const origin={x:hero.x,y:hero.y};
    if(!skill&&!w.shot){
      const advance=online.geometry.path(origin.x,origin.y,dx,dy,w.heavy?.21:.14,.23);
      S.slide(origin,dx*advance,dy*advance,online.geometry);
    }
    cast.packets=S.attackPackets(w,skill,{tx,ty,angle,dx,dy,index:cast.index},origin,online.geometry,kit.colors);
    // The server alone confirms a successful parry and sends its impacts.
    if(skill?.shape==='parry')cast.packets=[];
    for(const packet of cast.packets){
      packet.delay=Math.round(packet.delay*S.HZ)*S.STEP;
      if(skill?.shape==='meteorRain'){
        packet.meteorVisual=true;
        pushFX('meteor',packet.x,packet.y,packet.radius,packet.delay+.88,0,
          {delay:packet.delay,visualOnly:true,netSequence:cast.sequence});
      }
    }
    soundRelease(cast.slot,cast.wid,skill?.style);
    if(skill?.shape==='parry')pushFX('guardianDome',origin.x,origin.y,1.18,.60,0,{netSequence:cast.sequence});
    if(skill?.shape==='veil')pushFX('stealthSmoke',origin.x,origin.y,.92,.75,0,{netSequence:cast.sequence});
  }

  function renderLocalPackets(now){
    for(const cast of online.actions.values()){
      if(!cast.fired)continue;
      const age=(now-cast.released)/1000;
      for(const packet of cast.packets){
        if(packet.type==='shot'){
          if(packet.ended)continue;
          if(packet.anchorX!==undefined){
            packet.x=S.lerp(packet.x,packet.anchorX,.22);packet.y=S.lerp(packet.y,packet.anchorY,.22);
          }
          const stride=Math.min(age*packet.speed,packet.distance);
          const distance=online.geometry.path(packet.x,packet.y,packet.dx,packet.dy,stride,.075);
          if(stride>distance+.001||stride>=packet.distance)continue;
          arenaAttacks.push({...packet,x:packet.x+packet.dx*distance,y:packet.y+packet.dy*distance,age,wid:cast.wid,owner:hero});
        }else if(packet.type==='trap'){
          if(!packet.shown&&age<packet.lifetime)arenaAttacks.push({...packet,age,wid:cast.wid});
        }else if(!packet.shown&&age>=packet.delay){
          const origin=packet.follow?{x:hero.x,y:hero.y}:packet;
          showImpact({...packet,wid:cast.wid,x:origin.x,y:origin.y},cast.sequence,hero);
          packet.shown=true;
        }else if(!packet.shown)arenaAttacks.push({...packet,age,wid:cast.wid});
      }
    }
  }

  function effects(viewTick){
    const events=[];
    for(const e of online.events){
      const own=e.actor===online.id;
      if((!own||e.type==='chest')&&e.tick>viewTick){events.push(e);continue;}
      const who=online.actors.get(e.actor);
      const x=e.x,y=e.y;
      const cast=own?online.actions.get(e.sequence):null;
      if(cast&&e.type==='attack')cast.acknowledged=true;
      if(cast&&!cast.fired&&action===cast&&['impact','shotEnd'].includes(e.type)){
        events.push(e);continue;
      }
      const packet=cast?.packets?.find(p=>p.index===e.index);
      if(e.type==='shotEnd'&&packet){
        packet.ended=true;
      }else if(e.type==='impact'&&distBR(e,arenaViewer())<29){
        if(e.shape==='shot'){
          if(globalThis.EmberWeaponMaster?.supports(e.wid))showImpact(e,cast?.sequence,own?hero:who);
        }else{
          if(!packet?.shown)showImpact({...e,meteorVisual:packet?.meteorVisual},cast?.sequence,own?hero:who);
          if(packet)packet.shown=true;
        }
      }else if(e.type==='practiceHit'){
        if(gfHitSparks.length>=18)gfHitSparks.shift();
        gfHitSparks.push({x,y,z:heightAt(x,y)+1,start:gfClock,col:e.tint||'#ffca72'});
      }else if(e.type==='combatFeedback'){
        const target=own?hero:who;
        if(target)combatFeedback(e.kind,target,e.amount);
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
      }else if(e.type==='collect'&&own){
        if(e.item.kind==='fragment'){cosProfile.embers+=e.item.amount;cosSave();}
        else{picked++;audioFX(e.item.kind==='potion'?'heal':'coin');}
      }else if(e.type==='chest'){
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
          else if(!cast||!cast.fired&&action!==cast)soundRelease(e.slot,e.wid,e.style);
        }
      }else if(e.type==='boss')logBR('O Colosso despertou');
    }
    online.events=events.slice(-192);
  }

  function interpolate(dt){
    const snapshots=online.snapshots;
    if(!snapshots.length)return;
    const wallTime=performance.now(),now=estimate(wallTime);
    const elapsed=S.clamp((wallTime-online.renderAt)/1000,0,.32);
    online.renderAt=wallTime;
    online.viewTick=S.presentationTick(online.viewTick,online.latest.tick,wallTime-online.latestAt,online.snapshotJitter||0,elapsed);
    const at=online.viewTick;
    let a=snapshots[0],b=a,prior=null;
    for(const frame of snapshots){
      b=frame;
      if(frame.tick>at)break;
      if(frame!==a){prior=a;a=frame;}
    }
    const f=b.tick>a.tick?S.clamp((at-a.tick)/(b.tick-a.tick),0,1):0;
    if(playing()){
      zone={x:S.lerp(a.zone.x,b.zone.x,f),y:S.lerp(a.zone.y,b.zone.y,f),r:S.lerp(a.zone.r,b.zone.r,f)};
      matchTime=now/S.HZ;
    }
    updateActors(dt,a,b,f,at,prior);
    renderPackets(a,b,f,at);effects(at);
    for(const c of caches){
      if(c.openTick&&at>=c.openTick)c.openedAt=t-(at-c.openTick)*S.STEP;
      const flying=c.netFlight;
      if(!flying||!c.flight)continue;
      c.netUnreleased=at<flying.flightStart;
      c.flight.age=Math.max(0,(at-flying.flightStart)/S.HZ);
      if(at>=flying.land)c.flight=null;
    }
  }

  function netFrame(dt,spectator=false,inSanctuary=false){
    t+=dt;
    const effectsNow=performance.now();
    const visualDt=online.effectAt?Math.min(2,Math.max(dt,(effectsNow-online.effectAt)/1000)):dt;
    online.effectAt=effectsNow;
    // Decorative effects expire on presentation time. The arena owns all combat timers.
    advanceCombatEffects(visualDt);damageTexts=damageTexts.filter(f=>(f.age+=visualDt)<.8);
    fx=fx.filter(f=>(f.age+=visualDt)<f.duration);
    interpolate(dt);
    if(spectator){
      sendView();
      if(!isLiveContestant(spectatorTarget))followContestant(chooseWatchTarget(hero,lastEliminator));
      if(spectatorTarget?.netInView){
        cam=mix(cam,[spectatorTarget.x,spectatorTarget.y],1-Math.exp(-dt*10));
        updateRegion(false,spectatorTarget);
      }
      updateSpectatorControls();dirty=true;return;
    }
    advanceLocalInput(performance.now());
    if(online.prediction){
      const visual=projectedPosition();
      online.fixX*=Math.exp(-dt*15);online.fixY*=Math.exp(-dt*15);
      const x=hero.x,y=hero.y;
      hero.x=visual.x+online.fixX;hero.y=visual.y+online.fixY;hero.hop=visual.hop||0;
      if(!action)hero.a=visual.a;
      const movement=Math.hypot(hero.x-x,hero.y-y);
      hero.vx=dt>0?(hero.x-x)/dt:0;hero.vy=dt>0?(hero.y-y)/dt:0;
      const press=metrics.press;
      const visualAt=performance.now();
      const drive=online.drive;
      const directed=drive?(hero.x-x)*drive.x+(hero.y-y)*drive.y:0;
      if(press&&!press.visual&&visualAt-press.at<600&&directed>.002){
        press.visual=true;metrics.visual=visualAt-press.at;
      }
      updateHeroGait(movement,dt);
      if(cosEmote&&(movement>.01||action))cosEmote=null;
    }
    if(inSanctuary&&keys[' ']&&!action&&!online.spaceWasDown)action={kind:'dive',time:0,dur:.50,fired:false};
    online.spaceWasDown=!!keys[' '];
    if(action?.kind==='dive'&&!action.net&&online.lastRoll!==action){
      online.lastRoll=action;transmit({type:'dodge'});
    }
    const now=performance.now();
    for(const [id,cast] of online.actions){
      if(!cast.confirmed&&!cast.acknowledged&&now-cast.started>1600){rejectAttack(id);continue;}
      if(now-cast.started>12000)online.actions.delete(id);
    }
    if(action){
      if(action.local){
        action.time=(now-action.started)/1000;
        if(!action.fired&&action.time>=action.release)releaseLocal(action,now);
      }else action.time+=dt;
      if(action.time>=action.dur)action=null;
    }
    renderLocalPackets(now);
    if(touchAttack&&!action&&!channel&&touchAllowed())touchBasic(touchAttack);
    if(!action&&aim===null&&(holdingAttack||queuedAttack)){
      const point=queuedAttack||attackPointer;queuedAttack=null;basicAttack(point);
    }
    camRotateKeys(dt);camAngle+=(camGoal-camAngle)*(1-Math.exp(-dt*14));
    camTilt=tiltGoal=CAM_TILT;span=zoomGoal=CAM_SPAN;
    cam=mix(cam,[hero.x,hero.y],1-Math.exp(-dt*9));camUpdateLead(dt);updateRegion();checkOcclusion(dt);
    if(pointerAim&&aim!==null&&!touchAim)updateAim(pointerAim);
    if(camPointer&&holdingAttack)attackPointer=pick(camPointer);
    if(!inSanctuary){predictLoot(now);updateLootPrompt();updateDoomAudio(eclipseIntensity24());}
    if(action||performance.now()-(online.combatHudAt||0)>=90){online.combatHudAt=performance.now();updateCombatHud();}
    cosTickParticles(dt);dirty=true;
  }

  function requestAttack(previous,slot,args){
    if(!simulated()){previous(...args);return;}
    const before=action,wasPaused=paused,oldResource=resource,oldCooldown=cooldowns[slot];
    if(practice())paused=false;
    try{previous(...args);}finally{paused=wasPaused;}
    if(!action||action===before)return;
    const id=++online.attackSeq,a=action,angle=a.angle??hero.a;
    const [tx,ty]=a.target||[hero.x,hero.y];
    if(!transmit({type:'attack',seq:id,slot,dx:Math.sin(angle),dy:Math.cos(angle),tx,ty,viewTick:Math.floor(online.viewTick)})){
      action=before;resource=oldResource;if(slot>=0)cooldowns[slot]=oldCooldown;
      return;
    }
    Object.assign(a,{local:true,sequence:id,slot,wid,index:a.index??comboIndex,started:performance.now(),target:[tx,ty]});
    online.actions.set(id,a);
  }

  function predictLoot(now){
    for(const [id,pending] of online.pendingLoot)if(now>=pending.until)restoreLoot(id);
    if(chestHold){
      const h=chestHold;
      if(!canInteractLoot()||h.cache.used||distBR(h.cache,hero)>LOOT_RADIUS||now-h.started>1800)cancelChestHold();
      else{
        const progress=S.clamp((now-h.started)/(1000*CHEST_HOLD),0,1),bar=$('chestProgress');
        bar.hidden=false;bar.style.setProperty('--hold',(progress*360)+'deg');
        bar.setAttribute('aria-valuenow',Math.round(progress*100));
      }
    }
    if(!movementInputAllowed())return;
    for(const cache of caches){
      const {kind}=cache.item;
      if(cache.type!=='drop'||cache.used||cache.flight)continue;
      if(distBR(cache,hero)>AUTO_LOOT_RADIUS){online.autoTried.delete(cache.id);continue;}
      if(online.pendingLoot.has(cache.id)||online.autoTried.has(cache.id))continue;
      const eligible=kind==='fragment'||kind==='potion'&&stats.pots<6||
        !action&&!online.prediction?.motion&&(kind==='weapon'&&!equipped||kind==='armor'&&!armor||kind==='helmet'&&!hero.helmet);
      if(eligible){
        online.autoTried.add(cache.id);hideLoot(cache,0,now);
      }
    }
  }

  function hideLoot(cache,attempt,now){
    cache.netPending=true;
    online.pendingLoot.set(cache.id,{attempt,until:now+850});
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
  usePotion=function(){if(!playing())return base.potion();if(phaseBR==='match'&&!paused&&!heroOut&&!gameInputBlocked())transmit({type:'potion'});};
  $('potionSlot').onclick=()=>usePotion();
  startLootInteraction=function(source){
    if(!playing())return base.interact(source);
    if(!canInteractLoot()||chestHold)return;
    const cache=nearbyLoot(),attempt=++online.lootSeq;
    if(!cache||cache.netPending||!transmit({type:'loot',id:cache.id,attempt,down:true}))return;
    const now=performance.now();
    if(cache.type==='chest'){
      chestHold={cache,source,attempt,started:now};
      const bar=$('chestProgress');
      bar.hidden=false;bar.style.setProperty('--hold','0deg');bar.setAttribute('aria-valuenow',0);
    }else{
      hideLoot(cache,attempt,now);updateLootPrompt();
    }
  };
  cancelChestHold=function(source=null){
    if(playing()&&chestHold&&(source===null||chestHold.source===source)){
      transmit({type:'loot',id:chestHold.cache.id,attempt:chestHold.attempt,down:false});
    }
    base.cancel(source);
  };
  releaseLootInteraction=function(source){
    if(!playing())return base.release(source);
    if(chestHold?.source!==source)return;
    if(performance.now()-chestHold.started<1000*CHEST_HOLD)cancelChestHold(source);
    else chestHold.source=null;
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
      if(dt>0){t+=dt;advanceLocalInput(now);interpolate(dt);renderLocalPackets(now);dirty=true;}
    }
    online.lastVisual=now;diagnosticsFrame(now);
  }
  requestAnimationFrame(extraFrame);
})();
