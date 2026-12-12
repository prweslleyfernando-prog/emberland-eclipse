'use strict';

const {WAITING,clamp}=require('./online-shared');
const token=value=>typeof value==='object'&&value!==null?JSON.stringify(value):value;
const round=value=>Math.round(value*1000)/1000;
const remoteFields=['x','y','a','hp','dead','w','r','slow','veil','hop','roll','emote','emoji','viewers','teleport','ac'];
const critical=new Set(['collect','chest','lootRejected','rejected','shotEnd','elimination','finished','boss']);

function record(row,fields=Object.keys(row)){
  if(Array.isArray(row))return {row,key:row[0],tokens:JSON.stringify(row),x:row[1],y:row[2]};
  const values={};
  for(const field of fields)if(field!=='id')values[field]=token(row[field]);
  return {row,key:row.id,tokens:values,x:row.x,y:row.y};
}

function createStream(){return {groups:{},dead:null,zone:null,winner:null,events:[]};}

function interestRadius(aspect){
  const wide=clamp(Number.isFinite(aspect)?aspect:16/9,.6,6);
  return Math.max(31,Math.hypot(7*wide+12,20)+4);
}

function prepareFrame(frame,loot){
  const zone={x:round(frame.zone.x),y:round(frame.zone.y),r:round(frame.zone.r)};
  return {
    frame,zone,zoneKey:JSON.stringify(zone),
    dead:frame.players.filter(p=>p.dead).map(p=>p.id),
    players:new Map(frame.players.map(p=>[p.id,{own:record(p),remote:record(p,remoteFields)}])),
    mobs:frame.mobs.map(row=>record(row)),shots:frame.shots.map(row=>record(row)),loot
  };
}

function groupDelta(visible,previous){
  const next=new Map(),set=[],drop=[];
  for(const entry of visible){
    const {key,row,tokens}=entry,old=previous?.get(key);
    next.set(key,tokens);
    if(typeof tokens==='string'){
      if(old!==tokens)set.push(row);
      continue;
    }
    const change={id:key};
    for(const field of Object.keys(tokens))if(!old||tokens[field]!==old[field])change[field]=row[field];
    if(Object.keys(change).length>1)set.push(change);
  }
  if(previous)for(const id of previous.keys())if(!next.has(id))drop.push(id);
  return {next,packet:set.length||drop.length?{...(set.length?{set}:{}),...(drop.length?{drop}:{})}:null};
}

function planSnapshot(prepared,player,status,stream,aspect){
  const {frame,players}=prepared;
  const watch=player.spectating?players.get(player.watch)?.own:null;
  const focus=watch&&!watch.row.dead?watch.row:player;
  const radius=interestRadius(aspect),inside=(x,y)=>(x-focus.x)**2+(y-focus.y)**2<=radius**2;
  const warm=status===WAITING;
  const groups={
    players:[...players.values()].flatMap(({own,remote})=>own.key===player.id?[own]:
      warm||inside(remote.x,remote.y)?[remote]:[]),
    mobs:prepared.mobs.filter(entry=>inside(entry.x,entry.y)),
    shots:prepared.shots.filter(entry=>inside(entry.x,entry.y)),
    loot:prepared.loot.filter(entry=>inside(entry.x,entry.y))
  };
  const relevant=frame.events.filter(e=>{
    if(e.type==='collect'||e.type==='lootRejected'||e.type==='rejected')return e.actor===player.id;
    if(e.actor===player.id||e.source===player.id||critical.has(e.type)&&e.type!=='chest'&&e.type!=='shotEnd')return true;
    return Number.isFinite(e.x)&&Number.isFinite(e.y)&&inside(e.x,e.y);
  });
  const deadKey=prepared.dead.join('|');
  const events=[...stream.events,...relevant];
  const packet={type:'state',status,tick:frame.tick,stage:frame.stage};
  if(frame.winner!==stream.winner)packet.winner=frame.winner;
  if(deadKey!==stream.dead)packet.dead=prepared.dead;
  if(prepared.zoneKey!==stream.zone)packet.zone=prepared.zone;
  if(events.length)packet.events=events;
  const next={};
  for(const [key,visible] of Object.entries(groups)){
    const change=groupDelta(visible,stream.groups[key]);
    next[key]=change.next;
    if(change.packet)packet[key]=change.packet;
  }
  return {
    packet,
    commit(){stream.groups=next;stream.dead=deadKey;stream.zone=prepared.zoneKey;stream.winner=frame.winner;stream.events=[];},
    defer(){stream.events=events.filter(e=>critical.has(e.type)).slice(-96);}
  };
}

module.exports={createStream,prepareFrame,planSnapshot,record,interestRadius};
