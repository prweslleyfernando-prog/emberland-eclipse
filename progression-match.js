'use strict';

const {randomUUID}=require('node:crypto');
const R=require('./progression-rules');
const S=require('./online-shared');

const roundState=()=>({distance:0,damage:0,healing:0,revives:0,revived:new Set(),guardians:0,guardianDamage:new Map(),events:new Set(),weapons:{},left:false});
function weaponAction(p,id,bare){
 if(!p.progress||id===bare)return;
 (p.progress.weapons[id]??={uses:0,hits:0}).uses++;
}
function damage(source,target,amount,id,bare,contestant){
 const progress=source?.progress;
 if(!progress||source===target||(!contestant&&!target.guardian))return;
 progress.damage+=amount;
 if(target.guardian){
  const contribution=(progress.guardianDamage.get(target.id)||0)+amount;
  progress.guardianDamage.set(target.id,contribution);
  if(contribution>=R.options.minEventDamage)progress.events.add('guardian:'+target.id);
 }
 if(id!==undefined&&id!==bare&&contestant)(progress.weapons[id]??={uses:0,hits:0}).hits++;
}
function freeze(room){
 const group=[...room.arena.players.values()],mode=room.arena.teamSize;
 return {id:randomUUID(),mode,
  kind:room.createdCustom?'custom':'public',
  bots:group.some(p=>p.bot),players:group,
  field:mode===1?group.length:new Set(group.map(p=>p.team)).size};
}
function result(room){
 const {arena,progressionRound:round}=room;
 if(!round||arena.stage!=='finished'||arena.soloPractice||round.field<2)return null;
 const results=[];
 for(const p of round.players){
  const q=p.progress,rank=round.mode===1?p.rank:p.teamRank;
  if(!p.accountId||!q||!rank)continue;
  const survival=Math.floor(p.survived??arena.finishTick/S.HZ);
  const activity=q.distance>=R.options.minDistance||q.damage>0||q.healing>0||q.revives||q.events.size>0;
  if(!activity||survival<R.options.minSurvival)continue;
  results.push({
   accountId:p.accountId,team:p.team??p.id,rank,field:round.field,won:rank===1&&!q.left,
   kills:p.kills,deaths:p.dead?1:0,survival,damage:q.damage,healing:q.healing,
   revives:q.revives,uniqueRevives:q.revived.size,guardians:q.guardians,events:q.events.size,weapons:q.weapons
  });
 }
 const eligible=round.kind==='public'&&!round.bots&&round.players.length===S.ROOM_SIZE&&results.length===S.ROOM_SIZE&&
  new Set(results.map(p=>p.accountId)).size===S.ROOM_SIZE&&!round.players.some(p=>p.progress.left)&&
  (arena.winner!==null||arena.winningTeam!=null);
 return {id:round.id,mode:round.mode,kind:round.kind,bots:round.bots,eligible,at:Date.now(),attendees:round.players.flatMap(p=>p.accountId?[p.accountId]:[]),results};
}
module.exports={roundState,weaponAction,damage,freeze,result};

