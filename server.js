'use strict';

const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {randomInt,randomUUID}=require('node:crypto');
const {performance}=require('node:perf_hooks');
const {WebSocketServer,WebSocket}=require('ws');
const {version}=require('./package.json');
const S=require('./online-shared');
const {Arena,DATA}=require('./online-arena');
const {createStream,prepareFrame,planSnapshot,record}=require('./online-replication');

const files=new Map([
  ['/', ['index.html','text/html; charset=utf-8']],
  ['/index.html',['index.html','text/html; charset=utf-8']],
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
  ['/assets/eclipse-courtyard.jpg',['assets/eclipse-courtyard.jpg','image/jpeg']],
  ['/online-shared.js',['online-shared.js','text/javascript; charset=utf-8']],
  ['/online-client.js',['online-client.js','text/javascript; charset=utf-8']],
  ['/presentation.js',['presentation.js','text/javascript; charset=utf-8']],
  ['/combat-focus.js',['combat-focus.js','text/javascript; charset=utf-8']],
  ['/mobile-hud.js',['mobile-hud.js','text/javascript; charset=utf-8']],
  ['/mobile-hud.css',['mobile-hud.css','text/css; charset=utf-8']]
]);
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
    res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
    res.end(req.method==='HEAD'?undefined:JSON.stringify({ok:true,game:'EMBERLAND: ECLIPSE',version,release:'COMBAT EVOLUTION',protocol:S.VERSION,tickRate:S.HZ}));
    return;
  }
  const file=files.get(pathname);
  if(!file){res.writeHead(404);res.end('Não encontrado');return;}
  fs.readFile(path.join(__dirname,file[0]),(error,buffer)=>{
    if(error){res.writeHead(404);res.end('Não encontrado');return;}
    res.writeHead(200,{'Content-Type':file[1],'Content-Length':buffer.length,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
    res.end(req.method==='HEAD'?undefined:buffer);
  });
}

function createGameServer({autoTick=true,snapshotHz=S.SNAPSHOT_HZ}={}){
  snapshotHz=Math.max(1,Math.min(S.HZ,Math.trunc(snapshotHz)||S.SNAPSHOT_HZ));
  const httpServer=http.createServer(httpRequest);
  const sockets=new WebSocketServer({
    noServer:true,maxPayload:4096,
    perMessageDeflate:{threshold:512,serverNoContextTakeover:true,clientNoContextTakeover:true,
      concurrencyLimit:8,zlibDeflateOptions:{level:1}}
  });
  const rooms=new Map(),privateRooms=new Map();
  const combat={weapons:DATA.weapons,armor:DATA.armor,bare:DATA.bare,colors:DATA.colors};
  let serverTick=0,nextRoom=1,simulationTimer=null,pingTimer=null,stepMean=0,stepLast=0;
  const describe=room=>({type:'waiting',status:room.status,mode:room.mode,code:room.code,owner:room.owner,
    players:room.connections.size,count:S.ROOM_SIZE,
    seconds:room.mode==='custom'?null:publicReady(room)?0:Math.max(0,(room.until-serverTick)/S.HZ)});
  const publicReady=room=>room.mode==='public'&&
    (room.connections.size>=S.PUBLIC_MIN_HUMANS||serverTick>=room.until);

  function privateCode(){
    const base=randomInt(9000);
    for(let i=0;i<9000;i++){
      const code=String(1000+(base+i)%9000);
      if(!privateRooms.has(code))return code;
    }
    return null;
  }

  function createRoom(mode,code=null){
    const room={id:'sala-'+nextRoom++,status:S.WAITING,arena:new Arena(),connections:new Map(),
      mode,code,owner:null,fillBots:true,until:mode==='public'?serverTick+S.WAIT_TICKS:null,
      lootVersion:-1,lootRecords:[],frameBudget:S.HZ-snapshotHz};
    rooms.set(room.id,room);
    if(code)privateRooms.set(code,room);
    return room;
  }

  function removeRoom(room){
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

  httpServer.on('upgrade',(req,socket,head)=>{
    const url=req.url?.split('?')[0];
    if(url!=='/'&&url!=='/ws'){socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');return;}
    if(sockets.clients.size>=256){socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');return;}
    sockets.handleUpgrade(req,socket,head,ws=>sockets.emit('connection',ws));
  });

  sockets.on('connection',ws=>{
    let p=null,room=null,windowAt=performance.now(),messages=0;
    ws.lastSeen=performance.now();ws.stream=createStream();ws.aspect=16/9;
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
        if(msg.type!=='join'||msg.version!==S.VERSION){ws.close(1008,'Versão incompatível');return;}
        if(msg.mode==='custom'){
          if(msg.operation==='create'){
            const code=privateCode();
            if(!code){rejectRoom(ws,'Não há códigos de sala disponíveis.');return;}
            room=createRoom('custom',code);
          }else if(msg.operation==='join'){
            if(typeof msg.code!=='string'||!/^[0-9]{4}$/.test(msg.code)){
              rejectRoom(ws,'Digite um código de 4 dígitos.');return;
            }
            room=privateRooms.get(msg.code);
            if(!room){rejectRoom(ws,'Sala não encontrada.');return;}
            if(room.status!==S.WAITING){rejectRoom(ws,'Esta partida já começou.');return;}
            if(room.connections.size>=S.ROOM_SIZE){rejectRoom(ws,'Esta sala está cheia.');return;}
          }else{rejectRoom(ws,'Escolha criar ou entrar em uma sala.');return;}
        }else if(msg.mode===undefined||msg.mode==='public'){
          room=[...rooms.values()].find(r=>r.mode==='public'&&r.status===S.WAITING&&r.connections.size<S.ROOM_SIZE)
            ||createRoom('public');
        }else{rejectRoom(ws,'Modo de jogo inválido.');return;}
        p=room.arena.join(randomUUID(),msg.profile);
        if(!p){rejectRoom(ws,'Esta sala está indisponível.');return;}
        room.connections.set(ws,p);clearTimeout(joinLimit);
        if(room.mode==='custom'&&!room.owner)room.owner=p.id;
        send(ws,{type:'welcome',version:S.VERSION,id:p.id,room:room.id,tickRate:S.HZ,snapshotRate:snapshotHz,combat,wait:describe(room),roster:room.arena.roster()},true);
        const entrant=JSON.stringify({type:'roster',add:[{id:p.id,bot:p.bot,profile:p.profile}]});
        for(const other of room.connections.keys())if(other!==ws)send(other,entrant,true);
        distribute(room,describe(room));
        return;
      }
      if(msg.type==='ping'){
        if(Number.isSafeInteger(msg.id)&&now-(ws.lastProbe||-1000)>=500){
          ws.lastProbe=now;
          send(ws,{type:'pong',id:msg.id,tick:serverTick,clock:now,queue:ws.bufferedAmount,stepMs:stepLast,stepMeanMs:stepMean});
        }
        return;
      }
      if(msg.status!==room.status)return;
      if(Number.isFinite(msg.aspect))ws.aspect=S.clamp(msg.aspect,.6,6);
      if(msg.type==='startMatch'){
        if(room.mode==='custom'&&room.status===S.WAITING&&room.owner===p.id){
          room.fillBots=msg.fillBots!==false;
          begin(room);
        }
      }else if(msg.type==='dropHelmet')room.arena.dropHelmet(p);
      else if(msg.type==='input')room.arena.input(p,msg);
      else room.arena.command(p,msg);
    });
    ws.on('close',()=>{
      clearTimeout(joinLimit);
      if(!p)return;
      room.connections.delete(ws);room.arena.disconnect(p);
      if(!room.connections.size)removeRoom(room);
      else if(room.status===S.WAITING){
        if(room.owner===p.id)room.owner=room.connections.values().next().value.id;
        distribute(room,{type:'roster',remove:[p.id]});
        distribute(room,describe(room));
      }
    });
  });

  function begin(room){
    const arena=room.arena;
    room.status=S.IN_MATCH;room.frameBudget=S.HZ-snapshotHz;
    arena.start({fillBots:room.fillBots});
    for(const ws of room.connections.keys())ws.stream=createStream();
    distribute(room,{type:'start',status:S.IN_MATCH,mode:room.mode,count:arena.players.size,seed:DATA.seed,half:DATA.half,walls:DATA.walls,roster:arena.roster(),
      mobs:DATA.mobs.map((m,i)=>({id:'m'+i,kind:m[2],name:m[3],max:m[4],elite:m[6],giant:m[7]}))});
  }

  function step(){
    const started=performance.now();
    serverTick++;
    for(const room of rooms.values()){
      const {arena}=room;
      if(room.status===S.WAITING){
        if(publicReady(room))begin(room);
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
      room.frameBudget+=arena.stage==='finished'?Math.min(snapshotHz,10):snapshotHz;
      if(room.frameBudget<S.HZ)continue;
      room.frameBudget-=S.HZ;
      if(room.lootVersion!==arena.lootVersion){
        room.lootVersion=arena.lootVersion;
        room.lootRecords=Array.from(arena.loot.values(),row=>record(row));
      }
      const prepared=prepareFrame(arena.snapshot(false),room.lootRecords);
      for(const [ws,player] of room.connections){
        const plan=planSnapshot(prepared,player,room.status,ws.stream,ws.aspect);
        if(send(ws,plan.packet))plan.commit();else plan.defer();
      }
      arena.events=[];
    }
    stepLast=performance.now()-started;
    stepMean=serverTick===1?stepLast:S.lerp(stepMean,stepLast,.12);
  }

  function startTimers(){
    if(!autoTick||simulationTimer!==null)return;
    const interval=1000/S.HZ;
    let next=performance.now()+interval;
    simulationTimer=setInterval(()=>{
      const now=performance.now();
      for(let i=0;now>=next&&i<5;i++,next+=interval)step();
      if(now-next>interval*5)next=now+interval;
    },10);
    pingTimer=setInterval(()=>{
      for(const ws of sockets.clients){
        if(performance.now()-ws.lastSeen>35000){ws.terminate();continue;}
        if(ws.readyState===WebSocket.OPEN)ws.ping();
      }
    },10000);
  }
  httpServer.on('listening',startTimers);

  function close(){
    clearInterval(simulationTimer);clearInterval(pingTimer);
    for(const ws of sockets.clients)ws.terminate();
    sockets.close();
    return new Promise(resolve=>httpServer.close(resolve));
  }
  return {httpServer,rooms,step,close};
}

if(require.main===module){
  const port=Number(process.env.PORT||3000);
  const host=process.env.HOST||'0.0.0.0';
  const game=createGameServer();
  game.httpServer.listen(port,host,()=>console.log('EMBERLAND: ECLIPSE • '+host+':'+game.httpServer.address().port+' • '+S.HZ+' ticks/s'));
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>void game.close());
}

module.exports={createGameServer};
