(function(root,build){
 const api=build(typeof module==='object'&&module.exports?require('./world-expansion'):root.EmberExpanse);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.EmberBattleProgression=api;
})(globalThis,function(World){
 'use strict';
 const settings=Object.freeze({
  naturalChests:5,chestSpawnDistance:22,chestSpacing:35,
  commonPerRegion:12,elitePerRegion:2,respawnDelay:150,respawnJitter:55,respawnWaves:2,respawnPlayerDistance:17,
  commonPotion:.44,elitePotion:.83,commonGear:.27,eliteGear:.85,
  bossHuntAfter:190,openingPursuit:105
 });
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const pick=(list,random)=>list[Math.floor(random()*list.length)];
 function shuffle(list,random){
  const copy=list.slice();
  for(let i=copy.length-1;i>0;i--){
   const j=Math.floor(random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
 }
 function starters(roster,pool,random=Math.random){
  const remaining=new Map(),equipped=[];
  let bag=[];
  for(const group of roster){
   if(!bag.length)bag=shuffle(pool,random);
   const worn=group==null?[]:remaining.get(group)||[];
   const allowed=id=>!worn.includes(id);
   const alternative=bag.findIndex(allowed);
   const id=alternative>=0?bag.splice(alternative,1)[0]:pick(pool.filter(allowed),random);
   if(group!=null)remaining.set(group,[...worn,id]);
   equipped.push({kind:'weapon',id,rank:0,natural:0});
  }
  return equipped;
 }
 function gear(pool,random,rank){
  const kind=pick(['weapon','armor','helmet','boots'],random);
  const id=kind==='weapon'?pick(pool,random):kind==='helmet'?3+Math.floor(random()*5):Math.floor(random()*(kind==='armor'?3:5));
  return {kind,id,rank,natural:0};
 }
 function chestItem(pool,random){
  const q=random(),rank=q<.52?0:q<.85?1:q<.98?2:3;
  return gear(pool,random,rank);
 }
 function naturalCaches(starts,geometry,zone,random){
  const points=[],spawn=starts.map(([x,y])=>({x,y}));
  const valid=(p,gap)=>{
   if(World.water(p.x,p.y)||World.lavaAt(p.x,p.y)||
      distance(p,zone)>zone.r-12||!geometry.can(p.x,p.y,.62)||
      spawn.some(s=>distance(p,s)<settings.chestSpawnDistance)||points.some(s=>distance(p,s)<gap))return false;
   return [[1,0],[-1,0],[0,1],[0,-1]].filter(([dx,dy])=>geometry.path(p.x,p.y,dx,dy,2,.25)>1.9).length>=3;
  };
  const sites=World.places.filter(p=>p.kind!=='boss'&&p.kind!=='cave');
  const regions=shuffle([0,1,2,3],random);
  const candidates=key=>shuffle(sites.filter(p=>key==null||p.region===key),random).flatMap(p=>{
   const phase=random()*2*Math.PI;
   return Array.from({length:14},(_,i)=>{
    const a=phase+i*2.399963,r=3.7+(i%7)*1.65;
    return {x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r,site:p.id};
   });
  });
  for(const region of [...regions,null]){
   const p=candidates(region).find(p=>valid(p,settings.chestSpacing));
   if(p)points.push(p);
  }
  if(points.length<settings.naturalChests){
   const phase=random()*2*Math.PI;
   for(let i=0;i<250&&points.length<settings.naturalChests;i++){
    const a=phase+i*2.399963,r=34+(i%23)*5.7;
    const p={x:zone.x+Math.cos(a)*r,y:zone.y+Math.sin(a)*r};
    if(valid(p,settings.chestSpacing))points.push(p);
   }
  }
  return points.slice(0,settings.naturalChests);
 }
 function fieldRewards(tier,pool,random){
  const elite=tier==='elite',items=[];
  if(random()<(elite?settings.elitePotion:settings.commonPotion))items.push({kind:'potion',rank:0});
  if(random()<(elite?settings.eliteGear:settings.commonGear)){
   const q=random(),rank=elite?(q<.18?0:q<.72?1:2):Number(q>=.83);
   items.push(gear(pool,random,rank));
  }
  return items;
 }
 function wander(actor,zone,geometry,random,target){
  const space=World.spaces.areaOf(actor);
  const anchor=target||(!space?.gate&&distance(actor,zone)>zone.r*.78?zone:actor);
  const bearing=Math.atan2(anchor.y-actor.y,anchor.x-actor.x);
  let best=null,score=-Infinity;
  const offset=random()*2*Math.PI;
  for(let i=0;i<9;i++){
   const angle=target||anchor===zone?bearing+(i%2?-1:1)*Math.floor((i+1)/2)*.42:offset+i*2.399963;
   const dx=Math.cos(angle),dy=Math.sin(angle),d=14+random()*19;
   const room=geometry.path(actor.x,actor.y,dx,dy,Math.min(8,d),.29);
   if(room<2)continue;
   const pace=room<7.8?room:d,p={x:actor.x+dx*pace,y:actor.y+dy*pace};
   if(!geometry.can(p.x,p.y,.32)||World.lavaAt(p.x,p.y))continue;
   const penalty=!World.spaces.inZone(p,zone)?18:0;
   const value=room+pace*.08-penalty-(anchor!==actor?distance(p,anchor)*.25:0);
   if(value>score){score=value;best=p;}
  }
  return best||anchor;
 }
 function huntSpots(mobs,actor,mind,zone,visible){
  let best=null,score=Infinity;
  for(const m of mobs){
   if(!m.wild||m.dead||m.bound||m.regionBoss||!World.spaces.same(actor,m)||!World.spaces.inZone(m,zone,7))continue;
   const d=distance(actor,m);
   if(d<9||d>37||d>=score||m.elite&&actor.hp<actor.max*.78||!visible(m))continue;
   const value=d+(m.elite&&mind.personality.risk<0?8:0);
   if(value<score){best=m;score=value;}
  }
  return best;
 }
 function forgeSite(actor,forge,zone){
  const max=actor.mind?.personality.id==='explorer'?62:45;
  let nearest=null,score=max;
  for(const site of forge.sites){
   const d=distance(actor,site);
   if(d<score&&distance(site,zone)<zone.r-9){nearest=site;score=d;}
  }
  return nearest;
 }
 function respawnReady(home,zone,actors){
  return World.spaces.inZone(home,zone,10)&&actors.every(p=>p.dead||distance(p,home)>=settings.respawnPlayerDistance);
 }
 return Object.freeze({settings,starters,chestItem,naturalCaches,fieldRewards,wander,huntSpots,forgeSite,respawnReady});
});
