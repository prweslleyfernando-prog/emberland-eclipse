(function weaponMasterArt(){
 'use strict';
 const models=window.MasterPoses;
 const radians=Math.PI/180,unit=(yaw,pitch=0)=>[Math.sin(yaw*radians)*Math.cos(pitch*radians),
  Math.cos(yaw*radians)*Math.cos(pitch*radians),Math.sin(pitch*radians)];
 const ramp=(x,a,b)=>smooth(cl((x-a)/(b-a),0,1)),q=t=>Math.round(t*1000)/1000;
 const bladeLength={30:1.32,33:.55,40:.66,41:1.04,36:.99,42:1.23,35:.60};

 // From the Axe lab: monotone tangents, independent shoulder frame and two-bone joints.
 function compile(keys){
  const slopes=keys.map((row,i)=>row.map((_,j)=>{
   if(i===0||i===keys.length-1)return 0;
   const a=keys[i-1],b=keys[i+1],u=(row[j]-a[j])/(row[0]-a[0]),v=(b[j]-row[j])/(b[0]-row[0]);
   return u*v>0?2*u*v/(u+v):0;
  }));
  return p=>{
   let i=0;while(i<keys.length-2&&p>keys[i+1][0])i++;
   const a=keys[i],b=keys[i+1],span=b[0]-a[0],f=cl((p-a[0])/span,0,1);
   return a.map((x,j)=>x+(b[j]-x)*smooth(f)+span*f*(1-f)*((1-f)*slopes[i][j]-f*slopes[i+1][j]));
  };
 }
 function joint(a,b,pole,upper,lower){
  const delta=sub(b,a),axis=norm(delta),d=cl(len(delta),.027,upper+lower-.0001);
  const l=(upper*upper-lower*lower+d*d)/(2*d);
  const elbow=add(add(a,axis,l),norm(sub(pole,mul(axis,dot(pole,axis)))),Math.sqrt(Math.max(0,upper*upper-l*l)));
  return [elbow,add(a,axis,d)];
 }
 function trackCurve(m,track){
   const last=[1,...m.guard.slice(1)];
   if(track.guardEnd)for(const j of [1,2,10])last[j]+=track.guardEnd;
   const complete=key=>Array.from({length:17},(_,j)=>key[j]??m.guard[j]??[,-.30,.22,.31,0,15][j-11]??0);
   return compile([m.guard,...track.rows,last].map(complete));
 }
 function evaluate(id,female,r,age,root,worldTravel=0){
  const m=models[id];
  const p=age<=r.contact?.55*cl(age/Math.max(.001,r.contact),0,1):.55+.45*cl((age-r.contact)/Math.max(.001,r.end-r.start-r.contact),0,1);
  const [,chest,hipTurn,lean,bank,hipZ,advance,gripX,gripY,gripZ,yaw,pitch,lx,ly,lz,lyaw,lpitch]=r.curve(p);
  const fore=unit(chest,-lean),flat=unit(chest+90),tilt=bank*radians;
  const side=add(mul(flat,Math.cos(tilt)),cross(flat,fore),Math.sin(tilt)),up=cross(side,fore);
  const hip=[-.0013*Math.sin(chest*radians)*Math.abs(cl(chest,-90,90)),advance,hipZ];
  const hs=unit(hipTurn+90),shoulderWidth=female?.29:.34,d=unit(yaw,pitch);
  const local=(x,y,z)=>add(add(add(hip,side,x),fore,y),up,z);
  const shoulders=[local(shoulderWidth,0,.47),local(-shoulderWidth,0,.47)];
  let mid=local(gripX,gripY,gripZ),hands;
  if(m.grip){
   // Fit both ends of the same rigid grip before solving the elbows.
   const spacing=m.grip/2,clearance=.19+Math.max(0,dot(fore,d))*(id===42?.38:.18);
   for(let it=0;it<12;it++){
    const depth=dot(sub(mid,hip),fore);if(depth<clearance)mid=add(mid,fore,clearance-depth);
    for(let k=0;k<2;k++){
     const anchor=add(shoulders[k],d,k?spacing:-spacing),delta=sub(mid,anchor);
     if(len(delta)>.55)mid=add(anchor,norm(delta),.55);
    }
   }
   hands=[add(mid,d,spacing),add(mid,d,-spacing)];
  }else hands=[mid,local(lx,ly,lz)];
  const rightDir=d,leftDir=unit(lyaw,lpitch);
  const arms=hands.map((hand,i)=>{
   const a=shoulders[i],pole=add(mul(side,i?-1:1),up,-.86);
   const [elbow,end]=joint(a,hand,pole,.29,.27);hands[i]=end;
   return [norm(sub(elbow,a)),norm(sub(end,elbow))];
  });
  let height=hipZ;
  const feet=[1,-1].map(sign=>{
   let x=sign*.22,y=sign>0?-.15:.17,z=.077,turn=sign*12;
   const steps=(r.track.feet||[]).filter(([which])=>which===sign);
   for(const [,a,b,dist,lift,lateral=0] of steps){
    const f=ramp(p,a,b);y+=dist*f;x+=lateral*f;z+=lift*Math.sin(Math.PI*f);
   }
   if(r.track.footYaw&&steps.length){
    const swivel=steps.reduce((sum,[,a,b])=>sum+360/steps.length*ramp(p,a,b),0);
    [x,y]=transform(swivel*radians,[x,y,0]);turn+=swivel;
   }
   // Project fixed floor contacts relative to the dash. The airborne foot can travel with the root.
   if(r.track.advance){const plant=sign<0?ramp(p,.28,.53):ramp(p,.38,.61);y+=worldTravel*(plant-1);}
   const socket=add([hip[0],hip[1],0],hs,sign*.17),gap=(socket[0]-x)**2+(socket[1]-y)**2;
   height=Math.min(height,z+Math.sqrt(Math.max(.02,.752**2-gap)));
   return {socket,foot:[x,y,z],turn};
  });
  const legs=feet.map(({socket,foot,turn},i)=>{
   const ankle=add(foot,Z,-height),toe=unit(turn);
   const [knee,end]=joint(socket,ankle,add(toe,hs,i?-.18:.18),.4,.36);
   return [socket,knee,end,add(end,toe,.17)];
  });
  const deltaZ=height-hipZ;
  const toWorld=v=>add(add(v,Z,deltaZ),root);
  const g={hips:hip,hz:height,side,forward:fore,up,legs,arms,blade:rightDir,w:1,prog:p};
  const hand=toWorld(hands[0]),off=toWorld(hands[1]);
  const scytheCandidate=norm(sub(fore,mul(rightDir,dot(fore,rightDir))));
  const scytheSide=len(scytheCandidate)>.10?scytheCandidate:norm(sub(side,mul(rightDir,dot(side,rightDir))));
  const tip=id===42?add(add(hand,rightDir,.57),scytheSide,1.17):add(hand,rightDir,bladeLength[id]||.78);
  const edge=id===42?add(add(hand,rightDir,1.055),scytheSide,.54):mix(hand,tip,id===40?.76:.53);
  return {g,root,tip,edge,hand,off,leftDir,r,p,age,toWorld};
 }

 function trailLine(ctx,s,now,lookup){
  const {id,face}=ctx;
  const ribbon=(a,b,c,d,col,alpha)=>{face(a,b,c,col,alpha);face(a,c,d,col,alpha);};
  if(!s.r.track.trail&&![30,33,40,42].includes(id))return;
  if(s.r.track.trail===false)return;
  const model=models[id],light=color(model.edge),dark=color(model.color);
  const life=id===30?.115:id===42?.14:id===33?.074:.075;
  const limit=s.r.track.spin?[.49,.96]:s.r.track.trail||[.445,.72];
  for(let blade=0;blade<(id===33?2:1);blade++){
   let previous;
   for(let i=0;i<=12;i++){
    const t=now-life+i*life/12;
    if(t<s.r.start)continue;
    const old=i===12?s:lookup(t);
    if(!old||old.r!==s.r||old.p<limit[0]||old.p>limit[1])continue;
    const tip=blade?add(old.off,old.leftDir,.60):old.tip;
    const edge=blade?add(old.off,old.leftDir,.32):old.edge;
    if(previous){
     const fade=(i/12)**1.7;
     const bevel=mix(edge,tip,.84);
     ribbon(previous.edge,previous.bevel,bevel,edge,dark,.48*fade);
     ribbon(previous.bevel,previous.tip,tip,bevel,light,.92*fade);
    }
    previous={edge,tip,bevel:mix(edge,tip,.84)};
   }
  }
 }
 function shards(face,center,axis,age,col){
  const life=1-age/.23;if(life<=0)return;
  for(let i=0;i<7;i++){
   const lance=norm(add(unit(39+i*137,11+i%4*17),axis,.66));
   const end=add(center,lance,(.17+.11*i)*(1-life**3));
   const start=add(end,lance,-(.08+.023*i)*life),wing=mul(norm(cross(lance,Z)),.022*life);
   face(add(start,wing),end,sub(start,wing),col,life**1.5*.94);
  }
  if(age<.075){
   const size=.23*(1-age/.075);
   const inv=add(center,axis,-size);
   face(add(center,axis,size),add(center,Z,.07),inv,col,life);
   face(add(center,axis,size),inv,add(center,Z,-.07),col,life);
  }
 }
 function bow(w,L,sample,rotate){
   const aim=rotate(unit(0,sample.r.track.bowPitch||0)),side=rotate(X),axis=norm(cross(side,aim));
   const nocked=!sample.r.track.noDraw&&sample.age>=0&&sample.age<sample.r.a.release;
   const nock=nocked?sample.hand:add(L,aim,-.16);
   const tension=nocked?cl(dot(sub(L,nock),aim),.12,.72):.16;
   const points=[add(add(L,axis,-.55+tension*.07),aim,-.145-tension*.20),add(add(L,axis,-.31),aim,.033),L,
    add(add(L,axis,.31),aim,.033),add(add(L,axis,.55-tension*.07),aim,-.145-tension*.20)];
   for(let i=1;i<points.length;i++)segment(points[i-1],points[i],.064,.060,w.color,side);
   segment(points[0],nock,.012,.012,'#e4d6b5',side);segment(nock,points[4],.012,.012,'#e4d6b5',side);
   if(nocked){
    const head=add(L,aim,.28),shaft=norm(sub(head,nock));
    segment(nock,head,.027,.026,'#bc9362',side);
    tip(head,add(head,shaft,.13),.041,'#dfd8be');
   }
   return nocked?add(L,aim,.41):null;
 }
 function projectile(ctx,p,track,hand,powered){
  const {id,face,ribbon,line,point}=ctx,m=models[id],c=color(m.edge),shade=color(m.color);
  const mode=track?.projectile||m.projectile;
  if(mode==='chain'){
   const a=hand||add(p,Y,-1.3);
   for(let i=0;i<7;i++){
    const t=i/7,u=(i+1)/7,k=mix(a,p,t),j=mix(a,p,u),h=mix(k,j,.5);
    h[2]+=.07*Math.sin(t*Math.PI);
    if(i%2)h[0]+=.055;
    ribbon(k,add(h,Z,.026),j,add(h,Z,-.026),i%2?shade:c,.91);
   }
   point(add(p,Y,-.15),add(p,Y,.08),.080,m.edge);
  }else if(mode==='reap'){
   let prev;
   for(let i=0;i<=9;i++){
    const x=(i-4.5)*.145,curve=1-(x/.66)**2;
    const tip=add(p,[x,.30*curve,.24*x]),back=add(tip,Y,-curve*.24);
    if(prev)ribbon(prev[0],prev[1],tip,back,c,.81);
    if(prev)ribbon(add(prev[0],Y,-.11),prev[0],back,add(back,Y,-.11),shade,.34);
    prev=[back,tip];
   }
  }else if(mode==='arrow'){
   const tail=add(p,Y,-.76);
   line(tail,p,.027,.026,'#946642',X);point(p,add(p,Y,.20),.058,m.edge);
   for(const axis of [X,Z]){
    face(tail,add(add(tail,Y,.20),axis,.075),add(tail,Y,.24),c,.84);
    if(powered)face(add(p,axis,.039),add(p,Y,-1.22),add(p,axis,-.039),c,.56);
   }
  }else{
   const size=mode==='flame'?.125:.077,q=add(p,Y,.17),tail=add(p,Y,mode==='flame'?-.61:-.47);
   for(const u of [X,Z]){
    ribbon(q,add(p,u,size),tail,add(p,u,-size),shade,.84);
    face(q,add(p,u,size*.53),add(p,u,-size*.53),c,.95);
   }
  }
 }
 function impact(ctx,event,age,hand,off,target){
  if(age<0||age>.29)return;
  const {id,face,line,point}=ctx,m=models[id],{plan,position}=event;
  const [tx,ty]=position,c=color(m.edge),axis=unit(event.rad);
  const center=[tx,ty,plan.type==='area'||plan.type==='trap'?.12:.97];
  shards(face,center,axis,age,c);
  if(plan.style==='eclipseBurst'){
   const fade=1-age/.29,dark=color(m.color);
   for(let i=0;i<8;i++){
    const dir=unit(i*137,0),side=norm(cross(dir,Z)),length=(.51+.14*(i%4))*ramp(age,-.01,.18);
    const a=add(center,dir,length*.33),b=add(add(center,dir,length),Z,.64*fade);
    face(add(a,side,.11),b,add(a,side,-.11),dark,fade*.8);
    face(add(b,Z,-.08),add(add(a,Z,.095),side,.027),b,c,fade*.69);
   }
  }
  if(plan.style==='arcaneNova'){
   const width=1-age/.29,travel=ramp(age,-.015,.24),dark=color(m.color);
   for(let i=0;i<6;i++){
    const out=unit(i*60+15),side=cross(out,Z);
    const p=add(add([0,0,.22],out,.21+2.5*travel),Z,.15*Math.sin(Math.PI*travel));
    const back=add(p,out,-.43*width);
    face(add(back,side,.34*width),add(p,Z,.32*width),add(back,side,-.34*width),dark,.80*width);
    face(add(back,side,-.19*width),add(p,Z,.32*width),add(p,out,.12*width),c,.66*width);
   }
  }
  if(plan.style==='reapingCut'&&age<.27){
   const fade=1-age/.27,f=ramp(age,0,.27);
   const p=mix(center,add(hand||[0,0,1],Z,.24),f),a=add(p,X,.084*fade);
   face(a,add(p,Z,.22*fade),add(p,X,-.084*fade),color('#95d8aa'),fade*.75);
  }
  if(plan.style==='chainPull'&&age<.2){
   let prev=off||[0,0,1];const tip=1-ramp(age,.01,.19);
   for(let i=1;i<=9;i++){
    const f=i/9;
    const p=mix(off||[0,0,1],target||[0,ty,.99],f);
    p[0]+=Math.sin(i*2.13)*.09*tip;p[2]+=.12*Math.sin(f*Math.PI);
    line(prev,p,.051,.033,m.edge,X);prev=p;
   }
  }
  if(plan.type==='area'||plan.type==='trap'){
   const style=plan.style;
   if(style==='meteor'||style==='quake'||style==='ice')for(let i=0;i<5;i++){
    const outward=unit(i*137+plan.index*43,-3);
    const spread=(.29+.25*i)*ramp(age,0,.23),p=add(center,outward,spread);
    const height=(style==='ice'?.48:.22)*(1-age/.29);
    if(height>0)point(p,add(add(p,outward,.08),Z,height),.065,m.edge);
   }
  }
 }
 function persistent(ctx,sample,events,time){
  const {id,face,ribbon,line,point,cuboid}=ctx;
  const r=sample.r,age=sample.age-r.a.release,s=r.a.skill;
  const c=color(models[id].edge),dark=color(models[id].color);
  if((id===41||id===36)&&sample.age>=0&&age<0){
   const f=ramp(sample.age,0,r.a.release);
   for(let i=0;i<5;i++){
    const anchor=add(sample.tip,unit(72*i+sample.age*(id===41?760:310)),.05+f*.14);
    const h=(id===41?.18:.105)*f;
    face(add(anchor,X,-h*.27),add(anchor,Z,h),add(anchor,X,h*.27),i%2?dark:c,f*.78);
   }
  }
  if(s?.shape==='veil'&&age>=0&&age<.58){
   const f=1-age/.58;
   for(let i=0;i<6;i++){
    const p=add([0,sample.root[1],.18+i*.19],unit(i*61+age*185),.26+.29*age);
    face(add(p,Z,.22),add(p,X,.14),add(p,Y,-.26),dark,f*.54);
   }
  }
  if(s?.style==='shieldBash'&&age<0&&age>-.068)
   shards(face,add(sample.off,Y,.18),unit(170),age+.068,color('#a9d8f1'));
  if(s?.shape==='backtrap'&&events.length&&age>=0&&time<events[0].when+.11){
   const p=[events[0].position[0],events[0].position[1],.065],open=1-ramp(time,events[0].when,events[0].when+.11);
   cuboid(p,[.39,.32,.08],'#60514b');
   for(const sign of [-1,1])for(let i=-1;i<=1;i++){
    const tooth=add(p,[sign*.14,.105*i,.016]);
    point(tooth,add(tooth,[-sign*.03,0,open*.11]),.055,'#bacc8e');
   }
  }
  if(s?.style==='beam'&&age>=0){
   for(const e of events){
    const d=time-e.fire;if(e.r!==r||d<0||d>.10)continue;
    const start=sample.tip,end=[0,e.length??Math.min(8,e.position[1]+1.1),1.15],width=.066*(1-d/.10);
    for(const dim of [X,Z])ribbon(add(start,dim,width),add(start,dim,-width),add(end,dim,-.013),add(end,dim,.013),c,.85*(1-d/.10));
   }
  }
  if(s?.style==='ice')for(const e of events){
   const frozen=time-e.when;
   if(frozen<0||frozen>=s.freeze)continue;
   const [x,y]=e.position;
   const form=ramp(frozen,-.01,.09),fade=1-ramp(frozen,s.freeze-.17,s.freeze);
   for(let i=0;i<5;i++){
    const out=unit(i*72+12),side=cross(out,Z);
    const p=add([x,y,.08],out,.36+.12*(i%2)),top=add(add(p,Z,(.53+.19*(i%3))*form*fade),out,-.13);
    face(add(p,side,-.11),top,add(p,side,.11),dark,.73*fade);
    face(add(p,side,.11),top,add(p,out,.16),c,.58*fade);
   }
  }
  if(s?.style==='flameStream'&&age>=0){
   for(const e of events){
    const d=time-e.fire;
    if(e.r!==r||d<0||d>.22)continue;
    const f=cl(d/.22,0,1),tail=sample.tip;
    for(let i=-2;i<=2;i++){
     const edge=[i*.32*(.25+f),(e.length??3.7)*(.46+.54*f),.48+.16*Math.cos(i+f*4)];
     const start=mix(tail,edge,f*.56);
     const mid=mix(start,edge,.64),flame=add(mid,Z,.21*(1-f));
     ribbon(start,add(mid,X,-.21),edge,flame,i%2?c:dark,(1-f)*.86);
    }
   }
  }
  if(s?.style==='tornado'&&events.length&&time>events[0].fire-.14&&time<events.at(-1).when+.31){
   const center=[...events[0].position,0],alpha=Math.min(ramp(time,events[0].fire-.14,events[0].fire+.10),1-ramp(time,events.at(-1).when,events.at(-1).when+.31));
   for(let band=0;band<3;band++){
    for(let i=0;i<10;i++){
     const theta=band*120+i*23-age*590,radius=.28+i*.068;
     const p=add(add(center,unit(theta),radius),Z,.09+i*.17);
     const tip=add(add(p,unit(theta+93),.24),Z,.16);
     face(p,add(p,unit(theta),.20),tip,i%3?dark:c,alpha*.49);
    }
   }
  }
  if(s?.style==='arrows'||s?.shape==='meteorRain')for(const event of events){
   const lookahead=s.shape==='meteorRain'?.29:.17,remaining=event.when-time;
   if(time<sample.r.start+sample.r.a.release||remaining<=0||remaining>lookahead)continue;
   const u=remaining/lookahead,p=[event.position[0],event.position[1],.44+u*3.2];
   if(s.shape==='meteorRain'){
    p[0]-=u*.64;point(add(p,Z,.22),add(p,Z,-.20),.26,models[id].color);
    for(const axis of [X,Y])face(add(p,axis,.18),add(add(p,Z,.95),X,-.37),add(p,axis,-.18),c,.61);
   }else for(const x of [-.42,0,.42]){
    const a=add(p,X,x);line(a,add(add(a,Z,-.57),Y,-.17),.024,.024,models[id].edge,X);
   }
  }
 }
 function context(id,face,world=p=>p,rotate=p=>p){
  const emit=(a,b,c,col,alpha)=>face(world(a),world(b),world(c),col,alpha);
  return {id,face:emit,ribbon(a,b,c,d,col,alpha){emit(a,b,c,col,alpha);emit(a,c,d,col,alpha);},
   line(a,b,w,h,col,basis){segment(world(a),world(b),w,h,col,basis&&rotate(basis));},
   point(a,b,w,col){tip(world(a),world(b),w,col);},
   cuboid(p,size,col){box(world(p),size,col,[X,Y,Z].map(rotate));}};
 }
 const curves=new WeakMap();
 function curve(id,track){
  let value=curves.get(track);
  if(!value){value=trackCurve(models[id],track);curves.set(track,value);}
  return value;
 }
 function contact(a,track){
  return a.release+(track.rolling?.15:track.contact==='first'?.25:
   track.contact==='impact'?Math.round(a.skill.delay*EmberNet.HZ)*EmberNet.STEP:0);
 }
 window.WeaponMasterArt={evaluate,curve,contact,trailLine,bow,projectile,impact,persistent,context};
})();
