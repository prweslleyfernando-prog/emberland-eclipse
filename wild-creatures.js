(function(root,build){
 const rules=build();
 if(typeof module==='object'&&module.exports)module.exports=rules;
 else root.EmberWild=rules;
})(globalThis,function(){
 'use strict';
 const cooldowns={crusher:1.45,quake:3.2,seismic:2.35,hydraBite:1.38,hydraSpit:2.1,mire:5.05,
  flameCut:1.42,furnace:3.5,firePool:5.1,ashCharge:3.4,royalCut:1.35,darkWave:2.25,haunt:3.65,shield:3.2,brace:3.2};
 const move=(id,shape,range,width,wind,recover,damage,extra={})=>({id,shape,range,width,wind,recover,damage,
  cooldown:cooldowns[id]??.31,...extra});
 const bite=move('bite','cone',1.72,.60,.42,.55,11);
 const pounce=move('pounce','dash',4.7,.48,.57,.72,13);
 const venom=move('venom','bolt',9,.29,.71,.71,9,{speed:10,poison:2});
 const regionNames=['Ruínas Antigas','Vale de Pedra Clara','Pântano Sombrio','Cratera de Cinzas'];
 const colors=['#b6a1e5','#e1b58a','#95d985','#ff9062'];
 const make=(id,name,biome,hp,pace,attacks,tier='common',extra={})=>({
  id,name,biome,hp,pace,attacks,tier,tint:colors[biome],...extra
 });
 const catalog=[
  make('skeleton','Esqueleto Guerreiro',0,45,2.70,[move('slash','cone',1.95,.69,.43,.49,11)]),
  make('archer','Arqueiro Morto-vivo',0,39,2.03,[move('arrow','bolt',10,.24,.66,.58,11,{speed:17})],'common',{keep:5.2}),
  make('wraith','Espectro',0,40,2.37,[move('veil','circle',5.5,1.4,.76,.68,12)],'common',{keep:3.4}),
  make('cursed','Cavaleiro Amaldiçoado',0,115,2.25,[move('shield','guard',5,0,.48,.72,0),move('cleave','cone',3.05,.92,.65,.68,19)],'elite'),
  make('wolf','Lobo Selvagem',1,44,3.25,[bite]),
  make('boar','Javali das Montanhas',1,57,2.72,[pounce]),
  make('stone','Elemental de Pedra',1,65,1.92,[move('knuckle','cone',2.3,.72,.59,.68,14)]),
  make('golem','Golem Ancestral',1,130,2.06,[move('brace','guard',5,0,.55,.76,0),move('stomp','circle',0,2.65,.83,.82,20)],'elite'),
  make('spider','Aranha Venenosa',2,41,2.82,[move('sting','cone',1.77,.70,.51,.56,8,{poison:2})]),
  make('amphibian','Saltador do Brejo',2,47,2.65,[move('tongue','bolt',6.2,.30,.60,.62,11,{speed:14})],'common',{keep:2.8}),
  make('vine','Trepadeira Corrompida',2,52,1.75,[move('thorn','cone',2.9,.60,.67,.68,13)]),
  make('devourer','Devorador do Pântano',2,122,2.25,[venom,move('swallow','cone',2.5,1,.68,.76,20)],'elite'),
  make('hellhound','Cão Infernal',3,52,3.05,[bite,pounce]),
  make('flame','Elemental de Fogo',3,43,2.21,[move('ember','bolt',10,.36,.73,.66,14,{speed:10})],'common',{keep:4.8}),
  make('magma','Escorpião de Magma',3,60,2.32,[move('pincer','cone',2.05,.68,.59,.70,14)]),
  make('ashdemon','Demônio das Cinzas',3,136,2.35,[move('burst','circle',6.6,1.65,.85,.72,13),move('ram','dash',5.75,.7,.75,.80,21)],'elite'),
  make('king','Rei Esquecido',0,288,2.25,[
   move('royalCut','cone',3.55,1.03,.71,.87,23),move('darkWave','bolt',12,.73,.98,.82,20,{speed:13}),
   move('summon','summon',7,2.15,1.34,1.15,0),move('haunt','circle',8,2.85,1.08,.94,22)
  ],'boss',{keep:2.9}),
  make('titan','Titã da Montanha',1,330,1.95,[
   move('crusher','cone',4.35,.93,.95,1,25),move('quake','circle',0,4.15,1.13,1.20,23),
   move('seismic','bolt',14,1.04,1.12,1.03,20,{speed:11})
  ],'boss'),
  make('hydra','Hidra do Pântano',2,302,1.93,[
   move('hydraBite','cone',3.45,.74,.71,.87,22),move('hydraSpit','bolt',12,.55,.86,.91,15,{speed:10,poison:2}),
   move('mire','pool',8.2,2.75,1.06,.91,8,{pulses:4,poison:2})
  ],'boss',{keep:2.7}),
  make('ashlord','Senhor das Cinzas',3,314,2.24,[
   move('flameCut','cone',3.65,.85,.75,.82,23),move('furnace','circle',8.5,3,1.12,1.03,25),
   move('firePool','pool',7.5,2.62,1.04,.87,9,{pulses:4}),move('ashCharge','dash',8,1.05,1.09,1.14,23)
  ],'boss')
 ];
 const species=Object.fromEntries(catalog.map(c=>[c.id,c]));
 const thresholds={regional:[.50,.85,.98],supreme:[0,.74,.965]};
 const resources={common:[2,4],elite:[6,10],miniboss:[12,15],boss:[15,20],supreme:[20,24]};
 const tuning=Object.freeze({creditTime:35,creditRange:19,minDamage:8,minSupport:8,poisonInterval:.9,fade:1.8});
 const scale=Object.freeze({1:1,2:1.48,3:1.90});
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const direction=(a,b)=>Math.atan2(b.x-a.x,b.y-a.y);
 const point=(a,angle,d)=>({x:a.x+Math.sin(angle)*d,y:a.y+Math.cos(angle)*d});
 const X=typeof module==='object'&&module.exports?require('./world-expansion'):globalThis.EmberExpanse;
 const R=typeof module==='object'&&module.exports?require('./battle-progression'):globalThis.EmberBattleProgression;
 const biome=p=>X.region(p.x,p.y);
 const regions=X.nests;
 const major=m=>m.spec?.tier==='boss'||m.guardian;
 const reach=c=>c.tier==='boss'?{sight:13,leash:17}:c.tier==='elite'?{sight:8.8,leash:13}:{sight:6.2,leash:10};
 const bodySize=c=>c.tier==='boss'?.48:c.tier==='elite'?.36:.23;

 function seed(id,spec,spot,teamSize,index=0){
  const hp=Math.round(spec.hp*(spec.tier==='boss'?(scale[teamSize]||1):1));
  return {id,wild:spec.id,spec,kind:spec.name,name:spec.name,x:spot.x,y:spot.y,home:[spot.x,spot.y],
   spawnX:spot.x,spawnZ:spot.y,a:index*2.399,hp,max:hp,level:1,elite:spec.tier==='elite',regionBoss:spec.tier==='boss',
   giant:spec.tier==='boss',dead:false,slow:0,root:0,freeze:0,walk:0,cool:0,seekAt:index%7*.047,index,wildCast:null,wildTrail:null,wildPool:null,
   flash:0,mobGait:0};
 }
 function layout({regions,starts,biome,valid,random=Math.random,teamSize=1}){
  const placed=[];
  for(const [region,spots] of regions.entries()){
   const types=catalog.filter(c=>c.biome===region);
   const roster=[types[4],...Array(R.settings.elitePerRegion).fill(types[3]),...Array.from({length:R.settings.commonPerRegion},(_,i)=>types[i%3])];
   for(const [index,spec] of roster.entries()){
    const {sight}=reach(spec),body=bodySize(spec),boss=spec.tier==='boss',offset=region*1.9+index*2.399;
    let chosen=null;
    for(let site=0;site<spots.length&&!chosen;site++){
     const base=spots[(site+(index<2?0:index))%spots.length];
     const first=index===0?0:4+(index%5)*1.4;
     for(let attempt=0;attempt<80&&!chosen;attempt++){
      const p=point(base,offset+attempt*2.399,first+Math.floor(attempt/10)*3.3);
      if(biome(p)!==region||!valid(p,body,boss)||
         starts.some(([x,y])=>Math.hypot(x-p.x,y-p.y)<sight+2.4)||
         placed.some(m=>distance(p,m)<(major(m)?10:boss?8:4)))continue;
      chosen=p;
     }
     if(chosen)break;
    }
    if(chosen)placed.push(seed('wild-'+region+'-'+index,spec,chosen,teamSize,placed.length));
   }
  }
  return placed;
 }

 function canTrack(m,p,ctx,limit,leash){
  return ctx.targetable(p,m)&&distance(p,m)<=limit&&Math.hypot(p.x-m.home[0],p.y-m.home[1])<=leash;
 }
 function nearest(m,ctx,sight,leash){
  let d=sight+.01,target=null;
  for(const p of ctx.actors){
   const value=distance(p,m);
   if(value<d&&canTrack(m,p,ctx,sight,leash)&&ctx.line(m,p)){target=p;d=value;}
  }
  return target;
 }
 const exposed=(p,from,ctx)=>ctx.targetable(p,from)&&ctx.line(from,p);
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 function footprint(attack){
  if(attack.shape==='cone')return {radius:attack.range+.18,arc:attack.width};
  if(attack.shape==='bolt'||attack.shape==='dash')return {radius:attack.width+.12};
  return {radius:attack.width+(attack.shape==='circle'?.12:0)};
 }
 function contains(c,attack,p){
  const f=footprint(attack);
  return attack.shape==='cone'?distance(c,p)<=f.radius&&Math.abs(wrap(direction(c,p)-c.angle))<=f.arc
   :Math.hypot(p.x-c.tx,p.y-c.ty)<=f.radius;
 }
 function weighted(rows,random){
  let roll=random()*rows.reduce((sum,row)=>sum+row.weight,0);
  for(const row of rows)if((roll-=row.weight)<0)return row.i;
  return rows.at(-1)?.i??-1;
 }
 function select(m,p,now,random=Math.random){
  const d=distance(m,p),rows=[];
  for(const [i,a] of m.spec.attacks.entries()){
   if((m.attackReady?.[i]??0)>now||d>(a.range||a.width)+.13||
      a.shape==='dash'&&d<1.6||a.shape==='summon'&&m.summoned||
      a.shape==='guard'&&(m.hp>m.max*.72||m.wildGuard>now))continue;
   const close=a.shape==='cone'||!a.range,half=a.width*.55;
   const group=a.shape==='pool'||a.shape==='circle';
   const weight=(close?(d<2.75?2.5:1.5):group?(d<1.6&&a.range?.82:1.48):
    a.shape==='dash'?(d>3.5?2.1:1.0):d>4?1.95:1.04)*
    (m.lastAttack===i?.62:1)*(a.shape==='guard'?1.4:1);
   rows.push({i,weight:weight+half*.1});
  }
  return weighted(rows,random);
 }
 function beginCast(m,p,i,ctx){
  const a=m.spec.attacks[i];
  if(!a)return null;
  const now=ctx.now,angle=direction(m,p),distanceTo=distance(m,p);
  const length=a.shape==='bolt'||a.shape==='dash'?ctx.path(m,angle,a.range,a.shape==='dash'?bodySize(m.spec):.08):0;
  const intended=Math.min(distanceTo,a.range);
  const center=a.shape==='circle'||a.shape==='pool'?(a.range?point(m,angle,Math.min(intended,ctx.path(m,angle,intended,.08))):m):p;
  const motion=length/(a.speed||16);
  m.a=angle;m.lastAttack=i;
  (m.attackReady??=[])[i]=now+a.wind+motion+a.recover+a.cooldown;
  let head=0;
  if(m.wild==='hydra'){head=m.hydraHead??0;m.hydraHead=(head+1)%3;}
  const cast={i,x:m.x,y:m.y,tx:center.x,ty:center.y,angle,len:length,
   head,start:now,fire:now+a.wind,end:now+a.wind+motion+a.recover};
  m.wildCast=cast;ctx.cue?.(m,a,cast);
  return cast;
 }
 function beginHop(m,p,pace,ctx){
  const angle=direction(m,p),d=Math.min(distance(m,p)-.28,pace*.61);
  const len=d>0?ctx.path(m,angle,d,bodySize(m.spec)):0;
  if(len<.16)return false;
  const now=ctx.now;
  m.a=angle;m.wildHop={x:m.x,y:m.y,angle,len,start:now,take:now+.13,land:now+.455,end:now+.61};
  return true;
 }
 function hopProgress(h,now){
  const f=Math.max(0,Math.min(1,(now-h.take)/(h.land-h.take)));
  return f*f*(3-2*f);
 }
 function advanceHop(m,ctx){
  const h=m.wildHop;
  if(!h)return false;
  if(ctx.interrupted(m)){m.wildHop=null;return false;}
  const p=point(h,h.angle,h.len*hopProgress(h,ctx.now));
  m.x=p.x;m.y=p.y;
  if(ctx.now>=h.end){m.wildHop=null;return false;}
  return true;
 }
 function motion(m,p,pace,ctx){
  if(m.wild==='amphibian')return beginHop(m,p,pace,ctx);
  return ctx.move(m,p,pace);
 }
 function impact(m,a,ctx){
  const move=m.spec.attacks[a.i],origin={x:a.x,y:a.y},target={x:a.tx,y:a.ty};
  if(move.shape==='guard'){m.wildGuard=ctx.now+.85;return;}
  if(move.shape==='summon'){if(!m.summoned){m.summoned=true;ctx.summon?.(m);}return;}
  if(move.shape==='bolt'||move.shape==='dash'){
   m.wildTrail={...a,end:ctx.now+a.len/(move.speed||16),last:0,hit:new Set()};
   return;
  }
  if(move.shape==='pool'){m.wildPool={...a,end:ctx.now+4.4,next:ctx.now,left:move.pulses};return;}
  for(const p of ctx.actors){
   if(contains(a,move,p)&&exposed(p,move.shape==='cone'?origin:target,ctx)&&ctx.line(origin,p))ctx.hit(m,p,move,origin);
  }
 }
 function trailTick(m,ctx){
  const cast=m.wildTrail;
  if(!cast)return;
  const move=m.spec.attacks[cast.i],from={x:cast.x,y:cast.y},begin=cast.end-cast.len/(move.speed||16);
  const expected=Math.min(cast.len,Math.max(0,ctx.now-begin)*(move.speed||16));
  const until=Math.min(expected,ctx.path(from,cast.angle,expected,move.shape==='dash'?bodySize(m.spec):.08));
  const last=point(from,cast.angle,cast.last),end=point(from,cast.angle,until);
  if(move.shape==='dash'){m.x=end.x;m.y=end.y;}
  const dx=end.x-last.x,dy=end.y-last.y,length=dx*dx+dy*dy;
  for(const p of ctx.actors){
   if(cast.hit.has(p.id)||!ctx.targetable(p,m))continue;
   const k=length?Math.min(1,Math.max(0,((p.x-last.x)*dx+(p.y-last.y)*dy)/length)):0;
   const closest={x:last.x+dx*k,y:last.y+dy*k};
   if(distance(p,closest)<=footprint(move).radius&&ctx.line(closest,p)){
    ctx.hit(m,p,move,closest);cast.hit.add(p.id);
    if(move.shape==='bolt'&&move.width<.6){m.wildTrail=null;return;}
   }
  }
  cast.last=until;
  if(ctx.now>=cast.end||until+.015<expected)m.wildTrail=null;
 }
 function poolTick(m,ctx){
  const pool=m.wildPool;
  if(!pool)return;
  if(ctx.now>=pool.end){m.wildPool=null;return;}
  if(ctx.now<pool.next||pool.left<=0)return;
  const attack=m.spec.attacks[pool.i],center={x:pool.tx,y:pool.ty};
  for(const p of ctx.actors)if(contains(pool,attack,p)&&exposed(p,center,ctx))ctx.hit(m,p,attack,center);
  pool.next+=1.05;pool.left--;
 }
 function traverse(m,target,speed,ctx){
  const d=distance(m,target),angle=direction(m,target);
  if(d<.20)return;
  const stride=Math.min(1.15,d),body=m.spec?bodySize(m.spec):.37;
  if(ctx.path(m,angle,stride,body)>=stride-.06){motion(m,target,speed,ctx);return;}
  const side=m.routeSide||((m.index||0)%2?1:-1);
  for(const offset of [side*.95,-side*.95,side*1.46,-side*1.46]){
   const heading=angle+offset;
   if(ctx.path(m,heading,1.10,body)<.93)continue;
   const option=point(m,heading,1.10);
   if(ctx.safe(option)){m.routeSide=Math.sign(offset);motion(m,option,speed*.89,ctx);return;}
  }
 }
 function patrol(m,ctx,home,radius,pace){
  if(!ctx.safe(home)||!ctx.safe(m)){m.patrolGoal=null;return;}
  const now=ctx.now,random=ctx.random||Math.random,spec=m.spec,territory=ctx.territory||(p=>X.spaces.same(home,p)&&(!spec||!!X.spaces.areaOf(home)?.gate||biome(p)===spec.biome));
  if(m.patrolGoal&&distance(m,m.patrolGoal)<(spec?.id==='amphibian'?.56:.39)){
   m.patrolGoal=null;m.patrolAfter=now+.44+random()*.98;
  }
  if(m.patrolGoal&&now>m.patrolDeadline){m.patrolGoal=null;m.patrolAfter=now+.28;}
  if(!m.patrolGoal){
   if(m.patrolAfter==null)m.patrolAfter=now+.18+random()*1.15+((m.index||0)%7)*.18;
   if(now<m.patrolAfter)return;
   const offset=(m.patrolHeading??m.a)+(.85+random()*1.35)*(random()<.5?-1:1);
   const distanceFromHome=(.33+random()*.63)*radius;
   for(let i=0;i<7;i++){
    const angle=offset+i*2.399;
    const spot=point(home,angle,distanceFromHome*(i>4?.62:1));
    const d=distance(m,spot);
    if(d<1.05||!ctx.safe(spot)||!territory(spot)||
        ctx.path(home,angle,distance(home,spot),spec?bodySize(spec):.37)<distance(home,spot)-.18||
        ctx.path(m,direction(m,spot),d,spec?bodySize(spec):.37)<d-.14)continue;
    m.patrolGoal=spot;m.patrolHeading=angle;m.patrolDeadline=now+d/Math.max(.4,pace)*2+1.1;
    break;
   }
   if(!m.patrolGoal){m.patrolAfter=now+.55+random();return;}
  }
  traverse(m,m.patrolGoal,pace,ctx);
 }
 function tick(m,ctx){
  if(m.dead)return;
  trailTick(m,ctx);poolTick(m,ctx);
  if(advanceHop(m,ctx))return;
  const now=ctx.now,{sight,leash}=reach(m.spec),home={x:m.home[0],y:m.home[1]};
  const far=distance(m,home),at=m.wildCast;
  if(at){
   if(now<at.fire){if(ctx.interrupted(m)){m.wildCast=null;m.nextAttack=now+.42;}return;}
   if(!at.fired){at.fired=true;impact(m,at,ctx);}
   if(now<at.end)return;
   m.wildCast=null;m.nextAttack=now+.31;
  }
  if(m.wildTrail||ctx.poseOnly||ctx.interrupted(m))return;
  if(m.prey&&(!canTrack(m,m.prey,ctx,Math.max(11,sight+3),leash)||far>leash||!ctx.safe(m.prey))){
   m.prey=null;m.patrolGoal=null;m.returning=true;
  }
  if(m.returning){
   if(far>(m.wild==='amphibian'?.54:.42)){traverse(m,home,m.spec.pace*.84,ctx);return;}
   m.hp=Math.min(m.max,m.hp+m.max*.17*ctx.dt);m.returning=m.hp<m.max;
   return;
  }
  if(now>=m.seekAt){
   m.seekAt=now+.26+m.index%7*.045;
   if(!m.prey||now>(m.recheck||0)){
    const previous=m.prey;
    m.prey=ctx.safe(m)?nearest(m,ctx,sight,leash):null;
    if(previous&&!m.prey){m.patrolGoal=null;m.returning=true;return;}
    m.recheck=now+1.4;
   }
  }
  const p=m.prey;
  if(!p){
   const radius=m.regionBoss?6.8:m.elite?4.7:3.65;
   if(far>radius+1.4){m.returning=true;return;}
   patrol(m,ctx,home,radius,m.spec.pace*(m.regionBoss?.66:m.wild==='amphibian'?.72:.59));return;
  }
  m.patrolGoal=null;
  const d=distance(m,p),angle=direction(m,p);
  if(now>=(m.nextAttack||0)&&ctx.line(m,p)&&ctx.safe(m)){
   const i=select(m,p,now,ctx.random);
   if(i>=0){beginCast(m,p,i,ctx);return;}
  }
  if(m.spec.keep&&d<m.spec.keep*.57)motion(m,point(m,angle+Math.PI,1.5),m.spec.pace*.75,ctx);
  else if(d>1.30&&(!m.spec.keep||d>m.spec.keep||!ctx.line(m,p)))traverse(m,p,m.spec.pace,ctx);
  else m.a=angle;
 }

 function note(m,id,key,amount,now){
  if(id==null||amount<=0||m.paid)return;
  const entry=(m.credit??=new Map()).get(id)||{damage:0,support:0};
  if(now-(entry.at??now)>tuning.creditTime)entry.damage=entry.support=0;
  entry[key]+=amount;entry.at=now;m.credit.set(id,entry);
 }
 function qualifies(m,id,now){
  const e=m.credit?.get(id);
  return !!e&&now-e.at<=tuning.creditTime&&e.damage>=tuning.minDamage;
 }
 function winner(m,actors,teamSize,now,{active=p=>!p.dead&&!p.down&&!p.reconnectUntil,visible=()=>true}={}){
  const byTeam=new Map();
  for(const p of actors){
   const e=m.credit?.get(p.id);
   if(!e||now-e.at>tuning.creditTime||!active(p)||distance(m,p)>tuning.creditRange||!visible(m,p))continue;
   if(e.damage<tuning.minDamage&&e.support<tuning.minSupport)continue;
   const id=teamSize===1?p.id:p.team;
   if(id==null)continue;
   const list=byTeam.get(id)||[];
   list.push({p,damage:e.damage,support:e.support});byTeam.set(id,list);
  }
  let best=[],score=0;
  for(const list of byTeam.values()){
   const damage=list.reduce((n,e)=>n+e.damage,0),support=list.reduce((n,e)=>n+e.support,0);
   const value=damage+Math.min(damage*.32,support*.65);
   if(damage>=tuning.minDamage&&value>score){best=list;score=value;}
  }
  return best.sort((a,b)=>b.damage+Math.min(28,b.support)-a.damage-Math.min(28,a.support)).slice(0,teamSize).map(row=>row.p);
 }
 function queueRespawn(queue,m,now,random){
  const wave=(m.wave||0)+1;
  if(m.spec?.tier!=='common'||m.bound||wave>R.settings.respawnWaves)return;
  const [x,y]=m.home;
  queue.push({home:{x,y},at:now+R.settings.respawnDelay+random()*R.settings.respawnJitter,spec:m.spec,id:m.id,wave,index:m.index});
 }
 function respawn(queue,actors,zone,now,ready){
  for(let i=queue.length-1;i>=0;i--){
   const job=queue[i];
   if(!X.spaces.inZone(job.home,zone,10)){queue.splice(i,1);continue;}
   if(job.at>now)continue;
   if(!R.respawnReady(job.home,zone,actors)){job.at=now+8+(job.index%5);continue;}
   queue.splice(i,1);
   if(ready(job.home,bodySize(job.spec))){
    const m=seed(job.id+'r'+job.wave,job.spec,job.home,1,job.index);
    m.wave=job.wave;return m;
   }
  }
  return null;
 }
 function amount(tier,random){
  const [a,b]=resources[tier];
  return a+Math.floor(random()*(b-a+1));
 }
 const awardShares=(total,n)=>Array.from({length:n},(_,i)=>Math.floor(total/n)+Number(i<total%n));
 function roll(weapons,random,supreme=false){
  const tier=thresholds[supreme?'supreme':'regional'],q=random();
  const rank=2+tier.filter(min=>q>=min).length,kind=['weapon','helmet','armor','boots'][Math.floor(random()*4)];
  const id=kind==='weapon'?weapons[Math.floor(random()*weapons.length)]:kind==='helmet'?3+Math.floor(random()*5):
   Math.floor(random()*(kind==='armor'?3:5));
  const roll=random(),natural=roll<.8?0:roll<.95?1:roll<.99?2:3;
  return {kind,id,rank,natural};
 }
 function poison(actor,source,damage,now){
  if(damage&&(!actor.wildPoison||actor.wildPoison.damage<=damage))actor.wildPoison={
   source,damage,next:actor.wildPoison?.next??now+tuning.poisonInterval,left:3};
 }
 function poisonTick(actor,now,hit){
  const p=actor.wildPoison;
  if(!p||p.next>now)return;
  hit(p);p.next=now+tuning.poisonInterval;
  if(--p.left<=0)actor.wildPoison=null;
 }
 function hunt(p,m,now){
  if(m.dead||!p.weapon||m.bound&&m.prey!==p)return false;
  if(distance(p,m)>(major(m)?10:9.5))return false;
  if(m.prey===p)return p.hp>p.max*.34;
  const risk=p.mind?.personality.risk||0;
  if(!major(m))return p.hp>p.max*((m.elite?.72:.48)-risk*.35);
  const gear=p.weapon.rank>0||p.weapon.enhance>0||p.weapon.natural>0||p.armor||p.bless?.passive;
  return now>R.settings.bossHuntAfter&&p.hp>p.max*(.84-risk*.3)&&!!gear&&(risk>.02||p.eventIndex%5===1);
 }
 function danger(p,m,now){
  const c=m.wildCast;
  if(!c||c.fire<now)return null;
  const a=m.spec.attacks[c.i];
  if(!a.damage)return null;
  if(a.shape==='cone'){
   const angle=direction(c,p)-c.angle;
   if(distance(p,c)>a.range+.70||Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))>a.width+.37)return null;
   return {x:c.x,y:c.y,radius:a.range,wild:m,cast:c};
  }
  if(a.shape==='dash'||a.shape==='bolt'){
   const dx=p.x-c.x,dy=p.y-c.y,u=dx*Math.sin(c.angle)+dy*Math.cos(c.angle);
   if(u<-.38||u>c.len+.52||Math.abs(dx*Math.cos(c.angle)-dy*Math.sin(c.angle))>a.width+.52)return null;
   return {x:c.x,y:c.y,radius:c.len,wild:m,cast:c};
  }
  const center={x:c.tx,y:c.ty};
  return distance(p,center)<=a.width+.78?{...center,radius:a.width,wild:m,cast:c}:null;
 }
 function previewWalk(m,p,pace,ctx){if(advanceHop(m,ctx))return true;return motion(m,p,pace,ctx);}
 const wire=c=>c?[c.i,c.x,c.y,c.tx,c.ty,c.angle,c.len,c.start,c.fire,c.end,c.head]:null;
 const unwire=a=>a?{i:a[0],x:a[1],y:a[2],tx:a[3],ty:a[4],angle:a[5],len:a[6],start:a[7],fire:a[8],end:a[9],head:a[10]??0}:null;
 const hopWire=h=>h?[h.x,h.y,h.angle,h.len,h.start,h.take,h.land,h.end]:null;
 const hopFrom=a=>a?{x:a[0],y:a[1],angle:a[2],len:a[3],start:a[4],take:a[5],land:a[6],end:a[7]}:null;
 return {catalog,species,regionNames,resources,thresholds,tuning,scale,seed,layout,reach,bodySize,major,distance,point,tick,note,qualifies,
  winner,amount,awardShares,roll,queueRespawn,respawn,poison,poisonTick,hunt,danger,wire,unwire,biome,regions,select,beginCast,weighted,footprint,contains,hopProgress,hopWire,hopFrom,previewWalk,patrol};
});
