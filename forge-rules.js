(function(root,make){
 const rules=make();
 if(typeof module==='object'&&module.exports)module.exports=rules;
 else root.EmberForge=rules;
})(globalThis,function(){
 'use strict';

 const rarities=Object.freeze(['Comum','Incomum','Rara','Épica','Lendária','Mítica']);
 const colors=Object.freeze(['#bdc1c3','#80d17f','#70b5ed','#bf8deb','#efc367','#ed727c']);
 const multipliers=Object.freeze([1,1.04,1.08,1.12,1.16,1.20]);
 const costs=Object.freeze([10,15,20,25,30]);
 const slots=Object.freeze(['weapon','helmet','armor','boots']);
 const limit=kind=>kind==='weapon'?5:3;
 const gear=item=>slots.includes(item?.kind);
 const caps=Object.freeze({damage:1.50,heal:1.28,shield:1.25});
 const rewards=Object.freeze({common:[2,4],elite:[6,10],miniboss:[12,15],boss:[15,20],altar:[5,10]});
 const config=Object.freeze({add:.06,radius:2.15,seconds:2.5,creditRange:18,creditTime:18,minDamage:5,minSupport:5});
 const X=typeof module==='object'&&module.exports?require('./world-expansion'):globalThis.EmberExpanse;
 const sites=Object.freeze(X.forges.map(Object.freeze));
 const tier=value=>Number.isInteger(value)?Math.min(5,Math.max(0,value)):0;
 const effective=item=>Math.min(limit(item?.kind??'weapon'),Math.max(tier(item?.natural),tier(item?.enhance)));
 const index=(rank,level=0,kind='damage')=>Math.min(caps[kind],multipliers[tier(rank)]+tier(level)*config.add);
 const benefit=(item,kind)=>index(item?.rank,effective(item),kind);
 const rankForDrop=(rank,rng)=>tier(rank)===5?5:rank>=3&&rng()<(rank>=4?.08:.012)?5:tier(rank);
 function bossWeapon(id,rng){
  const rankRoll=rng(),naturalRoll=rng();
  return {kind:'weapon',id,rank:rankRoll<.035?5:rankRoll<.24?4:3,
   natural:naturalRoll<.80?0:naturalRoll<.95?1:naturalRoll<.99?2:3};
 }
 const progress=()=>({personal:0,bound:null});
 const create=()=>({essence:0,...progress(),job:null,slots:Object.fromEntries(slots.slice(1).map(kind=>[kind,progress()]))});
 const investment=(state,kind)=>kind==='weapon'?state:state.slots?.[kind];
 function drop(item){
  if(!gear(item)||!Object.hasOwn(item,'enhance'))return item;
  const {enhance,...natural}=item;return natural;
 }
 function prepare(item,id,rng){
  if(!gear(item))return item;
  if(item.forgeId!=null)return drop(item);
  return {...drop(item),forgeId:id,rank:Object.hasOwn(item,'natural')?tier(item.rank):rankForDrop(item.rank,rng),natural:Math.min(limit(item.kind),tier(item.natural))};
 }
 function changed(state,kind='weapon'){
  const slot=investment(state,kind);
  if(slot)slot.bound=null;
  state.job=null;
 }
 function offer(state,item){
  if(!gear(item)||item.forgeId==null)return null;
  const slot=investment(state,item.kind);
  if(!slot)return null;
  const transfer=slot.personal>0&&slot.bound!==item.forgeId;
  if(!transfer&&slot.personal>=limit(item.kind))return null;
  return {kind:transfer?'transfer':'upgrade',next:transfer?slot.personal:slot.personal+1,cost:transfer?0:costs[slot.personal]};
 }
 function start(state,item,site,now){
  const terms=offer(state,item);
  if(state.job||!terms||!sites.some(f=>f.id===site)||state.essence<terms.cost)return false;
  state.job={...terms,site,slot:item.kind,serial:item.forgeId,until:now+config.seconds};
  return true;
 }
 function finish(state,item,now,valid){
  const job=state.job;
  if(!job)return null;
  if(!valid||item?.kind!==job.slot||item?.forgeId!==job.serial){state.job=null;return null;}
  if(now<job.until)return null;
  const terms=offer(state,item);
  state.job=null;
  if(!terms||terms.kind!==job.kind||terms.next!==job.next||terms.cost!==job.cost||state.essence<terms.cost)return null;
  const slot=investment(state,item.kind);
  state.essence-=terms.cost;slot.personal=terms.next;slot.bound=item.forgeId;
  return {...item,enhance:slot.personal};
 }
 function amount(kind,rng){
  const [min,max]=rewards[kind];return min+Math.floor((max-min+1)*rng());
 }
 function creature(m){return m.regionalBoss||m.guardian?'boss':m.miniboss||m.giant||m.brBoss?'miniboss':m.elite?'elite':'common';}
 return Object.freeze({rarities,colors,multipliers,costs,caps,rewards,config,sites,tier,effective,index,benefit,prepare,drop,
  bossWeapon,slots,limit,gear,investment,create,changed,offer,start,finish,amount,creature});
});

