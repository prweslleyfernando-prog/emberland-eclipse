'use strict';

const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {createHash,randomInt,randomUUID}=require('node:crypto');
const {performance}=require('node:perf_hooks');
const {WebSocketServer,WebSocket}=require('ws');
const {version,gameVersion=version}=require('./package.json');
const S=require('./online-shared');
const T=require('./team-rules');
const {Arena,DATA,cleanProfile}=require('./online-arena');
const {createProgression}=require('./progression-api');
const Progress=require('./progression-match');
const Forge=require('./forge-arena');
const {createSocialLobby}=require('./social-lobby');
const {createPublicQueue}=require('./public-matchmaking');
const {createStream,prepareFrame,planSnapshot,record}=require('./online-replication');

const files=new Map([
  ['/', ['index.html','text/html; charset=utf-8']],
  ['/index.html',['index.html','text/html; charset=utf-8']],
  ['/emberland.webmanifest',['emberland.webmanifest','application/manifest+json; charset=utf-8']],
  ['/assets/app-icon-192.png',['assets/app-icon-192.png','image/png']],
  ['/assets/app-icon-512.png',['assets/app-icon-512.png','image/png']],
  ['/bot-ai.js',['bot-ai.js','text/javascript; charset=utf-8']],
  ['/ai-lab.html',['ai-lab.html','text/html; charset=utf-8']],
  ['/sword-lab.html',['sword-lab.html','text/html; charset=utf-8']],
  ['/sword-stage.js',['sword-stage.js','text/javascript; charset=utf-8']],
  ['/character-lab.html',['character-lab.html','text/html; charset=utf-8']],
  ['/character-stage.js',['character-stage.js','text/javascript; charset=utf-8']],
  ['/character-models.js',['character-models.js','text/javascript; charset=utf-8']],
  ['/weapon-master-lab.html',['weapon-master-lab.html','text/html; charset=utf-8']],
  ['/weapon-master-stage.js',['weapon-master-stage.js','text/javascript; charset=utf-8']],
  ['/weapon-master-poses.js',['weapon-master-poses.js','text/javascript; charset=utf-8']],
  ['/weapon-master-art.js',['weapon-master-art.js','text/javascript; charset=utf-8']],
  ['/weapon-master-live.js',['weapon-master-live.js','text/javascript; charset=utf-8']],
  ['/axe-lab.html',['axe-lab.html','text/html; charset=utf-8']],
  ['/axe-stage.js',['axe-stage.js','text/javascript; charset=utf-8']],
  ['/ai-lab-stage.js',['ai-lab-stage.js','text/javascript; charset=utf-8']],
  ['/cosmetic-lab.html',['cosmetic-lab.html','text/html; charset=utf-8']],
  ['/premium-catalog.js',['premium-catalog.js','text/javascript; charset=utf-8']],
  ['/premium-cosmetics.js',['premium-cosmetics.js','text/javascript; charset=utf-8']],
  ['/premium-expressions.js',['premium-expressions.js','text/javascript; charset=utf-8']],
  ['/premium-wardrobe.js',['premium-wardrobe.js','text/javascript; charset=utf-8']],
  ['/cosmetic-meshes.js',['cosmetic-meshes.js','text/javascript; charset=utf-8']],
  ['/cosmetic-stage.js',['cosmetic-stage.js','text/javascript; charset=utf-8']],
  ['/greatsword-lab.html',['greatsword-lab.html','text/html; charset=utf-8']],
  ['/greatsword-art.js',['greatsword-art.js','text/javascript; charset=utf-8']],
  ['/greatsword-stage.js',['greatsword-stage.js','text/javascript; charset=utf-8']],
  ['/ember-messages.js',['ember-messages.js','text/javascript; charset=utf-8']],
  ['/ember-i18n.js',['ember-i18n.js','text/javascript; charset=utf-8']],
  ['/ember-tutorial.js',['ember-tutorial.js','text/javascript; charset=utf-8']],
  ['/ember-launch.js',['ember-launch.js','text/javascript; charset=utf-8']],
  ['/ember-launch.css',['ember-launch.css','text/css; charset=utf-8']],
  ['/combat-balance.js',['combat-balance.js','text/javascript; charset=utf-8']],
  ['/identity-catalog.js',['identity-catalog.js','text/javascript; charset=utf-8']],
  ['/identity.css',['identity.css','text/css; charset=utf-8']],
  ['/assets/inter-latin-wght-normal.woff2',['assets/inter-latin-wght-normal.woff2','font/woff2']],
  ['/assets/barlow-condensed-latin-700-normal.woff2',['assets/barlow-condensed-latin-700-normal.woff2','font/woff2']],
  ['/assets/barlow-condensed-latin-800-normal.woff2',['assets/barlow-condensed-latin-800-normal.woff2','font/woff2']],
  ['/assets/eclipse-audience-hall.webp',['assets/eclipse-audience-hall.webp','image/webp']],
  ['/visual-identity.css',['visual-identity.css','text/css; charset=utf-8']],
  ['/visual-identity.js',['visual-identity.js','text/javascript; charset=utf-8']],
  ['/assets/eclipse-courtyard.jpg',['assets/eclipse-courtyard.jpg','image/jpeg']],
  ['/online-shared.js',['online-shared.js','text/javascript; charset=utf-8']],
  ['/online-client.js',['online-client.js','text/javascript; charset=utf-8']],
  ['/equipment-rules.js',['equipment-rules.js','text/javascript; charset=utf-8']],
  ['/equipment-ui.js',['equipment-ui.js','text/javascript; charset=utf-8']],
  ['/equipment-art.js',['equipment-art.js','text/javascript; charset=utf-8']],
  ['/blessing-rules.js',['blessing-rules.js','text/javascript; charset=utf-8']],
  ['/blessing-client.js',['blessing-client.js','text/javascript; charset=utf-8']],
  ['/blessing-art.js',['blessing-art.js','text/javascript; charset=utf-8']],
  ['/blessing.css',['blessing.css','text/css; charset=utf-8']],
  ['/equipment.css',['equipment.css','text/css; charset=utf-8']],
  ['/wild-creatures.js',['wild-creatures.js','text/javascript; charset=utf-8']],
  ['/wild-client.js',['wild-client.js','text/javascript; charset=utf-8']],
  ['/wild-motion.js',['wild-motion.js','text/javascript; charset=utf-8']],
  ['/wild-art.js',['wild-art.js','text/javascript; charset=utf-8']],
  ['/creature-lab.html',['creature-lab.html','text/html; charset=utf-8']],
  ['/creature-lab-stage.js',['creature-lab-stage.js','text/javascript; charset=utf-8']],
  ['/forge-rules.js',['forge-rules.js','text/javascript; charset=utf-8']],
  ['/forge-ui.js',['forge-ui.js','text/javascript; charset=utf-8']],
  ['/forge-art.js',['forge-art.js','text/javascript; charset=utf-8']],
  ['/forge.css',['forge.css','text/css; charset=utf-8']],
  ['/forge-lab.html',['forge-lab.html','text/html; charset=utf-8']],
  ['/forge-lab-stage.js',['forge-lab-stage.js','text/javascript; charset=utf-8']],
  ['/team-rules.js',['team-rules.js','text/javascript; charset=utf-8']],
  ['/progression-rules.js',['progression-rules.js','text/javascript; charset=utf-8']],
  ['/progression-ui.js',['progression-ui.js','text/javascript; charset=utf-8']],
  ['/progression.css',['progression.css','text/css; charset=utf-8']],
  ['/team-ui.js',['team-ui.js','text/javascript; charset=utf-8']],
  ['/team-art.js',['team-art.js','text/javascript; charset=utf-8']],
  ['/team.css',['team.css','text/css; charset=utf-8']],
  ['/social-ui.js',['social-ui.js','text/javascript; charset=utf-8']],
  ['/social.css',['social.css','text/css; charset=utf-8']],
  ['/match-events.js',['match-events.js','text/javascript; charset=utf-8']],
  ['/match-feedback.js',['match-feedback.js','text/javascript; charset=utf-8']],
  ['/match-evolution.js',['match-evolution.js','text/javascript; charset=utf-8']],
  ['/weapon-icons.js',['weapon-icons.js','text/javascript; charset=utf-8']],
  ['/world-evolution.js',['world-evolution.js','text/javascript; charset=utf-8']],
  ['/world-interiors.js',['world-interiors.js','text/javascript; charset=utf-8']],
  ['/world-expansion.js',['world-expansion.js','text/javascript; charset=utf-8']],
  ['/battle-progression.js',['battle-progression.js','text/javascript; charset=utf-8']],
  ['/world-expansion-client.js',['world-expansion-client.js','text/javascript; charset=utf-8']],
  ['/presentation.js',['presentation.js','text/javascript; charset=utf-8']],
  ['/combat-focus.js',['combat-focus.js','text/javascript; charset=utf-8']],
  ['/mobile-hud.js',['mobile-hud.js','text/javascript; charset=utf-8']],
  ['/mobile-hud.css',['mobile-hud.css','text/css; charset=utf-8']]
]);

const release='Stability & Quality of Life';
// Keep a new URL for the bundle after every restart with changed local assets,
// even for a development build that retains the same display version.
const bundleHash=createHash('sha256').update(gameVersion);
for(const filename of new Set([...files.values()].map(([filename])=>filename))){
 try{
  const stat=fs.statSync(path.join(__dirname,filename));
  bundleHash.update(JSON.stringify([filename,stat.size,stat.mtimeMs]));
 }catch(error){if(error.code!=='ENOENT')throw error;}
}
const build=bundleHash.digest('hex').slice(0,12);
const assetOrigin='http://emberland.local';
function versionAsset(value){
 if(!value||value.startsWith('#')||value.startsWith('//')||/^[a-z][a-z\d+.-]*:/i.test(value))return value;
 const url=new URL(value,assetOrigin);
 if(url.origin!==assetOrigin||!files.has(url.pathname))return value;
 url.searchParams.set('v',build);
 return url.pathname+url.search+url.hash;
}
function versionedContent([filename,contentType],buffer){
 if(filename==='index.html'){
  return Buffer.from(buffer.toString('utf8').replace(/<(?:script|link|img)\b[^>]*>/gi,tag=>
   tag.replace(/\b(src|href)=(["'])([^"']*)\2/gi,(_,attribute,quote,value)=>attribute+'='+quote+versionAsset(value)+quote)));
 }
 if(filename==='emberland.webmanifest'){
  const manifest=JSON.parse(buffer);
  manifest.start_url=versionAsset(manifest.start_url);
  for(const icon of manifest.icons)icon.src=versionAsset(icon.src);
  return Buffer.from(JSON.stringify(manifest));
 }
 if(contentType.startsWith('text/css')){
  return Buffer.from(buffer.toString('utf8').replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/gi,
   (_,quote,value)=>'url('+quote+versionAsset(value.trim())+quote+')'));
 }
 return buffer;
}
const maximumBuffered=256*1024;
const send=(ws,content,control=false)=>{
  if(ws.readyState!==WebSocket.OPEN)return false;
  if(ws.bufferedAmount>maximumBuffered){
    if(!control)return false;
    if(ws.bufferedAmount>maximumBuffered*4){ws.terminate();return false;}
  }
  ws.send(typeof content==='string'?content:JSON.stringify(content));
  return true;
};

function httpRequest(req,res){
  const pathname=req.url?.split('?')[0];
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{Allow:'GET, HEAD'});res.end();return;}
  if(pathname==='/healthz'){
    res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Emberland-Build':build});
    res.end(req.method==='HEAD'?undefined:JSON.stringify({ok:true,game:'EMBERLAND: ECLIPSE',version:gameVersion,release,build,protocol:S.VERSION,tickRate:S.HZ}));
    return;
  }
  const file=files.get(pathname);
  if(!file){res.writeHead(404);res.end('Não encontrado');return;}
  fs.readFile(path.join(__dirname,file[0]),(error,buffer)=>{
    if(error){res.writeHead(404);res.end('Não encontrado');return;}
    const body=versionedContent(file,buffer);
    res.writeHead(200,{'Content-Type':file[1],'Content-Length':body.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Emberland-Build':build});
    res.end(req.method==='HEAD'?undefined:body);
  });
}

function createGameServer({autoTick=true,snapshotHz=S.SNAPSHOT_HZ,warmupSeconds=30,progression:options={}}={}){
  snapshotHz=Math.max(1,Math.min(S.HZ,Math.trunc(snapshotHz)||S.SNAPSHOT_HZ));
  const progression=createProgression({file:':memory:',...options,cleanAppearance:cleanProfile,catalog:DATA.profile});
  const httpServer=http.createServer((req,res)=>{
    if(progression.production&&['/forge-lab.html','/forge-lab-stage.js','/creature-lab.html','/creature-lab-stage.js'].includes(req.url?.split('?')[0])){res.writeHead(404);res.end();return;}
    if(req.url?.startsWith('/api/progression/'))progression.handle(req,res);
    else httpRequest(req,res);
  });
  const sockets=new WebSocketServer({
    noServer:true,maxPayload:4096,
    perMessageDeflate:{threshold:512,serverNoContextTakeover:true,clientNoContextTakeover:true,
      concurrencyLimit:8,zlibDeflateOptions:{level:1}}
  });
  const rooms=new Map(),privateRooms=new Map();
  const combat={weapons:DATA.weapons,armor:DATA.armor,bare:DATA.bare,colors:DATA.colors};
  let serverTick=0,nextRoom=1,simulationTimer=null,pingTimer=null,stepMean=0,stepLast=0,replicationMs=0;
  const stepSamples=new Float32Array(64);
  const arenaSamples=new Float32Array(64),replicationSamples=new Float32Array(64),timerSamples=new Float32Array(64);
  let timerCycles=0,catchupSteps=0,timerResets=0;
  const warmTicks=Math.round(S.clamp(Number(warmupSeconds)||30,1,120)*S.HZ);
  const admissions=new Map();
  const queue=createPublicQueue({launch:foundMatch});
  const social=createSocialLobby({store:progression.store,send,queue,gameStatus,busy,reservation,recovery:accountMatch,tick:()=>serverTick});
  const describe=room=>({type:'waiting',status:room.status,mode:room.mode,code:room.code,owner:room.owner,
    players:room.connections.size,count:S.ROOM_SIZE,teamSize:room.arena.teamSize,
    ...(room.mode==='custom'&&room.arena.teamSize>1?{members:[...room.connections.values()].map(p=>({id:p.id,name:p.profile.name,ready:!!p.ready}))}:{}),
    ...(room.warming?{warming:true,bots:room.fillBots?S.ROOM_SIZE-room.connections.size:0}:{}),
    seconds:room.warming?Math.max(0,(room.until-serverTick)/S.HZ):room.mode==='custom'?null:publicReady(room)?0:Math.max(0,(room.until-serverTick)/S.HZ)});
  const publicReady=room=>room.mode==='public'&&!room.warming&&
    (room.connections.size>=(progression.competitive?S.ROOM_SIZE:S.PUBLIC_MIN_HUMANS)||serverTick>=room.until)&&
    (room.fillBots||new Set([...room.connections.values()].map(p=>p.team)).size>1);

  function privateCode(){
    const base=randomInt(9000);
    for(let i=0;i<9000;i++){
      const code=String(1000+(base+i)%9000);
      if(!privateRooms.has(code))return code;
    }
    return null;
  }

  function createRoom(mode,code=null,teamSize=1){
    const room={id:'sala-'+nextRoom++,status:S.WAITING,arena:new Arena({teamSize}),connections:new Map(),
      mode,createdCustom:mode==='custom',code,owner:null,fillBots:true,until:mode==='public'?serverTick+S.WAIT_TICKS:null,
      lootVersion:-1,lootRecords:[],frameBudget:S.HZ-snapshotHz};
    rooms.set(room.id,room);
    if(code)privateRooms.set(code,room);
    return room;
  }

  function removeRoom(room){
    for(const id of room.admitted||[])if(admissions.get(id)?.room===room){admissions.delete(id);social.refresh(id);}
    for(const q of room.arena.players.values())if(q.ticket)teamSessions.delete(q.ticket);
    rooms.delete(room.id);
    if(room.code)privateRooms.delete(room.code);
  }

  function rejectRoom(ws,message){
    send(ws,{type:'roomError',message},true);
    ws.close(1008,'Sala indisponível');
  }
  const distribute=(room,msg)=>{
    const encoded=JSON.stringify(msg);
    for(const client of room.connections.keys())send(client,encoded,true);
  };

  function gameStatus(id){
    for(const room of rooms.values())for(const p of room.connections.values())if(p.accountId===id){
      if(room.arena.stage==='finished')return 'result';
      return room.status===S.IN_MATCH?'match':'warmup';
    }
    return null;
  }
  function busy(id){
    return !!(gameStatus(id)||admissions.has(id)||queue.hasAccount(id)||accountMatch(id));
  }
  function reservation(id){
    const entry=admissions.get(id);
    return entry?.room.warming?{type:'matchFound',room:entry.room.id,mode:entry.room.arena.teamSize}:null;
  }
  function foundMatch(mode,members,tick,existing=null){
    const room=existing||createRoom('public',null,mode);
    room.warming=true;room.until=tick+warmTicks;room.admitted=new Set();
    for(const m of members){
      if(m.attach)m.attach(room,m.team);
      else{
        room.admitted.add(m.account);admissions.set(m.account,{room,team:m.team});
        social.notify(m.account,reservation(m.account));social.refresh(m.account);
      }
    }
    for(const g of new Set(members.flatMap(m=>m.group?[m.group]:[])))social.onMatched(g);
    distribute(room,describe(room));
  }

  httpServer.on('upgrade',(req,socket,head)=>{
    const url=req.url?.split('?')[0];
    if(url!=='/'&&url!=='/ws'&&url!=='/social'){socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');return;}
    if(sockets.clients.size>=256){socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');return;}
    const account=progression.onUpgrade(req);
    if(url==='/social'&&!account){socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');return;}
    sockets.handleUpgrade(req,socket,head,ws=>{
      if(url==='/social')social.attach(ws,account,()=>progression.onUpgrade(req)===account);
      else sockets.emit('connection',ws,account);
    });
  });

  const teamSessions=new Map();
  const reconnectTicks=Math.round(T.parameters.reconnect*S.HZ);
  function recoverable(room,p){
    if(room.status!==S.IN_MATCH||p.abandoned)return false;
    if(p.reconnectUntil)return p.reconnectUntil>room.arena.tick;
    return [...room.connections.values()].includes(p);
  }
  function accountMatch(id){
    if(!id)return null;
    for(const room of rooms.values())for(const p of room.arena.players.values()){
      if(p.accountId===id&&p.ticket&&recoverable(room,p))return {room,p};
    }
    return null;
  }
  function neutral(p){
    p.inputs.length=0;p.input={x:0,y:0};
    p.hold=p.reviving=null;
    Forge.cancel(p);
  }
  const welcome=(ws,room,p)=>send(ws,{type:'welcome',version:S.VERSION,id:p.id,room:room.id,tickRate:S.HZ,snapshotRate:snapshotHz,combat,
    wait:describe(room),roster:room.arena.roster(),...(p.ticket?{session:p.ticket}:{}),
    sequences:{input:p.lastSequence||0,attack:p.lastRequest||0,loot:p.lastLootRequest||0}},true);
  sockets.on('connection',(ws,accountId)=>{
    let p=null,room=null,queued=null,windowAt=performance.now(),messages=0;
    function detach(voluntary){
      if(!p||!room.connections.delete(ws))return;
      if(!voluntary&&p.ticket&&room.status===S.IN_MATCH){
        neutral(p);
        p.reconnectUntil=room.arena.tick+reconnectTicks;
      }else{
        if(voluntary)p.abandoned=true;
        if(p.ticket)teamSessions.delete(p.ticket);
        p.reconnectUntil=0;room.arena.disconnect(p);
        if(room.status===S.WAITING){
          if(room.owner===p.id)room.owner=room.connections.values().next().value?.id;
          distribute(room,{type:'roster',remove:[p.id]});distribute(room,describe(room));
        }
      }
      social.refresh(accountId);
    }
    function attach(target,profile,team=undefined){
      room=target;p=room.arena.join(randomUUID(),profile);
      if(!p){rejectRoom(ws,'Esta sala está indisponível.');return;}
      if(team!==undefined&&team!==null)p.team=team;
      p.accountId=accountId;
      if(!progression.development)p.danceRestricted=true;
      room.connections.set(ws,p);clearTimeout(joinLimit);
      if(room.mode==='custom'&&!room.owner)room.owner=p.id;
      p.ticket=randomUUID();teamSessions.set(p.ticket,{room,p});
      if(room.warming)send(ws,{type:'matchFound',room:room.id,mode:room.arena.teamSize},true);
      welcome(ws,room,p);
      const entrant=JSON.stringify({type:'roster',add:[{id:p.id,bot:p.bot,profile:p.profile,team:p.team}]});
      for(const other of room.connections.keys())if(other!==ws)send(other,entrant,true);
      distribute(room,describe(room));social.refresh(accountId);
    }
    ws.lastSeen=performance.now();ws.stream=createStream();ws.aspect=16/9;ws.deferredSnapshots=0;
    const joinLimit=setTimeout(()=>{if(!p)ws.close(1008,'Lobby');},6000);
    joinLimit.unref();
    ws.on('pong',()=>{ws.lastSeen=performance.now();});
    ws.on('error',()=>{ws.terminate();});
    ws.on('message',(raw,binary)=>{
      if(binary)return;
      const now=performance.now();ws.lastSeen=now;
      if(now-windowAt>1000){windowAt=now;messages=0;}
      if(++messages>85){ws.close(1008,'Limite de mensagens');return;}
      let msg;
      try{msg=JSON.parse(raw.toString());}catch{return;}
      if(!msg||!Object.hasOwn(msg,'type')||typeof msg.type!=='string')return;
      if(!p){
        if(queued){if(msg.type==='cancelQueue'){queue.remove(queued);queued=null;ws.close(1000,'Busca cancelada');}return;}
        if(msg.type!=='join'||msg.version!==S.VERSION){ws.close(1008,'Versão incompatível');return;}
        if(msg.mode==='resume'){
          const found=typeof msg.resume==='string'?teamSessions.get(msg.resume):accountMatch(accountId);
          if(!found||(found.p.accountId??null)!==(accountId??null)||!recoverable(found.room,found.p)){
            send(ws,{type:'resumeUnavailable'},true);ws.close(1008,'Partida indisponível');return;
          }
          ({room,p}=found);
          for(const [older,player] of room.connections){
            if(player!==p)continue;
            room.connections.delete(older);older.close(4001,'Sessão de partida substituída');
          }
          p.reconnectUntil=0;neutral(p);p.forgeSeq=0;
          room.connections.set(ws,p);clearTimeout(joinLimit);welcome(ws,room,p);send(ws,startPacket(room),true);social.refresh(accountId);
          return;
        }
        if(msg.mode==='admission'){
          const entry=accountId&&admissions.get(accountId);
          if(!entry?.room.warming||msg.room!==entry.room.id||[...entry.room.connections.values()].some(p=>p.accountId===accountId)){
            rejectRoom(ws,'Esta vaga não está disponível.');return;
          }
          attach(entry.room,progression.store.appearanceFor(accountId),entry.team);return;
        }
        if(accountId&&(busy(accountId)||social.hasGroup(accountId))){
          rejectRoom(ws,'Use o painel do grupo ou conclua a partida atual.');return;
        }
        const teamSize=T.size(msg.teamSize);
        if(msg.teamSize!==undefined&&!T.supported.includes(msg.teamSize)){rejectRoom(ws,'Modo de equipe inválido.');return;}
        if(msg.mode==='custom'){
          if(msg.operation==='create'){
            const code=privateCode();
            if(!code){rejectRoom(ws,'Não há códigos de sala disponíveis.');return;}
            room=createRoom('custom',code,teamSize);
          }else if(msg.operation==='join'){
            if(typeof msg.code!=='string'||!/^[0-9]{4}$/.test(msg.code)){
              rejectRoom(ws,'Digite um código de 4 dígitos.');return;
            }
            room=privateRooms.get(msg.code);
            if(!room){rejectRoom(ws,'Sala não encontrada.');return;}
            if(room.status!==S.WAITING){rejectRoom(ws,'Esta partida já começou.');return;}
            if(room.connections.size>=(room.arena.teamSize===1?S.ROOM_SIZE:room.arena.teamSize)){rejectRoom(ws,'Esta sala está cheia.');return;}
          }else{rejectRoom(ws,'Escolha criar ou entrar em uma sala.');return;}
        }else if(msg.mode!==undefined&&msg.mode!=='public'){rejectRoom(ws,'Modo de jogo inválido.');return;}
        const profile=accountId?progression.store.appearanceFor(accountId):progression.development?msg.profile:{name:msg.profile?.name,body:msg.profile?.body};
        if(room){
          if(room.arena.teamSize!==teamSize){rejectRoom(ws,'Modo de equipe inválido.');return;}
          attach(room,profile);return;
        }
        queued={mode:teamSize,at:serverTick,members:[{account:accountId,attach:(match,team)=>{queued=null;attach(match,profile,team);}}]};
        if(!queue.enqueue(queued)){rejectRoom(ws,'Já existe uma busca ativa.');return;}
        clearTimeout(joinLimit);send(ws,{type:'queued'},true);return;
      }
      if(!room.connections.has(ws))return;
      if(msg.type==='ping'){
        if(Number.isSafeInteger(msg.id)&&now-(ws.lastProbe||-1000)>=500){
          ws.lastProbe=now;
          send(ws,{type:'pong',id:msg.id,tick:serverTick,clock:now,queue:ws.bufferedAmount,stepMs:stepLast,stepMeanMs:stepMean,
            stepPeakMs:Math.max(...stepSamples),replicationMs,arenaPeakMs:Math.max(...arenaSamples),
            replicationPeakMs:Math.max(...replicationSamples),timerPeakMs:Math.max(...timerSamples),catchupSteps,timerResets,
            deferredSnapshots:ws.deferredSnapshots});
        }
        return;
      }
      if(msg.status!==room.status)return;
      if(Number.isFinite(msg.aspect))ws.aspect=S.clamp(msg.aspect,.6,6);
      if(msg.type==='leave'){
        detach(true);ws.close(1000,'Saída voluntária');return;
      }
      if(msg.type==='resync'&&Number.isSafeInteger(msg.id)&&msg.id>0&&now-(ws.lastSync??-1000)>=250){
        neutral(p);ws.lastSync=now;
        ws.syncId=msg.id;
        const events=ws.stream.events;
        ws.stream=createStream();ws.stream.events=events;
        return;
      }
      if(msg.type==='ready'&&room.mode==='custom'&&room.status===S.WAITING&&room.arena.teamSize>1){
        if(typeof msg.ready==='boolean'){p.ready=msg.ready;distribute(room,describe(room));}
      }else if(msg.type==='startMatch'){
        if(room.mode==='custom'&&room.status===S.WAITING&&room.owner===p.id){
          const teams=room.arena.teamSize>1;
          if(teams&&[...room.connections.values()].some(q=>!q.ready))return;
          room.fillBots=msg.fillBots!==false;
          if(teams&&msg.publicFill===true){
            privateRooms.delete(room.code);room.code=null;room.mode='public';room.until=serverTick+S.WAIT_TICKS;
            distribute(room,describe(room));
          }else if(!teams||room.fillBots)begin(room);
        }
      }else if(msg.type==='dropHelmet')room.arena.dropHelmet(p);
      else if(msg.type==='input')room.arena.input(p,msg);
      else room.arena.command(p,msg);
    });
    ws.on('close',code=>{
      clearTimeout(joinLimit);
      if(queued)queue.remove(queued);
      detach(code===4000);
    });
  });

  function startPacket(room){
    const arena=room.arena;
    return {type:'start',status:S.IN_MATCH,mode:room.mode,teamSize:arena.teamSize,count:arena.players.size,seed:DATA.seed,half:DATA.half,worldArt:DATA.worldRevision,walls:[],roster:arena.roster(),eclipse:{stages:DATA.zone,center:arena.center},
      mobs:arena.mobs.map(m=>({id:m.id,kind:m.kind,name:m.name,max:m.max,elite:m.elite,giant:m.giant,wild:m.wild}))};
  }

  function begin(room){
    const arena=room.arena;
    room.status=S.IN_MATCH;room.frameBudget=S.HZ-snapshotHz;room.warming=false;
    for(const id of room.admitted||[])if(admissions.get(id)?.room===room){admissions.delete(id);social.refresh(id);}
    arena.start({fillBots:room.fillBots});
    if([...arena.players.values()].some(p=>p.accountId))room.progressionRound=Progress.freeze(room);
    for(const ws of room.connections.keys())ws.stream=createStream();
    distribute(room,startPacket(room));
    for(const p of room.connections.values())social.refresh(p.accountId);
  }

  function step(){
    const started=performance.now();
    let arenaWork=0,replicationWork=0;
    serverTick++;
    for(const room of rooms.values()){
      if(!room.createdCustom||room.mode!=='public'||room.warming||room.status!==S.WAITING||!room.connections.size||serverTick<room.until)continue;
      const members=queue.take(room.arena.teamSize,2);
      if(members.length||room.fillBots)foundMatch(room.arena.teamSize,members,serverTick,room);
    }
    queue.step(serverTick);
    for(const room of rooms.values()){
      const {arena}=room;
      if((!room.warming||serverTick>=room.until)&&!room.connections.size&&![...arena.players.values()].some(p=>p.reconnectUntil>arena.tick)){removeRoom(room);continue;}
      const arenaAt=performance.now();
      if(room.status===S.WAITING){
        if(room.warming?serverTick>=room.until:publicReady(room))begin(room);
        else{
          arena.stepWarmup();
          if(room.mode==='public'&&serverTick%5===0)distribute(room,describe(room));
        }
      }
      if(arena.stage==='match')arena.step();
      else if(arena.stage==='finished'){
        arena.tick++;
        if(arena.tick-arena.finishTick>S.HZ*60){
          for(const ws of room.connections.keys())ws.close(1000,'Partida concluída');
          removeRoom(room);continue;
        }
      }
      arenaWork+=performance.now()-arenaAt;
      if(arena.stage==='finished'&&!room.socialFinished){
        room.socialFinished=true;
        for(const p of room.connections.values())social.refresh(p.accountId);
      }
      if(room.progressionRound&&!room.progressionSaved&&arena.stage==='finished'&&arena.tick>=(room.progressionRetry||0)){
        try{
          const result=Progress.result(room);
          const receipts=result?progression.store.recordMatch(result):new Map();
          room.progressionSaved=true;
          for(const [ws,p] of room.connections){
            const earned=receipts.get(p.accountId);
            if(earned)send(ws,{type:'progression',...earned},true);
          }
        }catch(error){
          console.error('Progression write failed:',error.code||error.name);
          room.progressionRetry=arena.tick+S.HZ*2;
        }
      }
      room.frameBudget+=arena.stage==='finished'?Math.min(snapshotHz,10):snapshotHz;
      if(room.frameBudget<S.HZ)continue;
      room.frameBudget-=S.HZ;
      if(!room.connections.size){arena.events=[];continue;}
      const replicateAt=performance.now();
      if(room.lootVersion!==arena.lootVersion){
        room.lootVersion=arena.lootVersion;
        room.lootRecords=Array.from(arena.loot.values(),row=>record(row));
      }
      const prepared=prepareFrame(arena.snapshot(false),room.lootRecords);
      for(const [ws,player] of room.connections){
        const plan=planSnapshot(prepared,player,room.status,ws.stream,ws.aspect);
        if(ws.syncId)plan.packet.sync=ws.syncId;
        if(send(ws,plan.packet)){plan.commit();ws.syncId=0;}
        else{ws.deferredSnapshots++;plan.defer();}
      }
      const cost=performance.now()-replicateAt;
      replicationWork+=cost;
      replicationMs=replicationMs?S.lerp(replicationMs,cost,.12):cost;
      arena.events=[];
    }
    social.step();
    stepLast=performance.now()-started;
    stepSamples[serverTick%stepSamples.length]=stepLast;
    arenaSamples[serverTick%arenaSamples.length]=arenaWork;
    replicationSamples[serverTick%replicationSamples.length]=replicationWork;
    stepMean=serverTick===1?stepLast:S.lerp(stepMean,stepLast,.12);
  }

  function startTimers(){
    if(!autoTick||simulationTimer!==null)return;
    const interval=1000/S.HZ;
    let next=performance.now()+interval;
    simulationTimer=setInterval(()=>{
      const now=performance.now();
      if(now<next)return;
      timerSamples[timerCycles++%timerSamples.length]=now-next;
      for(let i=0;now>=next&&i<5;i++,next+=interval){
        if(i>0)catchupSteps++;
        step();
      }
      if(now-next>interval*5){next=now+interval;timerResets++;}
    },10);
    pingTimer=setInterval(()=>{
      for(const ws of sockets.clients){
        if(performance.now()-ws.lastSeen>35000){ws.terminate();continue;}
        if(ws.readyState===WebSocket.OPEN)ws.ping();
      }
    },10000);
  }
  httpServer.on('listening',startTimers);

  let closing;
  function close(){
    if(closing)return closing;
    clearInterval(simulationTimer);clearInterval(pingTimer);
    for(const ws of sockets.clients)ws.terminate();
    closing=Promise.all([
      new Promise(resolve=>sockets.close(resolve)),new Promise(resolve=>httpServer.close(resolve))
    ]).then(()=>progression.store.close());
    return closing;
  }
  return {httpServer,rooms,step,close};
}

if(require.main===module){
  const port=Number(process.env.PORT||3000);
  const host=process.env.HOST||'0.0.0.0';
  const production=process.env.NODE_ENV==='production';
  const file=process.env.EMBERLAND_DB_PATH||(!production?path.join(__dirname,'.emberland-data','progression.sqlite'):null);
  if(!file||production&&file===':memory:')throw Error('Configure EMBERLAND_DB_PATH on persistent storage');
  const game=createGameServer({warmupSeconds:process.env.EMBERLAND_WARMUP_SECONDS,progression:{file,production,origin:process.env.EMBERLAND_ORIGIN,
    competitive:!production&&process.env.EMBERLAND_COMPETITIVE==='1'}});
  game.httpServer.listen(port,host,()=>console.log('EMBERLAND: ECLIPSE • '+host+':'+game.httpServer.address().port+' • '+S.HZ+' ticks/s'));
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>void game.close());
}

module.exports={createGameServer};
