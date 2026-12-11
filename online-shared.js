(function expose(factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else globalThis.EmberNet=api;
})(function createSimulation(){
  'use strict';
  const HZ=20, STEP=1/HZ, ROOM_SIZE=24, WAIT_TICKS=15*HZ, PUBLIC_MIN_HUMANS=10, BUFFER_TICKS=2, VERSION=3;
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
    const speed=4.6*(actor.slow>tick?.70:1)*(actor.action?.speed??1);
    slide(actor,dx*speed*dt,dy*speed*dt,geometry);
    if(!actor.action&&Math.hypot(dx,dy)>.02)actor.a=Math.atan2(dx,dy);
  }

  function castTicks(skill){
    const heavy=['meteor','tornado','arrows'].includes(skill.style);
    const release=heavy?clamp(skill.wind*.55,.24,.50):clamp(skill.wind*.53,.12,.25);
    const recovery=skill.shape==='parry'?.96:skill.shape==='spin'?.65:
      skill.shape==='stream'?.22+(skill.pulses-1)*skill.period:.32;
    return [Math.ceil(release*HZ),Math.ceil((release+recovery)*HZ)];
  }

  function basicTicks(weapon,index){
    const move=weapon.moves?.[index];
    const release=move?clamp(move[2]*.47,.12,.25):weapon.shot?.[0]==='longArrow'?.19:weapon.quick?.14:.22;
    const recovery=move?clamp((move[1]-move[2])*.70,.16,.32):.25;
    return [Math.ceil(release*HZ),Math.ceil((release+recovery)*HZ)];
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

  return {HZ,STEP,ROOM_SIZE,WAIT_TICKS,PUBLIC_MIN_HUMANS,BUFFER_TICKS,VERSION,WAITING,IN_MATCH,clamp,lerp,angleMix,direction,collider,sanctuaryCollider,slide,walk,castTicks,basicTicks,zoneAt,worldRandom};
});
