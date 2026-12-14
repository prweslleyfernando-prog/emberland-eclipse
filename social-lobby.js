'use strict';

const {randomUUID}=require('node:crypto');

const INVITE_MS=60_000,RECONNECT_MS=45_000;
function createSocialLobby({store,send,queue,gameStatus,busy,reservation,recovery=()=>null,tick}){
 const peers=new Map(),groups=new Map(),invites=new Map(),lastGone=new Map(),limits=new Map(),pairLimits=new Map(),outdated=new Set();
 const social=store.social;
 const presence=id=>gameStatus(id)||(peers.has(id)?peers.get(id).lobby?'lobby':'online':'offline');
 const memberInfo=(id,member)=>({id,profile:store.appearanceFor(id),career:store.publicProfile(id),ready:member.ready,emote:member.emote,
  connected:peers.has(id),presence:presence(id)});
 const partyState=g=>g&&({id:g.id,leader:g.leader,mode:g.mode,searching:!!g.entry,
  members:[...g.members].map(([id,m])=>memberInfo(id,m))});
 function snapshot(id,ws){
  const rows=social.friends(id).map(row=>({id:row.id,name:row.name,status:row.accepted?'friend':row.requester===id?'outgoing':'incoming',
   ...(row.accepted?{presence:presence(row.id)}:{})}));
  const pending=[...invites.values()].filter(invite=>invite.to===id).map(invite=>({
   id:invite.id,from:store.publicProfile(invite.from),mode:invite.group.mode,expires:invite.expires
  }));
  const match=recovery(id);
  send(ws,{type:'socialState',now:Date.now(),me:id,relationships:rows,invites:pending,blocks:social.blocks(id),self:store.publicProfile(id),
   group:partyState(groups.get(id)),resume:match?{teamSize:match.room.arena.teamSize}:null},true);
 }
 function refresh(id){
  if(!id)return;
  outdated.add(id);
  for(const f of social.friends(id))if(f.accepted)outdated.add(f.id);
  for(const member of groups.get(id)?.members.keys()||[])outdated.add(member);
 }
 function groupChanged(g){for(const id of g.members.keys())outdated.add(id);}
 function stop(g,clearReady=false){
  if(g.entry){queue.remove(g.entry);g.entry=null;}
  if(clearReady)for(const m of g.members.values())m.ready=false;
  groupChanged(g);
 }
 function clearInvites(g){
  for(const [key,item] of invites)if(item.group===g){invites.delete(key);outdated.add(item.to);}
 }
 function removeMember(g,id){
  stop(g,true);groups.delete(id);g.members.delete(id);outdated.add(id);
  if(g.leader===id){
   g.leader=[...g.members.keys()].find(x=>peers.has(x))??g.members.keys().next().value;
   clearInvites(g);
  }
  if(!g.members.size)clearInvites(g);
  groupChanged(g);
 }
 function create(id,mode=2){
  const group={id:randomUUID(),leader:id,mode,entry:null,members:new Map([[id,{ready:false,emote:null}]])};
  groups.set(id,group);outdated.add(id);return group;
 }
 const alone=g=>!g||(!g.entry&&g.members.size===1);
 function outgoing(id,other,requestedMode){
  let g=groups.get(id);
  const target=groups.get(other),mode=requestedMode===3?3:2;
  if(other===id||!peers.has(other)||busy(id)||!alone(target)||
     social.blocked(id,other)||!social.edge(id,other)?.accepted||
     g&&(g.leader!==id||g.entry||g.members.size>=g.mode)||
     [...invites.values()].some(x=>x.from===id&&x.to===other)||
     [...invites.values()].filter(x=>x.from===id||x.to===other).length>=12)return false;
  if(!g)g=create(id,mode);
  const key=randomUUID();
  invites.set(key,{id:key,group:g,from:id,to:other,expires:Date.now()+INVITE_MS});
  outdated.add(other);return true;
 }
 function answer(id,key,accept){
  const x=invites.get(key);
  if(!x||x.to!==id||x.expires<=Date.now())return false;
  invites.delete(key);outdated.add(id);
  if(!accept)return true;
  const g=x.group;
  const old=groups.get(id);
  if(g.leader!==x.from||groups.get(x.from)!==g||social.blocked(id,x.from)||
     !social.edge(id,x.from)?.accepted||!peers.get(x.from)?.lobby||g.entry||
     g.members.size>=g.mode||!alone(old)||busy(id)||busy(x.from))return false;
  if(old)removeMember(old,id);
  groups.set(id,g);g.members.set(id,{ready:false,emote:null});stop(g,true);
  for(const [key,other] of invites)if(other.to===id)invites.delete(key);
  return true;
 }
 function queueParty(id,g){
  if(g.leader!==id||g.entry||![...g.members].every(([id,m])=>(id===g.leader||m.ready)&&peers.get(id)?.lobby&&!busy(id)))return false;
  const entry={mode:g.mode,at:tick(),members:[...g.members.keys()].map(account=>({account,group:g}))};
  if(!queue.enqueue(entry))return false;
  g.entry=entry;groupChanged(g);return true;
 }
 function onMatched(g){
  g.entry=null;
  clearInvites(g);
  for(const m of g.members.values())m.ready=false;
  groupChanged(g);
 }
 function command(id,ws,msg){
  const other=typeof msg.id==='string'&&msg.id.length===36?msg.id:null,g=groups.get(id),actor=g?.members.get(id);
  const leader=g?.leader===id,peer=peers.get(id),inLobby=peer.lobby&&!busy(id);
  const people=rows=>rows.map(row=>({...row,presence:presence(row.id)}));
  switch(msg.type){
   case 'view':
    if(typeof msg.lobby==='boolean'&&peer.lobby!==msg.lobby){
     peer.lobby=msg.lobby;
     if(!peer.lobby&&g?.entry)stop(g,true);
     refresh(id);
    }
    return true;
   case 'sync':refresh(id);return true;
   case 'find':send(ws,{type:'socialList',list:'search',items:people(social.search(id,msg.query))},true);return true;
   case 'recent':send(ws,{type:'socialList',list:'recent',items:people(social.recent(id))},true);return true;
   case 'publicProfile':{
    if(!other||social.blocked(id,other))return false;
    const profile=store.publicProfile(other);
    if(!profile)return false;
    send(ws,{type:'publicProfile',profile:{...profile,presence:presence(other)}},true);return true;
   }
   case 'friendBlock':
   case 'friendUnblock':{
    if(!other||other===id)return false;
    const ok=msg.type==='friendBlock'?social.block(id,other):social.unblock(id,other);
    if(!ok)return false;
    if(msg.type==='friendBlock'){
     for(const [key,x] of invites)if(x.from===id&&x.to===other||x.from===other&&x.to===id)invites.delete(key);
     if(g&&g===groups.get(other))removeMember(g,id);
    }
    refresh(id);refresh(other);return true;
   }
   case 'friendRequest':
   case 'friendAnswer':
   case 'friendRemove':{
    if(!other||other===id)return false;
    const ok=msg.type==='friendRequest'?social.request(id,other):msg.type==='friendAnswer'?
     typeof msg.accept==='boolean'&&social.respond(id,other,msg.accept):social.remove(id,other);
    if(ok){outdated.add(id);outdated.add(other);}
    return ok;
   }
   case 'partyCreate':if(inLobby&&!g){create(id);return true;}return false;
   case 'invite':return !!other&&inLobby&&outgoing(id,other,msg.mode);
   case 'inviteAnswer':return typeof msg.accept==='boolean'&&(!msg.accept||inLobby)&&answer(id,other,msg.accept);
   case 'partyLeave':if(g){removeMember(g,id);return true;}return false;
   case 'partyKick':if(leader&&inLobby&&other!==id&&g.members.has(other)&&!g.entry){removeMember(g,other);return true;}return false;
   case 'partyLead':
    if(!leader||!inLobby||g.entry||other===id||!g.members.has(other)||!peers.get(other)?.lobby||busy(other))return false;
    g.leader=other;clearInvites(g);stop(g,true);return true;
   case 'partyMode':
    if(!leader||!inLobby||g.entry||![2,3].includes(msg.mode)||g.members.size>msg.mode)return false;
    if(g.mode!==msg.mode){g.mode=msg.mode;clearInvites(g);stop(g,true);}
    return true;
   case 'partyReady':
    if(!actor||!inLobby||g.entry||typeof msg.ready!=='boolean')return false;
    actor.ready=msg.ready;groupChanged(g);return true;
   case 'partyQueue':return !!g&&inLobby&&queueParty(id,g);
   case 'partyCancel':if(leader&&g.entry){stop(g);return true;}return false;
   case 'emote':{
    if(!actor||!inLobby||actor.emote?.until>Date.now())return false;
    const dance=store.appearanceFor(id)?.dance;if(!dance)return false;
    actor.emote={id:dance,until:Date.now()+4000};groupChanged(g);return true;
   }
   default:return false;
  }
 }
 function attach(ws,id,valid){
  const old=peers.get(id);
  const peer={ws,valid,lobby:true};
  peers.set(id,peer);lastGone.delete(id);
  if(old)old.ws.close(4001,'Sessão social substituída');
  refresh(id);
  const admission=reservation(id);if(admission)send(ws,admission,true);
  ws.lastSeen=performance.now();
  ws.on('pong',()=>{ws.lastSeen=performance.now();});
  ws.on('error',()=>ws.terminate());
  ws.on('message',(raw,binary)=>{
   if(binary||peers.get(id)!==peer)return;
   ws.lastSeen=performance.now();
   if(!valid()){ws.close(4003,'Sessão expirada');return;}
   let msg;try{msg=JSON.parse(raw.toString());}catch{return;}
   if(!msg||typeof msg.type!=='string')return;
   const now=Date.now(), limit=limits.get(id)||{};
   if(!limit.until||limit.until<now){limit.until=now+10_000;limit.count=0;}
   if(!limit.friendUntil||limit.friendUntil<now){limit.friendUntil=now+60_000;limit.friendCount=0;}
   limits.set(id,limit);
   if(++limit.count>25){if(limit.count===26)send(ws,{type:'socialError',message:'Aguarde antes de tentar novamente.'},true);return;}
   if(['friendRequest','invite'].includes(msg.type)&&++limit.friendCount>6){
    if(limit.friendCount===7)send(ws,{type:'socialError',message:'Aguarde antes de tentar novamente.'},true);return;
   }
   const throttle=['friendRequest','invite'].includes(msg.type)&&typeof msg.id==='string'&&msg.id.length===36?msg.type+':'+id+':'+msg.id:null;
   if(throttle&&pairLimits.get(throttle)>now){send(ws,{type:'socialError',message:'Aguarde antes de tentar novamente.'},true);return;}
   if(!command(id,ws,msg))send(ws,{type:'socialError',message:'Ação indisponível. Confira o grupo ou a solicitação.'},true);
   else if(throttle)pairLimits.set(throttle,now+60_000);
  });
  ws.on('close',()=>{
   if(peers.get(id)!==peer)return;
   peers.delete(id);
   const g=groups.get(id);
   if(g){lastGone.set(id,Date.now()+RECONNECT_MS);stop(g,true);}
   refresh(id);
  });
 }
 let nextCleanup=0;
 function step(now=Date.now()){
  if(now>=nextCleanup){
   nextCleanup=now+1000;
   for(const [id,end] of lastGone)if(now>=end){lastGone.delete(id);const g=groups.get(id);if(g)removeMember(g,id);}
   for(const [id,invite] of invites)if(now>=invite.expires){invites.delete(id);outdated.add(invite.to);}
   for(const [key,end] of pairLimits)if(end<=now)pairLimits.delete(key);
   for(const [id,limit] of limits)if(limit.until<now&&limit.friendUntil<now)limits.delete(id);
   if(tick()%(20*10)<20)for(const peer of peers.values())if(!peer.valid())peer.ws.close(4003,'Sessão expirada');
  }
  for(const id of outdated){const peer=peers.get(id);if(peer)snapshot(id,peer.ws);}
  outdated.clear();
 }
 const notify=(id,payload)=>{const peer=peers.get(id);if(peer)send(peer.ws,payload,true);};
 return {attach,refresh,step,onMatched,notify,hasGroup:id=>groups.has(id)};
}

module.exports={createSocialLobby};

