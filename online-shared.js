(function expose(factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else globalThis.EmberNet=api;
})(function createSimulation(){
  'use strict';
  const T=typeof module==='object'&&module.exports?require('./team-rules'):globalThis.EmberTeams;
  const R=typeof module==='object'&&module.exports?require('./battle-progression'):globalThis.EmberBattleProgression;
  const bless=typeof module==='object'&&module.exports?require('./blessing-rules'):globalThis.EmberBlessings;
  const HZ=20, STEP=1/HZ, ROOM_SIZE=24, WAIT_TICKS=15*HZ, PUBLIC_MIN_HUMANS=10, BUFFER_TICKS=2, SNAPSHOT_HZ=20, VERSION=9;
  const isLootContainer=type=>type==='revive'||type==='chest'||type==='ancestral'||type==='sanctuary'||type==='crate'||type==='barrel'||type==='treasure';
  const POTION_CAP=3, SPAWN_GRACE=3, MOB_RECOVERY=.30;
  // Only hit tests use these margins. Weapon definitions and movement geometry remain unchanged.
  const HITBOX_SCALE=1.15, HITBOX_MARGIN=.27*(HITBOX_SCALE-1);
  function hitVolume(effect,target,humanoid,giant=target.giant){
    const dx=target.x-effect.x,dy=target.y-effect.y,d2=dx*dx+dy*dy;
    const extra=(giant?.37:0)+(humanoid?HITBOX_MARGIN:0);
    if(effect.type==='area'||effect.type==='trap')return d2<=(effect.radius+extra)**2;
    if(d2>(effect.range+extra)**2)return false;
    if(d2<.01)return true;
    const sx=Math.sin(effect.angle),sy=Math.cos(effect.angle),ahead=dx*sx+dy*sy;
    if(effect.type==='cone')return ahead>=Math.sqrt(d2)*Math.cos(effect.arc)-(humanoid?HITBOX_MARGIN:0);
    return ahead>=0&&Math.abs(dx*sy-dy*sx)<=effect.radius+(humanoid?HITBOX_MARGIN:0);
  }
  function shotHitRadius(radius,target,humanoid){
    return (radius+(target.giant?.34:0))*(humanoid?HITBOX_SCALE:1);
  }
  function potionSpots(x,y,count,path){
    return Array.from({length:count||0},(_,i)=>{
      const angle=.4+i*2*Math.PI/POTION_CAP,dx=Math.cos(angle),dy=Math.sin(angle),d=path(x,y,dx,dy,.52,.14);
      return [x+dx*d,y+dy*d];
    });
  }
  const spawnMobClear=(x,y,mx,my,radius)=>Math.hypot(x-mx,y-my)>(radius||8.1)+1.5;
  const WAITING='WAITING', IN_MATCH='IN_MATCH', SANCTUARY_RADIUS=9.2;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const lerp=(a,b,f)=>a+(b-a)*f;
  const angleMix=(a,b,f)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*f;
  const length=(x,y)=>Math.hypot(x,y);
  function direction(x,y,limit=1){
    if(!Number.isFinite(x)||!Number.isFinite(y))return [0,0];
    const size=length(x,y);
    const scale=size>limit?limit/size:1;
    return [x*scale,y*scale];
  }

  function spatialIndex(entries,size=16){
    const cells=new Map();
    for(const entry of entries){
      if(!Number.isFinite(entry.x)||!Number.isFinite(entry.y))continue;
      const x=Math.floor(entry.x/size),y=Math.floor(entry.y/size);
      let column=cells.get(x);
      if(!column)cells.set(x,column=new Map());
      let sector=column.get(y);
      if(!sector)column.set(y,sector=[]);
      sector.push(entry);
    }
    return function query(x0,y0,x1,y1,visit){
      const left=Math.floor(x0/size),right=Math.floor(x1/size);
      const top=Math.floor(y0/size),bottom=Math.floor(y1/size);
      for(let x=left;x<=right;x++){
        const column=cells.get(x);
        if(!column)continue;
        for(let y=top;y<=bottom;y++){
          const sector=column.get(y);
          if(sector)for(const entry of sector)visit(entry);
        }
      }
    };
  }

  function collider(walls,half,water=null,terrain=null){
    const grid=new Map();
    const cell=(x,y)=>x+','+y;
    for(const w of walls){
      const [x,y,hx,hy]=w;
      for(let i=Math.floor((x-hx-1)/8);i<=Math.floor((x+hx+1)/8);i++){
        for(let j=Math.floor((y-hy-1)/8);j<=Math.floor((y+hy+1)/8);j++){
          const key=cell(i,j);
          if(!grid.has(key))grid.set(key,[]);
          grid.get(key).push(w);
        }
      }
    }
    const can=(x,y,r=.22)=>{
      if(!Number.isFinite(x)||!Number.isFinite(y))return false;
      if(terrain?!terrain.walkable(x,y,r):x<r-half||y<r-half||x>=half-r||y>=half-r)return false;
      for(const [wx,wy,hx,hy] of grid.get(cell(Math.floor(x/8),Math.floor(y/8)))||[]){
        const dx=Math.max(0,Math.abs(x-wx)-hx),dy=Math.max(0,Math.abs(y-wy)-hy);
        if(dx*dx+dy*dy<r*r)return false;
      }
      return true;
    };
    const path=(x,y,dx,dy,d,r=.22)=>{
      const samples=Math.ceil(d/.12);
      for(let i=1;i<=samples;i++){
        const q=d*i/samples;
        if(!can(x+dx*q,y+dy*q,r))return d*(i-1)/samples;
      }
      return d;
    };
    if(!terrain)return {can,path,water};
    const line=(a,b)=>{
      if(!terrain.spaces.same(a,b))return false;
      const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
      return d<.08||path(a.x,a.y,dx/d,dy/d,d,.055)>=d-.02;
    };
    return {can,path,water,line,terrain};
  }

  function sanctuaryCollider(){
    const can=(x,y,r=.22)=>length(x,y)<=SANCTUARY_RADIUS-r;
    const path=(x,y,dx,dy,d,r=.22)=>{
      const samples=Math.ceil(d/.12);
      for(let i=1;i<=samples;i++){
        const q=d*i/samples;
        if(!can(x+dx*q,y+dy*q,r))return d*(i-1)/samples;
      }
      return d;
    };
    return {can,path};
  }

  function slide(actor,dx,dy,geometry,r=.22){
    const steps=Math.ceil(length(dx,dy)/.10);
    if(!steps)return;
    dx/=steps;dy/=steps;
    for(let i=0;i<steps;i++){
      const x=actor.x+dx,y=actor.y+dy;
      if(geometry.can(x,y,r)){actor.x=x;actor.y=y;continue;}
      if(dx&&geometry.can(x,actor.y,r))actor.x=x;
      if(dy&&geometry.can(actor.x,y,r))actor.y=y;
    }
  }

  const SHALLOW_WATER_SPEED=.85;
  const BRIDGES=[-82,-44,-18,6];
  const SHALLOW_POOLS=[[-31,27,6,4],[-62,44,8,5],[-45,5,6,3],[-81,19,5,8]];
  function riverX(y){return Math.round(Math.sin((y+24)*.11)*10-10);}
  function waterTile(x,y){
    const ix=Math.floor(x),iy=Math.floor(y);
    if(Math.hypot(ix+.5,iy+.5)<18)return false;
    if(iy>=-105&&iy<22&&Math.abs(ix-riverX(iy))<=2+(Math.abs(iy)%9===0))return true;
    return SHALLOW_POOLS.some(([cx,cy,rx,ry])=>
      ((ix+.5-cx)/rx)**2+((iy+.5-cy)/ry)**2<1);
  }
  function shallowWater(x,y){
    if(!waterTile(x,y))return false;
    return !BRIDGES.some(by=>Math.abs(y-by)<1&&Math.abs(x-riverX(by))<4.1);
  }
  const equipment=typeof module==='object'&&module.exports?require('./equipment-rules'):globalThis.EmberEquipment;
  function walk(actor,input,geometry,tick,dt=STEP){
    if(actor.dead||actor.root>tick)return;
    if(actor.motion){
      const {x,y,dx,dy,d,start,duration,arc}=actor.motion;
      const p=clamp((tick-start)/duration,0,1),along=d*(1-(1-p)**2);
      slide(actor,x+dx*along-actor.x,y+dy*along-actor.y,geometry);
      actor.hop=Math.sin(Math.PI*p)*arc;
      if(p>=1){actor.motion=null;actor.hop=0;}
      return;
    }
    const [dx,dy]=direction(input.x,input.y);
    const action=actor.action;
    const active=action&&!(tick>action.end);
    const speed=4.6*(actor.down?(T?.parameters.crawl??.28):1)*(actor.slow>tick?.70:1)*(active?moveSpeed(action,tick):1)*bless.pace(actor.bless,actor.boots,!actor.down&&!active&&tick/HZ>=(actor.bootCombat||0),geometry.water?.(actor.x,actor.y)?SHALLOW_WATER_SPEED:1);
    slide(actor,dx*speed*dt,dy*speed*dt,geometry);
    if(!active&&Math.hypot(dx,dy)>.02)actor.a=Math.atan2(dx,dy);
  }

  function moveSpeed(action,tick){
    if(tick>=action.fire)return action.stream?0:action.moveAfter??.68;
    return action.speed??1;
  }

  const controlGrace=1.35;
  function frontal(angle,target,source){
    if(!source||!Number.isFinite(source.x)||!Number.isFinite(source.y))return false;
    const dx=source.x-target.x,dy=source.y-target.y,d=Math.hypot(dx,dy);
    return d>.01&&dx*Math.sin(angle)+dy*Math.cos(angle)>=d*.35;
  }
  function guardDamage(target,source,action,now){
    const parry=target.counterGuard;
    if(parry&&parry.until>now&&frontal(parry.angle,target,source)){
      parry.triggered=true;
      return 0;
    }
    if(action?.skill?.guard&&!action.fired&&frontal(action.angle,target,source))return action.skill.guard;
    return 1;
  }
  function healFromHit(attack,dealt){
    if(!attack.leech||!attack.cast)return 0;
    const heal=Math.min(dealt*attack.leech,attack.cast.healing);
    attack.cast.healing-=heal;
    return heal;
  }

  function castTicks(skill){
    const heavy=['meteor','tornado','arrows'].includes(skill.style);
    const release=heavy?clamp(skill.wind*.55,.24,.50):clamp(skill.wind*.53,.12,.25);
    const recovery=skill.shape==='parry'?.96:skill.shape==='spin'?.65:skill.shape==='stepSweep'?.48:
      skill.shape==='stream'?.22+(skill.pulses-1)*skill.period:.32;
    return [Math.ceil(release*HZ),Math.ceil((release+recovery)*HZ)];
  }

  function basicTicks(weapon,index){
    const move=weapon.moves?.[index];
    const release=move?clamp(move[2]*.47,.12,.25):weapon.shot?.[0]==='longArrow'?.19:weapon.quick?.14:.22;
    const recovery=(move?clamp((move[1]-move[2])*.70,.16,.32):.25)+(weapon.recovery||0);
    return [Math.ceil(release*HZ),Math.ceil((release+recovery)*HZ)];
  }

  // The same release plan drives authoritative hit volumes and local-only presentation.
  function attackPackets(weapon,skill,a,origin,geometry,colors){
    const {x,y}=origin,{dx,dy,angle,index,tx,ty}=a;
    const base={style:skill?.style||'basic',tint:skill?.tint||weapon.color,dx,dy,angle,
      radius:skill?.radius??.24,cross:weapon.dual||skill?.shape==='cross'};
    const packets=[];
    const packet=params=>packets.push({...base,delay:0,...params,index:packets.length});
    const shot=(distance,speed,pierce)=>packet({type:'shot',x,y,distance,speed,pierce});
    const pulses=({type='area',delay=0,count=1,period=.24,range=0,arc=0,ground=false,offsets}={})=>{
      for(let i=0;i<count;i++){
        packet({type,x:ground?tx:x,y:ground?ty:y,follow:!ground,delay:delay+i*period,range,arc,
          angle:angle+(offsets?.[i]||0)});
      }
    };
    if(!skill){
      if(weapon.shot){
        const [name,speed,radius]=weapon.shot;
        Object.assign(base,{style:name,tint:colors[name],radius});
        shot(weapon.range,speed,false);
      }else{
        const move=weapon.moves?.[index];
        pulses({type:'cone',range:move?.[4]||weapon.range,arc:move?.[5]||.78});
      }
      return packets;
    }
    const {range,radius,shape,style}=skill;
    switch(shape||style){
      case 'shot':shot(range,skill.speed,skill.pierce);break;
      case 'cone':pulses({type:'cone',range,arc:radius});break;
      case 'cross':pulses({type:'cone',range,arc:radius,count:2,period:.12,offsets:[-.13,.13]});break;
      case 'stepSweep':pulses({delay:.25});break;
      case 'thrust':{
        const path=geometry.path(x,y,dx,dy,range,.23);
        if(path>.14)shot(path+.24,26,true);
        break;
      }
      case 'leap':pulses({delay:.40});break;
      case 'rollingSpin':pulses({delay:.14,count:2,period:.21});break;
      case 'spin':pulses({count:3,period:.20});break;
      case 'parry':pulses({type:'cone',range,arc:radius,delay:.60,count:3,period:.12,offsets:[-.32,.32,0]});break;
      case 'backtrap':packet({type:'trap',x,y,delay:.35,lifetime:9});break;
      case 'stream':pulses({type:style==='beam'?'line':'cone',range,arc:radius,delay:.04,count:skill.pulses,period:skill.period});break;
      case 'meteorRain':
        for(let i=0;i<4;i++){
          const theta=angle+i*2.4,d=i?range*.15:0;
          packet({type:'area',x:tx+Math.cos(theta)*d,y:ty+Math.sin(theta)*d,radius:1.42,delay:.52+i*.19});
        }
        break;
      case 'area':pulses({ground:skill.mode==='ground',delay:skill.delay,count:skill.pulses,period:skill.period});break;
    }
    return packets;
  }

  function predictionError(before,after,snap=false){
    if(!before)return {x:0,y:0,distance:0,snap};
    const x=before.x-after.x,y=before.y-after.y,distance=length(x,y);
    return {x,y,distance,snap:snap||distance>2.25};
  }

  function presentationTick(view,latest,age,jitter,dt){
    const estimate=latest+clamp(age,0,420)*HZ/1000;
    const delay=clamp(100+3*jitter,100,220)*HZ/1000;
    const target=Math.min(latest+HZ*.065,estimate-delay);
    const rate=clamp(1+(target-view)*.11,.75,1.35);
    return Math.max(view,Math.min(target,view+dt*HZ*rate));
  }

  const ECLIPSE_STAGES=Object.freeze([
    [0,182],[180,182],[305,148],[385,148],[505,116],[575,116],[675,82],
    [745,82],[840,53],[900,53],[980,27],[1030,27],[1100,12],[1160,12],[1260,0]
  ].map(Object.freeze));
  const ECLIPSE_WARNING=22;
  const ECLIPSE_GRACE=ECLIPSE_STAGES[1][0];
  const openingContact=(seconds,distance,sight)=>seconds>=R.settings.openingPursuit||distance<=sight*.72;
  function eclipseState(stages,tick,center){
    const time=Math.max(0,tick/HZ);
    const last=stages.length-1;
    const region=zoneAt(stages,tick,center);
    let i=0;
    while(i<last&&stages[i+1][0]<=time)i++;
    const closing=i<last&&stages[i][1]!==stages[i+1][1];
    const nextStep=closing?i:i+1;
    const next=nextStep<last?zoneAt(stages,stages[nextStep+1][0]*HZ,center):null;
    const close=next?stages[nextStep][0]:null;
    const remaining=next?Math.max(0,stages[closing?i+1:nextStep][0]-time):0;
    const phase=time<stages[2][0]?0:time<stages[8][0]?1:2;
    return {...region,next,close,closing,remaining,phase,warning:!closing&&next!==null&&remaining<=ECLIPSE_WARNING};
  }
  function zoneAt(stages,tick,center){
    const time=tick/HZ;
    let i=0;
    while(i<stages.length-2&&stages[i+1][0]<=time)i++;
    const [start,r0]=stages[i],[end,r1]=stages[i+1];
    const r=lerp(r0,r1,clamp((time-start)/(end-start),0,1));
    const shift=1-r/stages[0][1];
    return {x:center[0]*shift,y:center[1]*shift,r};
  }

  function worldRandom(){
    let n=0x6d2b79f5;
    return ()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return (n>>>0)/4294967296;};
  }

  return {HZ,STEP,ROOM_SIZE,WAIT_TICKS,PUBLIC_MIN_HUMANS,BUFFER_TICKS,SNAPSHOT_HZ,VERSION,WAITING,IN_MATCH,isLootContainer,POTION_CAP,SPAWN_GRACE,MOB_RECOVERY,hitVolume,shotHitRadius,potionSpots,spawnMobClear,clamp,lerp,angleMix,direction,spatialIndex,collider,sanctuaryCollider,slide,walk,castTicks,basicTicks,attackPackets,controlGrace,guardDamage,healFromHit,predictionError,presentationTick,zoneAt,eclipseState,SHALLOW_WATER_SPEED,BRIDGES,riverX,waterTile,shallowWater,ECLIPSE_STAGES,ECLIPSE_GRACE,ECLIPSE_WARNING,openingContact,worldRandom};
});
