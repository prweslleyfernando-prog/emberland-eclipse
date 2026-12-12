(function expose(factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else globalThis.EmberNet=api;
})(function createSimulation(){
  'use strict';
  const HZ=20, STEP=1/HZ, ROOM_SIZE=24, WAIT_TICKS=15*HZ, PUBLIC_MIN_HUMANS=10, BUFFER_TICKS=2, SNAPSHOT_HZ=20, VERSION=4;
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

  function collider(walls,half){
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
      if(!Number.isFinite(x)||!Number.isFinite(y)||x<r-half||y<r-half||x>=half-r||y>=half-r)return false;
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
    return {can,path};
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
    const speed=4.6*(actor.slow>tick?.70:1)*(active?moveSpeed(action,tick):1);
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

  return {HZ,STEP,ROOM_SIZE,WAIT_TICKS,PUBLIC_MIN_HUMANS,BUFFER_TICKS,SNAPSHOT_HZ,VERSION,WAITING,IN_MATCH,clamp,lerp,angleMix,direction,collider,sanctuaryCollider,slide,walk,castTicks,basicTicks,attackPackets,controlGrace,guardDamage,healFromHit,predictionError,presentationTick,zoneAt,worldRandom};
});
