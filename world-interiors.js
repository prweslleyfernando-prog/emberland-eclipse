(function(root,create){
 const api=create();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.EmberInteriors=api;
})(globalThis,function(){
 'use strict';
 const outside=Object.freeze({id:'world',bounds:[-192,-192,192,192]});
 const coords=(x,y)=>Object.freeze({x,y});
 const define=(id,name,english,spanish,x,y,origin,width,length,roster)=>Object.freeze({
  id,name,english,spanish,origin,bounds:Object.freeze([origin-width/2,-length/2,origin+width/2,length/2]),
  gate:coords(x,y),door:coords(origin,length/2-4),roster
 });
 const areas=[
  define('cavern','Caverna Ancestral','Ancestral Cavern','Caverna Ancestral',-71,-111,256,48,46,
   [['stone',-8,4],['stone',9,3],['spider',-10,-6],['spider',10,-10],['golem',0,-14]]),
  define('castle','Castelo da Montanha','Mountain Castle','Castillo de la Montaña',67,-105,352,52,48,
   [['skeleton',-10,7],['skeleton',10,5],['archer',-10,-8],['archer',10,-8],['cursed',0,-14]])
 ];
 const byId=new Map(areas.map(a=>[a.id,a]));
 const contains=(area,x,y,b=0)=>{
  const [left,top,right,bottom]=area.bounds;
  return x>=left+b&&x<right-b&&y>=top+b&&y<bottom-b;
 };
 function areaAt(x,y){
  if(contains(outside,x,y))return outside;
  return areas.find(a=>contains(a,x,y))||null;
 }
 function areaOf(p){return areaAt(p.x,p.y);}
 function same(a,b){const area=areaOf(a);return !!area&&area===areaOf(b);}
 function worldPoint(p){return areaOf(p)?.gate||p;}
 function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
 function inZone(p,zone,margin=0){return distance(worldPoint(p),zone)+margin<=zone.r;}
 function portal(p){
  const active=areaOf(p);
  if(active?.gate)return distance(p,active.door)<=2.4?{area:active,point:active.door,enter:false}:null;
  const area=areas.find(a=>distance(p,a.gate)<=2.4);
  return area?{area,point:area.gate,enter:true}:null;
 }
 const settings=Object.freeze({cooldown:4.5,combatLock:4,entryBuffer:20});
 function arrival(gate,geometry,actors){
  const base=gate.enter?gate.area.door:gate.area.gate;
  const side=gate.enter?-1:1;
  const candidates=[[0,2.35],[-2.25,1.65],[2.25,1.65],[-1.2,3.4],[1.2,3.4],[0,1.4]];
  let best=null,highest=-1;
  for(const [dx,dy] of candidates){
   const p={x:base.x+dx,y:base.y+dy*side};
   if(!geometry.can(p.x,p.y,.44)||!same(base,p)||!geometry.line(base,p))continue;
   let separation=7;
   for(const a of actors){
    if(a.dead||a.down)continue;
    separation=Math.min(separation,distance(p,a));
   }
   if(separation>highest){best=p;highest=separation;}
  }
  return best;
 }
 function permission(actor,gate,now,futureZone,currentZone){
  if(!gate||actor.dead||actor.down)return 'unavailable';
  const evacuating=!gate.enter&&!inZone(actor,currentZone);
  if(now<(actor.portalReady||0))return 'wait';
  if(now<(actor.portalCombat||0)&&!evacuating)return 'combat';
  if(gate.enter&&(!inZone(gate.area.gate,currentZone,3)||!inZone(gate.area.gate,futureZone,3)))return 'eclipse';
  return '';
 }
 function relocate(mobs,valid){
  const placed=new Set();
  for(const area of areas)for(const [species,dx,y] of area.roster){
   const m=mobs.find(m=>m.wild===species&&!placed.has(m.id));
   const x=area.origin+dx;
   if(!m||!valid(x,y,.55))continue;
   placed.add(m.id);m.x=x;m.y=y;m.home=[x,y];m.spawnX=x;m.spawnZ=y;
  }
  return mobs;
 }
 function botEntry(actor,now,zone,future){
  if(!actor.weapon||actor.hp<actor.max*.76||now<60||now<(actor.portalCombat||0)||now<(actor.portalReady||0)+12||areaOf(actor)!==outside)return null;
  if(actor.mind?.personality.risk<-.06&&actor.forge?.essence>=10)return null;
  return areas.find(a=>distance(actor,a.gate)<10&&inZone(a.gate,zone,11)&&inZone(a.gate,future,14))||null;
 }
 function botExit(actor,now,zone,future,combat,loot){
  const area=areaOf(actor);
  if(!area?.gate)return null;
  const urgent=!inZone(area.gate,zone,6)||!inZone(area.gate,future,4);
  const spent=now-(actor.portalEntered||0)>25;
  if(!urgent&&(combat||loot||!spent))return null;
  const x=actor.x-area.origin,side=x<0?-1:1;
  let point=area.door;
  if(area.id==='cavern'&&actor.y<12){
   const rail=actor.y<7?8.2:5.5;
   point={x:area.origin+side*rail,y:Math.abs(x)<rail-1?actor.y:actor.y<7?8.3:13.4};
  }else if(area.id==='castle'&&actor.y<12){
   point={x:area.origin+Math.max(-6,Math.min(6,x)),y:Math.abs(x)>7&&actor.y<8?actor.y:13.4};
  }
  return {area,point};
 }
 function props(){
  const models=[];
  const piece=(x,y,w,d,h,col,shape='wall',solid=true,base=0)=>{
   models.push({asset:'we_wall',x,y,s:1,r:0,piece:{w,d,h,col,shape,base},block:solid?[x,y,w*.5,d*.5,h]:null});
  };
  const asset=(name,x,y,r,s)=>models.push({asset:name,x,y,r,s,block:null});
  const cave=areas[0],castle=areas[1],cx=cave.origin,kx=castle.origin;
  for(const [x,y,w,d,h] of [[-84,-119,15,10,8],[-72,-126,17,12,10],[-62,-117,11,9,6],[-92,-138,19,14,11],
    [-94,-127,14,8,7],[37,-157,18,12,9],[53,-147,13,7,7],[85,-135,18,10,10],[106,-122,16,10,8],
    [139,-107,15,9,7],[153,-97,12,8,5],[12,-66,8,5,4],[-53,-85,12,7,5],[132,119,11,6,4]]){
   piece(x,y,w,d,h,y<0?'#6d6a6b':'#71565a','rock');
  }
  asset('we_arch',cave.gate.x,cave.gate.y-.45,0,1.65);
  for(const sign of [-1,1]){
   piece(cave.gate.x+sign*3.2,cave.gate.y-.6,2.1,2.6,3.0,'#55525b','rock');
   const tower=castle.gate.x+sign*5.7,front=castle.gate.y-1.9;
   piece(tower,front,4,3.7,6.1,'#67646e');
   piece(tower,front,4.3,3.95,.28,'#827b83','wall',false,5.79);
   for(const dx of [-1.48,1.48])for(const dy of [-1.34,1.34]){
    piece(tower+dx,front+dy,.92,.91,.63,'#6e6675','wall',false,6.08);
   }
   piece(castle.gate.x+sign*10.7,castle.gate.y-3.3,6.2,1.65,3.7,'#6d6873');
   asset('we_banner',castle.gate.x+sign*4,castle.gate.y+.2,0,1.35);
  }
  asset('we_arch',castle.gate.x,castle.gate.y-.73,0,2.28);
  for(const a of areas){
   const [left,top,right,bottom]=a.bounds,x=a.origin,rock=a===cave;
   const shade=rock?'#454450':'#5d5763';
   for(const side of [left+1,right-1])for(let y=top+4;y<bottom;y+=6)piece(side,y,2.65,6.04,rock?3.2:3.55,shade,rock?'rock':'wall');
   for(const side of [top+1,bottom-1])for(let px=left+3;px<right-1;px+=6)piece(px,side,6.05,2.6,rock?3.4:3.65,shade,rock?'rock':'wall');
   for(const sign of [-1,1]){
    const p=x+sign*3.15;
    asset('we_pier',p,a.door.y+.43,0,1.3);
    asset('torch',x+sign*5.0,a.door.y-2.1,0,.9);
   }
   asset('we_arch',x,a.door.y+.42,0,1.65);
  }
  for(const [x,y,w,d,h] of [[-13,9,8.1,4.2,2.65],[12,9,7.0,4.1,2.6],[0,0,6.1,5.2,3.3],[-15,-5,6.1,5.2,2.8],[16,-5,5.3,6.5,3.3],
    [-15,-16,7.5,3.3,2.4],[15,-16,6.6,3.7,2.7]]){
   piece(cx+x,y,w,d,h,'#575362','rock');
  }
  for(const [x,y,s] of [[-15,5,1.9],[14,6,1.8],[-7,-1,1.5],[9,-1,1.25],[-13,-13,2.3],[13,-15,2.1],[0,-19,2.65],[-19,-9,1.4],[17,12,1.5]]){
   asset('we_shard',cx+x,y,0,s);
  }
  for(const [x,y] of [[-10,10],[10,10],[-11,-6],[11,-6],[-8,-17],[8,-17]])asset('torch',cx+x,y,0,.92);
  for(const [x,y,s] of [[-5,-10,2.1],[5,-11,2.2],[-7,13,1.3],[7,13,1.6]])asset('we_shard',cx+x,y,0,s);
  for(const sign of [-1,1]){
   piece(kx+sign*14,9,11,.95,2.55,'#625b69');
   piece(kx+sign*15,-4,.92,7,2.32,'#625b69');
   asset('we_arch',kx+sign*10,8,0,1.6);
   asset('we_banner',kx+sign*7,-13,0,1.15);
   asset('we_pier',kx+sign*8.5,-10,0,1.2);
   asset('we_statue',kx+sign*10.7,12,0,1.15);
   piece(kx+sign*12,1,2.2,.81,.46,'#6e5b55');
   asset('we_statue',kx+sign*4.7,-17,0,1.15);
   for(const y of [-13,-2,11])asset('torch',kx+sign*(y===11?8:7),y,0,.89);
  }
  piece(kx,-19.6,3.6,2.2,.28,'#615564');
  piece(kx,-20.1,2.25,1.13,1.98,'#726275');
  piece(kx,-19.55,1.55,1.33,.57,'#542e43');
  asset('we_banner',kx,-20.9,0,1.35);
  return models;
 }
 return Object.freeze({outside,areas,byId,contains,areaAt,areaOf,same,worldPoint,inZone,portal,settings,permission,arrival,relocate,botEntry,botExit,props});
});
