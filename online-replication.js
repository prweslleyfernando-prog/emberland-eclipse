'use strict';

const {WAITING,clamp,HZ,spatialIndex}=require('./online-shared'),B=require('./blessing-rules');
const T=require('./team-rules'),I=require('./world-interiors');
const token=value=>typeof value==='object'&&value!==null?JSON.stringify(value):value;
const round=value=>Math.round(value*1000)/1000;
const remoteFields=['x','y','a','hp','dead','w','r','h','b','bootCombat','bl','slow','veil','hop','roll','emote','emoji','viewers','teleport','environment','ac','down','shield'];
const critical=new Set(['collect','chest','lootRejected','rejected','shotEnd','elimination','finished','boss','worldEvent','sanctuaryHeal','downed','revived','support','blessingFx','blessingHeal','blessingRejected','portalDenied','wildReward','forgeEarned','forgeRejected','forged']);

function record(row,fields=Object.keys(row)){
  if(Array.isArray(row))return {row,key:row[0],tokens:JSON.stringify(row),x:row[1],y:row[2]};
  const values={};
  for(const field of fields)if(field!=='id'&&field!=='essence')values[field]=token(row[field]);
  const {essence,...publicRow}=row;
  return {row:fields.includes('essence')?publicRow:row,key:row.id,tokens:values,x:row.x,y:row.y,owner:row.owner};
}

function createStream(){return {groups:{},dead:null,zone:null,winner:null,team:null,scope:null,events:[]};}

function interestRadius(aspect){
  const wide=clamp(Number.isFinite(aspect)?aspect:16/9,.6,6);
  return Math.max(31,Math.hypot(9*wide+12,26)+4);
}

const lootIndices=new WeakMap();
function prepareFrame(frame,loot){
  const zone={x:round(frame.zone.x),y:round(frame.zone.y),r:round(frame.zone.r)};
  const players=new Map(frame.players.map(p=>[p.id,{own:record(p),remote:record(p,remoteFields)}]));
  let lootIndex=lootIndices.get(loot);
  if(!lootIndex){lootIndex=spatialIndex(loot,24);lootIndices.set(loot,lootIndex);}
  return {
    frame,zone,zoneKey:JSON.stringify(zone),players,
    dead:frame.players.filter(p=>p.dead).map(p=>p.id),
    totals:[frame.players.length,frame.mobs.length,frame.shots.length,loot.length],
    index:{
      players:spatialIndex(Array.from(players.values(),p=>p.remote),24),
      mobs:spatialIndex(frame.mobs.map(row=>record(row)),24),
      shots:spatialIndex(frame.shots.map(row=>record(row)),24),
      loot:lootIndex
    }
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
  const restricted=player.dead&&player.team!=null&&!player.teamRank;
  const focus=watch&&!watch.row.dead&&(!restricted||T.ally(player,watch.row))?watch.row:player;
  const radius=interestRadius(aspect),area=I.areaOf(focus),allowed=!restricted||focus!==player;
  const inside=(x,y,reach=radius)=>allowed&&(x-focus.x)**2+(y-focus.y)**2<=reach**2&&I.areaAt(x,y)===area;
  const visible=entry=>T.ally(focus,entry.row)||B.visible(entry.row.bl,frame.tick/HZ,Math.hypot(entry.x-focus.x,entry.y-focus.y));
  const exitMargin=8;
  // Give incoming projectiles extra room for interpolation and warn about wide attacks before impact.
  const shotMargin=12;
  const nearby=(key,keep=()=>true)=>{
    const groups=[];
    if(!allowed)return groups;
    const enter=radius+(key==='shots'?shotMargin:0),exit=enter+exitMargin,previous=stream.groups[key];
    prepared.index[key](focus.x-exit,focus.y-exit,focus.x+exit,focus.y+exit,entry=>{
      if(inside(entry.x,entry.y,previous?.has(entry.key)?exit:enter)&&keep(entry))groups.push(entry);
    });
    return groups;
  };
  const self=players.get(player.id).own;
  const groups={
    players:status===WAITING?Array.from(players.values(),({own,remote})=>own.key===player.id?own:remote):
      [self,...nearby('players',entry=>entry.key!==player.id&&visible(entry))],
    mobs:nearby('mobs'),
    shots:nearby('shots'),
    loot:nearby('loot',entry=>entry.owner==null||entry.owner===player.id)
  };
  const relevant=frame.events.filter(e=>{
    const actor=players.get(e.actor)?.own;
    if(actor&&actor.key!==player.id&&!visible(actor)&&e.type!=='blessingFx')return false;
    if(e.owner!=null)return e.owner===player.id;
    if(e.type==='wildReward'||e.type==='blessingRejected')return e.actor===player.id;
    if(e.type==='blessingFx'||e.type==='blessingHeal')return e.actor===player.id||inside(e.x,e.y);
    if(e.type==='forgeEarned'||e.type==='forgeRejected')return e.actor===player.id;
    if(e.type==='forged')return e.actor===player.id||inside(e.x,e.y);
    if(e.type==='support')return e.team===player.team||inside(e.x,e.y);
    if((e.type==='downed'||e.type==='revived')&&e.team!==player.team)return false;
    if(e.type==='collect'||e.type==='lootRejected'||e.type==='rejected')return e.actor===player.id;
    if(e.actor===player.id||e.source===player.id||critical.has(e.type)&&e.type!=='chest'&&e.type!=='shotEnd'&&e.type!=='sanctuaryHeal')return true;
    return Number.isFinite(e.x)&&Number.isFinite(e.y)&&inside(e.x,e.y);
  });
  const deadKey=prepared.dead.join('|');
  const events=[...stream.events,...relevant];
  const packet={type:'state',status,tick:frame.tick,stage:frame.stage};
  const scopeKey=prepared.totals.join(',');
  if(scopeKey!==stream.scope)packet.scope=prepared.totals;
  if(frame.winner!==stream.winner)packet.winner=frame.winner;
  let teamKey=null;
  if(frame.teamSize>1){
    const mates=[...players.values()].filter(({own})=>T.sameSide(player,own.row)||own.key===player.id).map(({own})=>{
      const p=own.row;return [p.id,p.x,p.y,p.hp,p.down,p.dead,p.kills,p.revives,p.healing,p.ping];
    });
    const summary={id:player.team,alive:frame.teams,win:frame.winningTeam,mates};
    teamKey=JSON.stringify(summary);if(stream.team!==teamKey)packet.team=summary;
  }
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
    commit(){stream.groups=next;stream.dead=deadKey;stream.zone=prepared.zoneKey;stream.winner=frame.winner;stream.team=teamKey;stream.scope=scopeKey;stream.events=[];},
    defer(){stream.events=events.filter(e=>critical.has(e.type)).slice(-96);}
  };
}

module.exports={createStream,prepareFrame,planSnapshot,record,interestRadius};
