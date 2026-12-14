(function(){
 'use strict';
 const B=EmberBlessings;
 const shapes={
  rage:'M13 2c2 5 6 6 6 12a7 7 0 0 1-14 0c0-3 2-5 3-6 0 3 1 3 2 4 3-3 3-6 3-10Zm-1 12c-3 2-4 3-3 6m3-6c2 1 4 3 3 6',
  veil:'M3 13q4-6 9-6c4 0 6 1 9 5-3 4-5 5-9 5-3 0-6-1-9-4Zm3 6L19 5m-8 6a2 2 0 0 1 2 2',
  ward:'M12 3q4 3 8 4v5c0 5-4 8-8 10-4-2-8-5-8-10V7q4-1 8-4Zm-4 9 3 3 5-5',
  storm:'m14 2-9 12h6l-1 8 9-12h-6l1-8ZM4 5l2 2m12 12 2 2',
  wave:'M3 18c5-1 8-4 10-9 2 1 4 2 7 2-2-3-4-4-7-5-5 1-8 5-9 8m-1 4c5 1 12-1 16-6',
  renew:'M12 19v-9m-7 0c3 0 4 1 5 3m4 0c2-3 4-3 5-4M3 14a9 9 0 0 0 17 3m1-7A9 9 0 0 0 4 7m4 0H4V3m12 14h4v4',
  life:'M12 20C9 18 3 14 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c1 5-5 9-8 11Zm-3-7h6m-3-3v6',
  hunter:'M4 18 19 4m-6 0h6v6M5 8a8 8 0 0 1 13 9M7 19a8 8 0 0 1-4-7',
  stone:'m4 13 2-6 5-3 6 1 4 7-3 7-7 2-6-3Zm7-9 4 6 6 2M8 13l3-1 3 4 4 3',
  swift:'m2 14 8-3 3-5 7-2-5 7-2 5-7 3m-2-2 4-1m-4 4 4-1m7-2-5 4',
  wisdom:'M3 5c4 0 7 1 9 3 2-2 5-3 9-3v12c-4 0-7 1-9 3-2-2-5-3-9-3V5Zm9 3v12M6 9l3 1m6 0 3-1',
  blood:'M12 3c2 5 6 8 6 13a6 6 0 0 1-12 0c0-5 4-8 6-13Zm-3 13c0 2 1 3 3 3',
  slot:'M12 2l3 6 7 4-7 3-3 7-3-7-7-3 7-4z M12 8l4 4-4 4-4-4z'
 };
 const icon=id=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(shapes[id]||shapes.slot)+'"/></svg>';
 const effects=[];
 function clock(){return t;}
 function clear(){effects.length=0;}
 function sound(id,heal=false){
  if(heal){chordS([349,466,587],.047);return;}
  if(id==='storm'){toneS(378,170,.16,.053,'triangle');noiseS(.14,.043,3400,720);}
  else if(id==='wave'){toneS(172,70,.27,.065,'sine');toneS(344,113,.23,.037,'triangle');}
  else if(id==='ward')chordS([247,370,494],.053);
  else if(id==='veil'){noiseS(.29,.057,950,290,'lowpass');toneS(280,147,.27,.036,'sine');}
  else if(id==='rage'){toneS(128,225,.23,.078,'triangle');noiseS(.25,.033,790,340);}
  else chordS([330,440,587,660],.051);
 }
 function take(actor,event,serverNow){
  if(!B.catalog[event.id]||distBR(event,arenaViewer())>30)return;
  const now=clock(),over=event.type==='blessingHeal';
  const origin=event.at??serverNow??now;
  const lag=Number.isFinite(serverNow)?Math.max(0,serverNow-origin):0;
  const start=now-lag;
  if(effects.length>=25)effects.shift();
  const duration=over?.67:Math.max(.40,(event.until??origin+.45)-origin)+(event.id==='storm'?.38:.16);
  const {dx=0,dy=1}=event;
  effects.push({...event,actor,start,fire:start+(event.fire??origin)-origin,end:start+duration,angle:Math.atan2(dx,dy),over});
  if(distBR(event,arenaViewer())<14)sound(event.id,over);
 }
 function gem(item,x,y,z,yaw){
  const d=B.spec(item);
  if(!d)return;
  const points=Array.from({length:5},(_,i)=>[x+Math.cos(yaw+i*TAU/5)*.205,y+Math.sin(yaw+i*TAU/5)*.205,z]);
  for(let i=0;i<5;i++){
   const a=points[i],b=points[(i+1)%5];
   tri([x,y,z+.31],a,b,d.tint);tri([x,y,z-.22],b,a,d.slot==='active'?'#76509b':'#4c7471');
  }
  ring(x,y,.43,d.tint,.043,.037);
  gfLight([x,y,z+.06],.34,d.tint,.43);
 }
 function burst(e,d,age,x,y,z){
  if(e.over){
   ring(x,y,.40+age*.7,d.tint,.050,.067);
   for(let i=0;i<3;i++){
    const phase=i*TAU/3+age*7,p=[x+Math.cos(phase)*.35,y+Math.sin(phase)*.35,z+.45+age*.99];
    gfLight(p,.12,d.tint,(1-cl(age/.67,0,1))*.57);
   }
   return;
  }
  if(d.id==='ward'){
   const h=.24+age*.07,w=.54+.07*Math.sin(age*3.3);
   ring(x,y,w,d.tint,.047,.041);
   const shaft=[x,y,z+1.18];
   for(let i=0;i<4;i++){
    const phase=i*TAU/4+age*1.78;
    const edge=[x+Math.cos(phase)*w,y+Math.sin(phase)*w,z+h];
    segment(edge,shaft,.027,.025,d.tint,Z);
   }
  }else if(d.id==='rage'){
   const spikes=globalThis.EmberPresentation?.quality.effects<.6?3:5;
   for(let i=0;i<spikes;i++){
    const a=i*TAU/spikes+age*3.15,yieldAt=(age*2.4+i*.37)%1;
    const p=[x+Math.cos(a)*.41,y+Math.sin(a)*.41,z+.26+yieldAt*.88];
    tip(p,[p[0]+Math.cos(a)*.15,p[1]+Math.sin(a)*.15,p[2]+.27*(1-yieldAt)],.045,d.tint);
   }
  }else if(d.id==='veil'){
   if(age>.49)return;
   ring(x,y,.48+age*.85,'#a58dce',.077,.045);
   gfLight([x,y,z+.60],.61,d.tint,.24*(1-age/.49));
  }else if(d.id==='renew'){
   const pulse=(age%1),a=age*3;
   ring(x,y,.37+pulse*.48,d.tint,.032,.039);
   gfLight([x+Math.sin(a)*.31,y+Math.cos(a)*.31,z+.68+pulse*.42],.14,d.tint,.47*(1-pulse*.63));
  }else gfLight([x,y,z+.62],.30,d.tint,.45*(1-cl(age/.55,0,1)));
 }
 function draw(){
  const now=clock();
  for(let i=effects.length-1;i>=0;i--){
   const a=effects[i],d=B.catalog[a.id],age=now-a.start;
   if(now>=a.end){effects.splice(i,1);continue;}
   const follow=!a.over&&['rage','ward','renew'].includes(a.id),who=follow?a.actor:null;
   if(follow&&who?.dead){effects.splice(i,1);continue;}
   if(follow&&who?.netInView===false)continue;
   const status=who?.bless;
   const time=who===hero?globalThis.EmberBlessingUI?.clock():who?.blessTime??now;
   if(follow&&status&&(status.active!==a.id||status.until<=time)&&age>.28){effects.splice(i,1);continue;}
   if(follow&&who&&distBR(who,arenaViewer())>2&&!B.visible(who.bless,time,3))continue;
   const x=who?.x??a.x,y=who?.y??a.y,z=heightAt(x,y);
   if(!inRenderView(x,y,1.2,Math.max(4,a.len||0)))continue;
   if(!a.over&&(a.id==='storm'||a.id==='wave')){
    if(now<a.fire){
     const intensity=cl(age/(a.fire-a.start),0,1),col=intensity>.67?'#fff0c3':d.tint;
     const shape=a.id==='storm'?{shape:'circle',radius:d.radius}:{shape:'capsule',radius:d.width,len:a.len};
     globalThis.EmberWildArt?.warning(a,{...a,tx:a.x,ty:a.y},shape,col,intensity);
    }else if(a.id==='storm'){
     const q=(now-a.fire)/.38;
     if(q>1)continue;
     const n=EmberPresentation.quality.effects>.65?6:4;
     ring(x,y,d.radius,d.tint,.079,.058);
     for(let n0=0;n0<n;n0++){
      const angle=n0*TAU/n+.18,a0=.63+q*1.20;
      const p=[x+Math.sin(angle)*a0,y+Math.cos(angle)*a0,z+1.66*(1-q)];
      const p1=[x+Math.sin(angle+.35)*(a0+.80),y+Math.cos(angle+.35)*(a0+.80),z+.27];
      const p2=[x+Math.sin(angle)*d.radius,y+Math.cos(angle)*d.radius,z+.07];
      segment(p,p1,.035,.033,d.tint);segment(p1,p2,.026,.028,'#d8e9ff');
     }
     gfLight([x,y,z+.43],1.36,d.tint,.61*(1-q));
    }else{
     const v=Math.min((now-a.fire)*d.speed,a.len);
     const q=B.point(a.x,a.y,a.dx,a.dy,v),h=heightAt(q.x,q.y)+.56,side=[a.dy,-a.dx,0],head=[q.x+a.dx*.23,q.y+a.dy*.23,h+.14];
     const from=B.point(q.x,q.y,a.dx,a.dy,-Math.min(v,.68));
     const p=[q.x,q.y,h],tail=[from.x,from.y,h-.10];
     tri(add(p,side,d.width),head,tail,'#9780cf');tri(head,add(p,side,-d.width),tail,'#c0a4ed');
     gfLight(p,.60,d.tint,.57);
    }
   }else burst(a,d,age,x,y,z);
  }
 }
 window.EmberBlessingArt=Object.freeze({icon,gem,draw,take,clear});
})();
