(function swordStudy(){
 'use strict';
 const study=new URLSearchParams(location.search).has('character-stage');
 const lab=window.parent!==window&&new URLSearchParams(location.search).has('sword-stage');
 if(document.currentScript?.defer&&(lab||study))return;
 if(!lab&&!study&&!document.currentScript?.defer)return;
 const weapon=WEAPONS[oneHanded],spec=COMBAT.weapons[oneHanded];
 const rad=Math.PI/180;
 const direction=(yaw,pitch=0)=>[Math.sin(yaw)*Math.cos(pitch),Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch)];
 const ease=x=>{x=cl(x,0,1);return x*x*(3-2*x);};
 const ramp=(t,a,b)=>ease((t-a)/(b-a));
 const options={modern:true,effects:true,target:true,rate:1,loop:true,angle:-118,tilt:34};
 let clip=0,clock=0,playing=true,sequence=[],hits=[],total=0,sampleNow;

 const names=['Corte','Revés','Corte descendente','Estocada Relâmpago','Lâmina Crescente','Aparar e Contra-Atacar'];
 // Seconds, chest turn, hip turn, lean, tilt, hip height, advance, grip azimuth
 // and elevation relative to the torso, reach from shoulder, blade yaw and pitch.
 const guard=[0,-14,-7,6,-3,.745,0,12,-30,.38,3,30];
 const ready=t=>[t,...guard.slice(1)];
 const tracks=[
 [guard,[.07,34,12,4,-9,.70,-.045,65,6,.38,105,46],
 [.115,23,-2,8,-5,.71,.02,52,3,.45,76,33],[.15,-24,-16,14,7,.68,.09,18,-9,.54,-5,0],
 [.22,-54,-23,16,11,.64,.12,-42,-24,.49,-85,-17],[.35,-39,-15,8,5,.72,.065,-29,-18,.37,-63,7],
 [.425,-52,-12,12,9,.67,.05,-41,-20,.44,-91,-18],[.50,-14,10,7,-5,.74,.13,10,0,.54,-12,7],
 [.56,44,21,-4,-12,.77,.09,56,22,.50,84,36],[.67,30,12,-5,-8,.74,.045,49,44,.40,63,64],
 [.77,22,10,-9,-9,.76,0,29,65,.38,28,118],[.84,7,-4,-2,-4,.775,.035,20,61,.48,15,84],
 [.90,-18,-15,19,7,.65,.145,10,0,.55,-6,0],[.966,-29,-17,28,9,.59,.16,-14,-28,.5,-26,-46],
 [1.08,-22,-10,15,5,.66,.11,-10,-26,.39,-26,-23],ready(1.27)],
 [guard,[.065,10,12,1,-5,.65,-.12,62,-38,.32,8,9],[.113,-11,4,9,-3,.69,-.035,26,-17,.41,1,4],
 [.15,-35,-12,19,-4,.65,.11,27,-4,.55,-3,2],[.225,-43,-18,23,-7,.61,.18,35,-2,.555,-4,1],
 [.326,-31,-11,17,-4,.66,.12,43,-18,.36,9,12],[.47,-11,2,8,1,.70,.035,35,-28,.34,18,36],ready(.64)],
 [guard,[.085,44,17,15,-11,.655,-.075,72,-32,.40,113,-24],
 [.153,26,-4,12,-6,.68,-.01,65,-22,.47,84,-15],[.2,-20,-18,8,3,.73,.09,22,1,.54,-9,4],
 [.265,-61,-30,-3,9,.76,.13,-28,26,.49,-103,29],[.37,-45,-18,1,6,.72,.065,-16,28,.42,-72,35],ready(.61)],
 [guard,[.095,-23,-10,3,8,.66,-.06,-22,5,.39,-42,57],[.15,-30,-12,0,12,.63,-.095,-25,13,.41,-53,59],
 [.24,-23,-10,4,6,.68,-.04,-18,10,.38,-46,64],[.55,-22,-9,5,7,.69,-.033,-17,10,.38,-44,61],
 [.662,-43,-17,9,8,.666,.012,-32,11,.45,-85,41],[.75,-10,6,14,-3,.69,.105,5,1,.54,-8,3],
 [.803,36,19,5,-10,.73,.09,47,15,.49,79,22],[.87,23,3,9,-5,.70,.07,42,14,.46,62,17],
 [.915,-26,-15,13,7,.665,.136,14,-9,.55,-14,-3],[.968,-60,-24,18,11,.635,.145,-32,-24,.48,-88,-21],
 [1.017,-43,-10,9,5,.69,.09,-24,-12,.42,-66,-10],[1.075,-16,9,5,-4,.75,.14,14,11,.55,-12,16],
 [1.145,48,24,-5,-12,.76,.09,51,39,.48,72,51],ready(1.39)]];
 // Monotone cubic tangents carry speed through contact and stop at a change of direction.
 function slope(rows,i,j){
  if(i===0||i===rows.length-1)return 0;
  const a=rows[i-1],b=rows[i],c=rows[i+1];
  const u=(b[j]-a[j])/(b[0]-a[0]),v=(c[j]-b[j])/(c[0]-b[0]);
  return u*v>0?2*u*v/(u+v):0;
 }
 const slopes=tracks.map(rows=>rows.map((row,i)=>row.map((_,j)=>slope(rows,i,j))));
 function keyAt(time){
  const keys=tracks[clip],v=slopes[clip];
  let i=0;
  while(i<keys.length-2&&time>keys[i+1][0])i++;
  const a=keys[i],b=keys[i+1],dt=b[0]-a[0],f=cl((time-a[0])/dt,0,1);
  return a.map((value,j)=>value+(b[j]-value)*ease(f)+dt*f*(1-f)*((1-f)*v[i][j]-f*v[i+1][j]));
 }

 function bend(a,b,pole,upper,lower){
  const delta=sub(b,a),u=norm(delta),dist=cl(len(delta),.024,upper+lower-.0001);
  const along=(upper*upper-lower*lower+dist*dist)/(2*dist);
  const h=Math.sqrt(Math.max(0,upper*upper-along*along));
  const across=norm(sub(pole,mul(u,dot(pole,u))));
  return add(add(a,u,along),across,h);
 }

 let female=EmberIdentity.body(cosProfile.body,cosActiveSkin().id)==='f';
 function travel(time){return clip===1?.68*ramp(time,.095,.20):0;}
 function footAt(time,sign){
  const right=sign===1;
  let y=right?.19:-.19,z=.076;
  const steps=clip===1?(right?[[.066,.181,.72,.085],[.41,.63,-.04,.045]]:[[.12,.29,.60,.095],[.44,.64,.08,.055]]):
   clip===0?(right?[[.045,.14,.16,.06],[.74,.888,.14,.07],[1.04,1.26,-.3,.09]]:[[.36,.49,.15,.065],[.975,1.16,-.15,.07]]):
   clip===2?(right?[[.10,.191,.2,.075],[.4,.60,-.2,.08]]:[]):
   right?[[.59,.73,.20,.065],[1.19,1.38,-.20,.07]]:[[.85,1.05,.13,.06],[1.13,1.32,-.13,.07]];
  for(const [a,b,dist,height] of steps){const f=ramp(time,a,b);y+=dist*f;z+=Math.sin(Math.PI*f)*height;}
  return {p:[sign*.224,y-travel(time),z],toe:direction(sign*.18)};
 }
 function solve(time){
  const [,chest,hips,pitch,bank,z,y,reachYaw,reachPitch,reach,yaw,elev]=keyAt(time);
  const x=-.0015*hips;
  const ahead=direction(chest*rad),flatSide=direction(chest*rad+Math.PI/2);
  const forward=direction(chest*rad,-pitch*rad);
  const side=add(mul(flatSide,Math.cos(bank*rad)),cross(flatSide,forward),Math.sin(bank*rad));
  const up=cross(side,forward),hipSide=direction(hips*rad+Math.PI/2);
  const feet=[footAt(time,1),footAt(time,-1)];
  let hz=z;
  const sockets=feet.map(({p},i)=>{
   const socket=add([x,y,0],hipSide,i?-.17:.17);
   const d2=(socket[0]-p[0])**2+(socket[1]-p[1])**2;
   hz=Math.min(hz,p[2]+Math.sqrt(Math.max(.01,.753**2-d2)));
   return socket;
  });
  const legs=feet.map(({p,toe},i)=>{
   const ankle=add(p,Z,-hz);
   const knee=bend(sockets[i],ankle,add(toe,hipSide,i?-.24:.24),.40,.36);
   return [sockets[i],knee,ankle,add(ankle,toe,.17)];
  });

  const blade=direction(yaw*rad,elev*rad);
  const base=[x,y,hz],mid=add(base,up,.47);
  const shoulders=[1,-1].map(sign=>add(mid,side,sign*(female?.29:.34)));
  const right=add(shoulders[0],direction((chest+reachYaw)*rad,reachPitch*rad),reach);
  const balance=cl((reach-.32)/.235,0,1);
  const left=add(shoulders[1],direction((chest-50-74*balance)*rad,(-33+13*balance)*rad),.29+.16*balance);
  const arms=[right,left].map((hand,i)=>{
   const sh=shoulders[i],pole=add(add(mul(side,i?-1:1),up,-.92),ahead,-.19);
   const elbow=bend(sh,hand,pole,.29,.27);
   return [norm(sub(elbow,sh)),norm(sub(hand,elbow))];
  });
  const origin=[0,travel(time),0],R=add(right,origin);
  return {g:{hips:[x,y,0],hz,side,forward,up,legs,arms,blade,w:1,prog:0},
   origin,point:d=>add(R,blade,d)};
 }
 if(study){
  window.characterSwordPose=(actionIndex,time,body)=>{
   clip=actionIndex;female=body==='f';
   return solve(time);
  };
  return;
 }
 const bladeEnd=.96+weapon.tier*.04;
 const ribbons=[];
 function face(a,b,c,col,alpha){if(alpha>.01)ribbons.push({points:[worldPoint(a),worldPoint(b),worldPoint(c)],col,alpha});}
 function strip(a,b,c,d,col,alpha){face(a,b,c,col,alpha);face(a,c,d,col,alpha);}
 const silver=[.76,.94,1],blue=[.21,.61,.94],gold=[1,.68,.28];
 const windows=[[[.102,.203],[.433,.568],[.826,.964]],[[.101,.233]],[[.131,.28]],[[.674,.800],[.859,.969],[1.02,1.149]]];
 let cache=new Map(),worldPoint=p=>p;
 function bladePath(time){
  const s=time===clock?sampleNow:solve(time);
  return [s.point(bladeEnd*.54),s.point(bladeEnd*.92),s.point(bladeEnd)];
 }
 function trail(){
  const life=clip===1?.058:.088;
  for(const [a,b] of windows[clip]){
   let prev=null;
   for(let k=0;k<=12;k++){
    const t=clock-life+k*life/12;
    if(t<a||t>b)continue;
    const p=k===12?bladePath(t):cache.get(Math.round(t*180));
    if(!p)continue;
    if(prev){
     const fade=(k/12)**1.6*ramp(t,a,a+.025);
     strip(prev[0],prev[1],p[1],p[0],clip===3?gold:blue,.38*fade);
     strip(prev[1],prev[2],p[2],p[1],silver,.83*fade);
    }
    prev=p;
   }
  }
 }
 function splinters(point,age,col){
  const fade=1-age/.19;
  if(age<.075){
   const size=.19*(1-age/.075);
   for(const axis of [Z,X]){
    const width=mul(axis===Z?X:Z,size*.15);
    strip(add(point,axis,size),add(point,width),add(point,axis,-size),sub(point,width),silver,.8*fade);
   }
  }
  for(let i=0;i<7;i++){
   const axis=direction(i*2.4,.2+.65*Math.sin(i*1.7));
   const end=add(point,axis,.40*(1-fade*fade)),tail=add(end,axis,-.16*fade);
   const wide=mul(norm(cross(axis,Z)),.027*fade);
   face(add(tail,wide),end,sub(tail,wide),col,fade);
  }
 }
 function shadow(x,y,a,b){
  const center=[x,y,.003];
  for(let i=0;i<14;i++){
   const pt=j=>[x+a*Math.cos(j*TAU/14),y+b*Math.sin(j*TAU/14),.003];
   tri(center,pt(i),pt(i+1),'#23212c');
  }
 }
 function dummy(y,recoil,sign){
  const tilt=sign*.35*recoil;
  const up=[0,Math.sin(tilt),Math.cos(tilt)],front=cross(up,X);
  const basis=[X,front,up],base=[0,y,0],p=z=>add(base,up,z);
  shadow(0,y,.38,.30);
  box([0,y,.085],[.54,.43,.17],'#5b4840');
  box(p(.78),[.15,.15,1.49],'#98613a',basis);
  box(p(1.1),[.81,.13,.13],'#ba8350',basis);
  box(p(.99),[.43,.32,.63],recoil>.65?'#fdd494':'#93633d',basis);
  for(const z of [.73,1.22,1.49])box(p(z),[z>1.35?.29:.46,.35,.067],'#423841',basis);
  box(p(1.48),[.265,.279,.28],'#c29360',basis);
  const diamond=[norm(add(X,up)),front,norm(sub(up,X))];
  for(const side of [-1,1]){
   box(add(p(.976),front,.17*side),[.26,.025,.26],'#77352b',diamond);
   box(add(p(.976),front,.189*side),[.133,.023,.133],'#ffcf83',diamond);
  }
 }


 if(lab){
 const originalPose=pose,originalWeaponVfx=gfWeapon;
 pose=function(npc){return options.modern&&!npc?sampleNow.g:originalPose(npc)};
 gfWeapon=function(...args){if(!options.modern&&options.effects)originalWeaponVfx(...args)};
 }
 const glBeams=appendLootBeams,canvasBeams=paintLootBeams;
 appendLootBeams=function(vertex,right){
  glBeams(vertex,right);
  for(const f of ribbons)for(const p of f.points)vertex(p,0,0,f.col,f.alpha);
 };
 paintLootBeams=function(project){
  canvasBeams(project);
  // Use the software renderer's existing depth buffer. Sample inside small
  // facets so a trail behind the actor fades at the silhouette without readback.
  const visibility=([x,y,z])=>{
   if(!depthPix||x<0||y<0||x>=cv.width||y>=cv.height)return 1;
   return ramp(z-depthPix[Math.floor(y)*cv.width+Math.floor(x)],-.095,.012);
  };
  ig.save();
  for(const f of ribbons){
   const p=f.points.map(v=>proj(...v));
   const center=mul(add(add(p[0],p[1]),p[2]),1/3);
   const coverage=(visibility(center)+visibility(mix(center,p[0],.69))+
    visibility(mix(center,p[1],.69))+visibility(mix(center,p[2],.69)))*.25;
   if(!coverage)continue;
   ig.fillStyle='rgb('+f.col.map(v=>Math.round(v*255)).join(',')+')';
   ig.globalAlpha=f.alpha*coverage;ig.beginPath();
   for(const [x,y] of p)ig.lineTo(x,y);
   ig.closePath();ig.fill();
  }
  ig.restore();
 };

 const targetY=()=>[1.42,1.95,2.85,1.42][clip];
 function crescent(age,worldOrigin){
  // A detached, traveling blade. Its inner lip meets the hand at release.
  const release=solve(.2).point(bladeEnd*.69);
  const distance=age*spec.skills[1].speed;
  const origin=worldOrigin||add(release,Y,distance);
  let prev=null;
  for(let i=-8;i<=8;i++){
   const u=i/8,curve=1-u*u,width=.225*curve;
   const p=add(origin,[u*.71,.27*curve,u*.26]);
   const inner=add(p,Y,-width),ridge=add(p,Y,-width*.21);
   if(prev){
    strip(prev.inner,prev.ridge,ridge,inner,blue,.67);
    strip(prev.ridge,prev.p,p,ridge,silver,.94);
   }
   prev={inner,ridge,p};
  }
 }
 if(!lab){
  const histories=new WeakMap(),paths=new Map(),starts=[0,.35,.70],ends=[.35,.70,1.27];
  function gamePose(base,rig){
   if(!['match','spectate','warmup'].includes(phaseBR)&&!globalThis.EmberOnline?.practice)return base;
   const a=rig.action,actor=rig.actor;
   let state;
   if(a){
    const kind=a.combo?0:({thrust:1,shot:2,parry:3})[a.skill?.shape];
    if(kind==null){histories.delete(actor);return base;}
    if(kind===3&&a.time>=a.release+.60&&!(a.counter?.triggered||a.countered)){
     histories.delete(actor);
     return humanoidPose(actor,WEAPONS[oneHanded],null);
    }
    const index=a.index||0,time=a.time+(kind===0?starts[index]:0);
    state={kind,time,body:rig.body,last:gfClock,end:kind===0?ends[index]:tracks[kind].at(-1)[0]};
    histories.set(actor,state);
   }else{
    const old=histories.get(actor);
    if(!old)return base;
    const time=old.time+gfClock-old.last;
    if(time>=old.end||time<old.time){histories.delete(actor);return base;}
    state={...old,time};
   }
   clip=state.kind;female=state.body==='f';
   const sample=solve(state.time);
   // The pose is actor-local. The game already supplies the root displacement.
   sample.g.sword={...state,sample};
   const fade=ramp(state.time,state.end-.13,state.end);
   if(fade){
    const g=sample.g;
    for(const key of ['side','up','forward','blade'])g[key]=norm(mix(g[key],base[key],fade));
    for(let i=0;i<2;i++){
     g.arms[i]=g.arms[i].map((p,j)=>norm(mix(p,base.arms[i][j],fade)));
     g.legs[i]=g.legs[i].map((p,j)=>mix(p,base.legs[i][j],fade));
    }
    g.hips=mul(g.hips,1-fade);g.hz=g.hz+(base.hz-g.hz)*fade;
   }
   return sample.g;
  }
  function blade(state,ang,origin){
   clip=state.kind;female=state.body==='f';sampleNow=state.sample;clock=state.time;
   if(!windows[clip].some(([a,b])=>clock>=a&&clock<b+.09)||ribbons.length>230)return;
   const key=clip*2+Number(female);
   if(!paths.has(key)){
    const path=new Map();
    for(const [a,b] of windows[clip])for(let k=Math.floor(a*180);k<=Math.ceil(b*180);k++)path.set(k,bladePath(k/180));
    paths.set(key,path);
   }
   cache=paths.get(key);
   worldPoint=p=>add(origin,transform(ang,sub(p,sampleNow.origin)));
   trail();worldPoint=p=>p;
  }
  function projectile(e){
   if(ribbons.length>240)return;
   const z=heightAt(e.x,e.y)+1.10,angle=Math.atan2(e.dx,e.dy);
   worldPoint=p=>add([e.x,e.y,z],transform(angle,p));
   crescent(0,[0,0,0]);worldPoint=p=>p;
  }
  function impact(f){
   const style=f.attackStyle;
   if(style!=='basic'&&style!=='parry')return false;
   if(f.age>=.19||ribbons.length>240)return true;
   const angle=f.angle||0,d=Math.min(1.44,f.r||1.44);
   splinters([f.x+Math.sin(angle)*d,f.y+Math.cos(angle)*d,heightAt(f.x,f.y)+1.14],f.age,style==='parry'?gold:silver);
   return true;
  }
  window.EmberSword={pose:gamePose,blade,projectile,impact,begin(){ribbons.length=0;}};
  return;
 }
 drawCombat=function(){
  ribbons.length=0;shadow(0,hero.y,.36,.28);
  const row=active(),a=row.a;
  if(clip&&clock+1e-7<a.release)drawArenaIntent(hero,a);
  if(options.effects&&options.modern)trail();
  // A brief glancing contact makes the held guard readable in the rehearsal.
  if(clip===3&&options.modern&&options.effects&&options.target){
   const contact=.31,point=solve(contact).point(bladeEnd*.56);
   if(clock>=contact-.085&&clock<contact){
    const f=ramp(clock,contact-.085,contact);
    const head=add(point,[.33,.54,.23],1-f),tail=add(head,[.20,.29,.14]);
    face(head,add(tail,X,.021),add(tail,X,-.021),gold,.78*f);
   }else if(clock>=contact&&clock<contact+.19){
    splinters(point,clock-contact,silver);
   }
  }
  if(clip===2&&clock>=.2&&clock<.2+9/15&&options.effects){
   if(options.modern)crescent(clock-.2);
   else drawArenaShot({...row.plans[0],x:0,y:(clock-.2)*15});
  }
  let recoil=0;
  hits.forEach((hit,i)=>{
   const age=clock-hit;
   if(age<0||age>=.19)return;
   recoil=Math.max(recoil,Math.sin(Math.PI*age/.19)*(1-age/.19));
   if(!options.effects)return;
   if(options.modern){
    const tip=solve(hit).point(bladeEnd*.90);
    splinters(clip===2?[0,targetY(),1.2]:tip,age,clip===3?gold:silver);
   }else if(clip!==2){
    const plan=sequence[clip===0?i:0].plans[clip===3?i:0];
    drawArenaBurst({age,duration:.25,attackStyle:plan.style,shape:plan.type,tint:plan.tint,
     x:0,y:0,r:plan.range||plan.radius,arc:plan.arc,angle:plan.angle,wid:oneHanded,strikeIndex:i});
   }
  });
  if(options.target)dummy(targetY(),recoil,1);
 };
 const active=()=>sequence.find(row=>clock<row.end)||sequence.at(-1);
 function select(index){
  clip=index;sequence=[];hits=[];
  const target=[0,1.67];
  let start=0;
  for(let j=0;j<(clip===0?3:1);j++){
   let a;
   if(clip===0)a=arenaBasicAction(hero,weapon,target,spec.moves,j);
   else{
    const skill=spec.skills[clip-1];
    const [release,dur]=EmberNet.castTicks(skill).map(n=>n*EmberNet.STEP);
    a={kind:'ability',skill,angle:0,release,dur,target,index:0};
   }
   const plans=EmberNet.attackPackets(spec,a.skill,{angle:0,dx:0,dy:1,index:j,tx:0,ty:target[1]},
    {x:0,y:0},{path:(_x,_y,_dx,_dy,length)=>length},newSkillColors);
   for(const p of plans)hits.push(Math.round((start+a.release+p.delay)*1000)/1000);
   sequence.push({a,start,end:start+a.dur,plans});
   start+=a.dur;
  }
  total=tracks[clip].at(-1)[0]+.205;
  clock=-1; // Do not reuse the previous clip's pose when sampling a new path.
  if(clip===2){
   const releasePoint=solve(.2).point(bladeEnd*.69);
   hits=[.2+(targetY()-releasePoint[1]-.27)/spec.skills[1].speed];
  }
  cache.clear();
  for(const [a,b] of windows[clip])for(let k=Math.floor(a*180);k<=Math.ceil(b*180);k++)
   cache.set(k,bladePath(k/180));
  restart();
 }
 function update(){
  if(!sequence.length)return;
  const row=active(),a=row.a;
  t=gfClock=clock;
  a.time=clock-row.start;a.fired=a.time>=a.release;
  sampleNow=solve(clock);

  hero.y=travel(clock);hero.hop=0;
  action=a.time<=a.dur?a:null;
  camAngle=camGoal=options.angle*rad;
  camTilt=tiltGoal=Math.tan(options.tilt*rad);
  span=zoomGoal=Math.max(clip===2?4.34:3.56,(clip===3?4.74:4.22)*cv.height/Math.max(1,cv.width));
  dirty=true;
 }
 function restart(){
  gfTrails.clear();clock=0;update();
 }
 function seek(time){
  const frame=Math.round(time*60);
  playing=false;gfTrails.clear();
  clock=cl(Math.abs(time*60-frame)<1e-6?frame/60:time,0,total);update();
 }
 function read(){
  const row=active();
  const title=names[clip===0?sequence.indexOf(row):clip+2];
  return {time:clock,total,hits,playing,phase:title+' · '+(hits.some(h=>clock>=h&&clock-h<.065)?'Contato':
   clock>hits.at(-1)?'Recuperação':clip===2&&clock>.2?'Projétil':clip===3&&clock<.68?'Guarda':
   row&&clock>row.start+row.a.release?'Recuperação':'Preparação')};
 }
 phaseBR='greatsword-stage';paused=true;heroOut=false;
 document.body.classList.remove('lobby-menu');
 for(const id of ['eclipseLobby','overlay','deviceSettingsBtn','mobileControls','freeWait','freeWaitFooter','brEnd','mapModal']){
  const element=$(id);if(element)element.hidden=true;
 }
 heightAt=()=>0;
 hero.x=hero.y=hero.a=hero.blend=hero.run=hero.hop=0;
 equipItem({kind:'weapon',id:oneHanded,rank:0});
 wid=oneHanded;weaponVisible=true;sheathed=false;
 meteorCameraCenter=()=>[0,clip===2?1.15:clip===1?.78:.50,1.03];
 select(0);
 let lastTime=performance.now();
 function tick(now){
  requestAnimationFrame(tick);
  const dt=cl((now-lastTime)/1000,0,.1);
  lastTime=now;
  if(!playing)return;
  clock+=dt*options.rate;
  if(clock>=total){
   if(options.loop){clock%=total;gfTrails.clear();}
   else{clock=total;playing=false;}
  }
  update();
 }
 window.SwordLab={read,select,seek,restart,
  toggle(){if(clock>=total)restart();playing=!playing;},
  frame(direction){seek(clock+direction/60);},
  configure(changes){Object.assign(options,changes);gfTrails.clear();update();}
 };
 requestAnimationFrame(tick);
})();
