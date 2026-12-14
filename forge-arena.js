'use strict';

const F=require('./forge-rules'),S=require('./online-shared');

const clock=arena=>arena.tick/S.HZ;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

function valid(arena,p,site){
 return arena.stage==='match'&&site&&!p.dead&&!p.down&&!p.reconnectUntil&&!p.action&&!p.motion&&!p.hold&&!p.reviving&&
  p.root<=arena.tick&&Math.hypot(p.input.x,p.input.y)<.06&&distance(p,site)<=F.config.radius&&arena.eventLine(p,site);
}
function cancel(p){if(p.forge?.job)p.forge.job=null;}
function command(arena,p,msg){
 const state=p.forge;
 if(!state)return;
 if(msg.down===false){cancel(p);return;}
 if(msg.down!==true||!Number.isSafeInteger(msg.seq)||msg.seq<1||msg.seq<=(p.forgeSeq||0))return;
 p.forgeSeq=msg.seq;
 const site=F.sites.find(site=>site.id===msg.site);
 const slot=msg.slot??'weapon';
 if(!F.slots.includes(slot)||!valid(arena,p,site)||!F.start(state,p[slot],site.id,clock(arena)))arena.emit('forgeRejected',{actor:p.id});
}
function update(arena,p){
 const job=p.forge?.job;
 if(!job)return;
 const site=F.sites.find(site=>site.id===job.site);
 const result=F.finish(p.forge,p[job.slot],clock(arena),valid(arena,p,site));
 if(!result)return;
 p[job.slot]=result;
 arena.emit('forged',{actor:p.id,x:site.x,y:site.y,level:F.effective(result),rank:result.rank,slot:job.slot,transfer:job.kind==='transfer'});
}
function award(arena,p,n){
 if(!p.forge||p.dead||p.reconnectUntil)return;
 p.forge.essence+=n;
 arena.emit('forgeEarned',{actor:p.id,amount:n});
}
function hit(arena,p,m,amount){
 if(!p?.forge||p.bot||!(amount>0)||m.forgePaid)return;
 const now=clock(arena),past=m.forgeDamage?.get(p.id);
 (m.forgeDamage??=new Map()).set(p.id,{at:now,amount:amount+(past&&now-past.at<=F.config.creditTime?past.amount:0)});
}
function support(arena,helper,recipient,amount){
 if(!helper?.forge||helper===recipient||helper.bot||helper.team==null||helper.team!==recipient.team||!(amount>0))return;
 const now=clock(arena),past=recipient.forgeSupport?.get(helper.id);
 (recipient.forgeSupport??=new Map()).set(helper.id,{at:now,amount:amount+(past&&now-past.at<=F.config.creditTime?past.amount:0)});
}
function reward(arena,m,killer){
 if(m.forgePaid)return;
 m.forgePaid=true;
 const now=clock(arena),accounts=new Set();
 for(const [id,hit] of m.forgeDamage||[]){
  const member=arena.players.get(id);
  if(!member||member.dead||member.reconnectUntil||distance(member,m)>F.config.creditRange||now-hit.at>F.config.creditTime||
     hit.amount<F.config.minDamage&&killer!==member)continue;
  accounts.add(id);
  for(const [helperId,aid] of member.forgeSupport||[]){
   const helper=arena.players.get(helperId);
   if(helper&&!helper.dead&&!helper.reconnectUntil&&distance(helper,m)<=F.config.creditRange&&
      now-aid.at<=F.config.creditTime&&aid.amount>=F.config.minSupport)accounts.add(helperId);
  }
 }
 if(accounts.size){
  const n=F.amount(F.creature(m),arena.random);
  for(const id of accounts)award(arena,arena.players.get(id),n);
 }
}
function altar(arena,p,cache){
 const paid=p.forgeAltars??=new Set();
 if(paid.has(cache.id))return;
 paid.add(cache.id);award(arena,p,F.amount('altar',arena.random));
}
module.exports={command,update,cancel,hit,support,reward,altar};

