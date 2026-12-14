(function(){
 'use strict';

 const W=EmberWild,M=EmberWildMotion;
 const bone='#c1b39a',iron='#4b4659',rune='#bd90e0',stone='#777882',slate='#545864',sand='#a39985';
 const ember='#f67e46',coal='#3c2931',copper='#965540',leaf='#4e6b50',moss='#567c59',acid='#b6c76d';
 const corset='#393448',gold='#d5ae69';
 const flanks=[-1,1],hex=Array.from({length:6},(_,i)=>[Math.cos(i*TAU/6),Math.sin(i*TAU/6)]);
 function draw(m,now){
  const c=m.spec||W.species[m.wild];
  if(!c)return false;
  const boss=c.tier==='boss',cast=m.wildCast,s=cast&&c.attacks[cast.i];
  const motion=M.motion(cast,s?.id,now),g=M.sample(m,c.id,now),jump=M.hop(m.wildHop,now);
  const anticipation=motion.wind,release=motion.strike;
  const dead=m.dead?cl((now-(m.deathAt??now))/W.tuning.fade,0,1):0;
  if(dead>=1)return true;
  const falls=M.death(g.fall,dead),breath=g.h,lean=motion.lean+g.weight*.035;
  const stride=g.sway,plant=1-.69*Math.max(anticipation,release),look=motion.head;
  const airborne=c.id==='amphibian'?jump.z:0;
  if(m.wildHop&&now>=m.wildHop.land&&now-m.wildHop.land<.105&&m.lastHopSound!==m.wildHop.start&&distBR(m,arenaViewer())<8){
   m.lastHopSound=m.wildHop.start;noiseS(.085,.041,435,155,'lowpass');
  }
  const ground=heightAt(m.x,m.y),origin=[m.x,m.y,ground+airborne],angle=m.a||0;
  if(airborne>.10)ring(m.x,m.y,.29+airborne*.11,'#272d2c',.087,.035);
  const basis=[transform(angle,X),transform(angle,Y),Z],size=(boss?1:c.tier==='elite'?1.08:1)*falls.shrink;
  const bodyDrop=motion.sink+(jump.load*.163+jump.land*.15-jump.extend*.08);
  const P=(x,y,z)=>{
   const upper=cl((z-.48)/.70,0,1),yaw=(motion.twist+g.sway*.05)*upper;
   const cosine=Math.cos(yaw),sine=Math.sin(yaw),slope=Math.max(0,z)*falls.roll;
   return add(origin,transform(angle,[
    size*(x*cosine+y*sine+slope*.68+upper*g.sway*.035),
    size*(y*cosine-x*sine+Math.max(0,z)*lean+Math.max(0,z)*falls.fall),
    size*Math.max(.012,z*(1-falls.drop)+upper*(breath-bodyDrop))
   ]));
  };
  const color=col=>m.flash>.05&&(!m.dead)?'#dcc6b5':col;
  const b=(x,y,z,a,d,h,col)=>box(P(x,y,z),[size*a,size*d,size*h],color(col),basis);
  const seg=(a,b,w,d,shade)=>segment(P(...a),P(...b),w*size,d*size,color(shade),basis[0]);
  const tipAt=(a,b,w,shade)=>tip(P(...a),P(...b),w*size,color(shade));
  function facet(x,y,z,rx,ry,h,shade,taper=.75){
   const mid=hex.map(([i,j])=>P(x+i*rx,y+j*ry,z));
   const upper=hex.map(([i,j])=>P(x+i*rx*taper,y+j*ry*taper,z+h*.5));
   const lower=P(x,y,z-h*.55),cap=P(x,y,z+h*.65);
   for(let i=0;i<hex.length;i++){
    const j=(i+1)%hex.length;
    tri(lower,mid[j],mid[i],color(shade));quad(mid[i],mid[j],upper[j],upper[i],color(shade));
    tri(cap,upper[i],upper[j],color(shade));
   }
  }
  function eye(x,y,z,col){b(x,y,z,.065,.035,.054,col);}
  function gem(x,y,z,col,width=.076){
   const a=P(x-width,y,z),r=P(x+width,y,z),u=P(x,y,z+width*1.45),d=P(x,y,z-width*1.36),front=P(x,y+.052,z);
   tri(a,u,front,col);tri(u,r,front,col);tri(r,d,front,col);tri(d,a,front,col);
  }
  function sword(h,hand,royal=false){
   const blade=royal?1.24:.88;
   let dx=.15*hand,dy=.255,dz=blade;
   if(s?.id==='royalCut'||s?.id==='slash'||s?.id==='cleave'){
    const sweep=anticipation*.89-release*1.20-motion.press*.30,tilt=.35+release*.88;
    dx=Math.sin(sweep)*Math.sin(tilt)*blade;
    dy=Math.cos(sweep)*Math.sin(tilt)*blade;
    dz=Math.cos(tilt)*blade;
   }else if(s?.id==='darkWave'){dy=blade*(.26+release*.86);dz=blade*(.95-release*.80);}
   else if(s?.id==='haunt'){dy=.24-release*.16;dz=blade;}
   const pt=[h[0]+dx,h[1]+dy,h[2]+dz];
   seg([h[0]-.16,h[1],h[2]],[h[0]+.16,h[1],h[2]],royal?.095:.064,.075,royal?gold:sand);
   tipAt(h,pt,royal?.23:.135,royal?'#b8acd0':'#9f9ba6');
   seg(h,[h[0]-dx*.20,h[1]-dy*.23,h[2]-dz*.22],.067,.062,iron);
   if(royal&&!dead)gfLight(P(...pt),.21,rune,.19+release*.32);
  }
  function legs(w,hips,skin,feet,rock=false){
   for(const side of flanks){
    const [step,lift]=g.foot(side===1?.5:0);
    const brace=motion.sink*.52;
    const hip=[side*w,g.sway*.055,hips+breath*.20-motion.sink*.59];
    const foot=[side*(w+.047+brace*.30),step*plant+brace*side*.46,.18+lift*plant];
    const knee=M.joint(hip,foot,hips*.44,hips*.48,[side*.06,1,.1]);
    seg(hip,knee,w*(rock?.99:.63),w*(rock?.93:.56),skin);seg(knee,foot,w*(rock?.86:.55),w*(rock?.79:.52),skin);
    if(rock)facet(...knee,w*.57,w*.54,w*.78,feet);
    b(foot[0],foot[1]+.09,foot[2]-.085,w*(rock?1.34:.79),w*(rock?1.62:1.44),w*.53,feet);
   }
  }
  function biped(kind){
   const royal=kind==='king',knight=kind==='cursed',golem=kind==='golem',titan=kind==='titan';
   const rock=golem||titan,demon=kind==='ashlord'||kind==='ashdemon',large=royal||titan||kind==='ashlord';
   const k=titan?1.83:large?1.52:golem?1.15:1,skin=rock?stone:demon?coal:knight||royal?iron:bone;
   const hips=.81*k,shoulder=1.52*k,head=1.80*k-anticipation*.10*k,plate=rock?'#94959d':demon?copper:royal?'#635772':iron;
   legs(.22*k,hips,skin,plate,rock);
   if(kind==='skeleton'||kind==='archer'){
    seg([0,-.03,hips],[0,-.03,shoulder],.16,.16,bone);
    b(0,.012,hips,.39,.22,.22,iron);
    for(let i=0;i<3;i++){
     const z=hips+.26+i*.14;
     for(const side of flanks)seg([0,-.04,z],[side*.22,.103,z-.07],.065,.070,i===0?'#8d7966':bone);
    }
   }else{
    facet(0,-.015,hips+.38*k,.42*k,.26*k,.81*k,skin,.66);
    if(rock){
     for(const side of flanks){
      facet(side*.48*k,-.05,shoulder+.10*k,.34*k,.33*k,.49*k,plate);
      gem(side*.40*k,.28*k,shoulder, titan?gold:'#69979e',.103*k);
     }
     b(0,.197*k,hips+.14*k,.35*k,.089,.15*k,slate);
    }else if(royal||demon){
     for(const side of flanks)tipAt([side*.37*k,-.12,shoulder],[side*.77*k,-.25,shoulder+.49*k],.30*k,plate);
     if(royal){
      const tail=anticipation*.23+stride*.14;
      quad(P(-.50,-.20,shoulder),P(.50,-.20,shoulder),P(.74,-.48-tail,.41),P(-.68,-.49-tail,.39),'#51406c');
      tri(P(-.68,-.49-tail,.39),P(.74,-.48-tail,.41),P(-.12,-.62-tail,.11),'#6f547b');
     }
     if(demon)for(const side of flanks){
      seg([side*.08,.26*k,hips+.21*k],[side*.24,.28*k,shoulder-.03],.055*k,.026,ember);
      gem(side*.30,.30,hips+.20,'#cd6942',.051);
     }
    }else{
     b(0,.24,hips+.35,.47,.12,.43,plate);b(0,.28,hips+.35,.064,.026,.33,gold);
    }
    gem(0,.30*k,hips+.43*k,rock?gold:demon?ember:rune,.12*k);
   }
   facet(0,.035,head,.216*k,.176*k,rock?.42*k:.34*k,skin);
   b(0,.12,head-.14*k,.27*k,.23*k,.12*k,rock?slate:demon?copper:bone);
   for(const side of flanks){
    eye(side*.09*k,.214*k,head+.009,rock?gold:demon?ember:rune);
    if(royal||demon){
     const base=[side*.16*k,0,head+.11*k],curve=[side*.30*k,-.12*k,head+.30*k];
     seg(base,curve,.13*k,.14*k,royal?gold:copper);
     tipAt(curve,[side*(royal?.34:.46)*k,-.25*k,head+.62*k],.145*k,royal?gold:ember);
    }
   }
   if(royal||knight){
    b(0,.046,head+.18*k,.38*k,.36*k,.10*k,royal?gold:iron);
    if(royal)tipAt([0,.16,head+.20],[0,.12,head+.52],.22,gold);
   }
   for(const side of flanks){
    const row=motion.arms,index=side===1?3:6;
    const swing=g.sway*side*.20*plant,reach=row[index]+swing;
    const lift=row[index+1],sweep=side*.45*k+row[index+2];
    const shoulderPoint=[side*.40*k,0,shoulder];
    const hand=[sweep,.29+reach,shoulder-.62*k+lift];
    const elbow=M.joint(shoulderPoint,hand,(rock?.43:.39)*k,(rock?.45:.39)*k,[side*.84,-.12,-.46]);
    seg(shoulderPoint,elbow,(rock?.26:.16)*k,.17*k,skin);seg(elbow,hand,(rock?.29:.14)*k,.15*k,plate);
    facet(...hand,rock?.23*k:.115*k,.125*k,.19*k,skin);
    if(side===1&&(royal||kind==='skeleton'||knight))sword(hand,side,royal);
    if((royal||demon)&&!dead&&lift>.43)gfLight(P(...hand),.22,c.tint,.18+release*.31);
    if(side===-1&&kind==='archer'){
     const [x,y,z]=hand,draw=anticipation*.30;
     const ends=[[x,y+.15,z-.48],[x,y+.15,z+.48]];
     for(const end of ends)seg([x,y+.35,z],end,.049,.052,sand);
     const drawPoint=cast&&now<cast.fire?[.45*k+motion.arms[5],.29+motion.arms[3],shoulder-.62*k+motion.arms[4]]:[x,y-draw,z];
     for(const end of ends)seg(drawPoint,end,.015,.015,bone);
     if(cast&&!dead&&now<cast.fire)seg(drawPoint,[x,y+.55,z],.026,.029,gold);
    }
    if(side===-1&&knight){
     const [x,y,z]=hand;
     facet(x,y+.13,z+.09,.27,.14,.62,plate);gem(x,y+.25,z+.10,gold,.10);
    }
   }
   if(large&&!dead)gfLight(P(0,.27,hips+.4*k),.38,c.tint,.24+release*.3);
  }
  function quadBeast(kind){
   const pig=kind==='boar',hell=kind==='hellhound',frog=kind==='amphibian',dev=kind==='devourer';
   const coat=pig?'#795747':hell?coal:frog?'#51795e':dev?'#435844':'#7e8790';
   const trim=pig?'#bca382':hell?ember:frog?'#afae66':dev?acid:'#c1c9c6';
   const k=dev?1.52:pig?1.14:1,low=frog||dev;
   const back=low?.48:pig?.78:.66,headZ=(low?.53:.71)+look*.19-jump.load*.13+jump.extend*.14;
   const head=.47+look*.36+release*.10-anticipation*.12;
   facet(0,-.09,back*k,(low?.43:.28)*k,.56*k,.49*k,coat);
   for(const x of flanks)for(const y of flanks){
    const [step,lift]=g.paw(x,y);
    const folding=frog?jump.fold*(y>0?.28:.48):0,extension=frog?jump.extend*(y>0?.46:-.56):0;
    const inner=[x*.23*k,y*.32*k,back*k-.11-jump.load*.11];
    const outer=[x*(low?.43:.25)*k,y*.35*k+(frog?extension+folding*-y:step*plant)+g.sway*.03,
     .11+(frog?folding*.53:lift*plant)];
    const knee=M.joint(inner,outer,low?.30:.28,low?.35:.31,[x*.7,y>0?-1:1,.22]);
    seg(inner,knee,(low?.173:.125)*k,.15*k,coat);
    seg(knee,outer,(low?.14:.104)*k,.12*k,coat);
    b(outer[0],outer[1]+.08,outer[2]-.035,.17*k,.20*k,.13,trim);
   }
   facet(0,head*k,(headZ-anticipation*.08)*k,(low?.36:.235)*k,.30*k,.36*k,coat);
   b(0,(head+.27)*k,(headZ-.075-release*.07)*k,(low?.48:.29)*k,.28*k,.16*k,trim);
   for(const side of flanks){
    eye(side*.138*k,(head+.23)*k,(headZ+.04)*k,hell?ember:acid);
    if(pig||dev)tipAt([side*.16*k,(head+.30)*k,(headZ-.12)*k],[side*.31*k,(head+.46)*k,(headZ+.12)*k],.073*k,bone);
    else if(!low)tipAt([side*.16,(head-.12),headZ+.14],[side*.20,head-.22,headZ+.45],.13,hell?copper:trim);
   }
   if(!low&& !pig){
    const tail=[stride*.24,-.99,.79-anticipation*.22];
    tipAt([0,-.49,.61],tail,.14,trim);
   }
   if(hell)for(const y of [-.24,.06,.29])tipAt([0,y,.92],[.04,y-.24,1.22],.14,ember);
   if(frog&&cast&&s?.id==='tongue'&&release>.12)seg([0,head+.24,headZ-.06],[.03,head+.31+release*.67,headZ-.11],.065,.073,'#cc8a6c');
  }
  function crawler(scorpion){
   const shell=scorpion?'#674349':'#473740',metal=scorpion?ember:'#a480a3';
   facet(0,-.19,.39,scorpion?.34:.46,.43,.38,shell);
   facet(0,.28,.33,.25,.24,.27,metal);
   for(const side of flanks){
    eye(side*.091,.49,.35,scorpion?'#ffbe6b':acid);
    for(let i=0;i<4;i++){
     const y=.30-i*.188,[step,lift]=g.foot((scorpion?i*.245:i*.25)+(side===1?.50:0));
     const planted=(i===0?g.weight*.43:0),jab=!scorpion&&i===0?look*.40:0;
     const elbow=[side*(.51+i*.035),y+step*.4+jab*.41,.48+lift*.58+planted];
     const contact=[side*(.81+i*.023),y+.13+step+jab,.06+lift+Math.max(0,jab)*.17];
     seg([side*.19,y,.36],elbow,.072,.080,shell);
     seg(elbow,contact,.058,.062,metal);
    }
    if(scorpion){
     const arm=side===1?3:6,claw=[side*.48+motion.arms[arm+2]*.63,.75+motion.arms[arm]*.43,.34+motion.arms[arm+1]*.60];
     seg([side*.22,.34,.28],claw,.13,.17,shell);
     tipAt(claw,[claw[0]+side*.17,claw[1]+.25,.38],.14,metal);
     tipAt(claw,[claw[0]-side*.14,claw[1]+.29,.30],.12,shell);
    }
   }
   if(scorpion){
    const chain=[[0,-.48,.38],[0,-.72,.58],[0,-.83,.95],[0,-.60+release*.43,1.19],[0,-.35+release*.89,1.12]];
    for(let i=1;i<chain.length;i++)seg(chain[i-1],chain[i],.19-i*.018,.15,shell);
    tipAt(chain[4],[0,-.12+release*1.0,.92],.16,ember);
   }
  }
  function spirit(fire){
   const glow=fire?ember:rune,body=fire?coal:'#4b3b67',high=1.44+breath*(fire?2.45:3.15)+look*.15;
   facet(0,.07,high,.23,.19,.33,body);
   facet(0,0,high-.45,.41,.25,.58,fire?copper:corset,.82);
   for(const side of flanks){
    const index=side===1?3:6,arm=[side*.62+motion.arms[index+2],.16+motion.arms[index],high-.45+motion.arms[index+1]];
    tipAt([side*.28,0,high-.24],arm,.16,body);
    gem(...arm,glow,.105);
    eye(side*.075,.22,high+.01,glow);
    tipAt([side*.24,-.04,high-.50],[side*.34+stride*.12,-.21,fire?.22:.04],.22,body);
   }
   if(fire){
    tipAt([0,0,high+.16],[.13,-.12,high+.60],.18,ember);
    tipAt([-.14,0,high+.11],[-.28,-.18,high+.41],.13,'#f6b46b');
   }
   gem(0,.28,high-.44,glow,.16);
   if(!dead)gfLight(P(0,.25,high-.44),.40,glow,.31+release*.28);
  }
  function vine(){
   const twist=stride*.17;
   for(let i=0;i<5;i++){
    const a=i*TAU/5+twist,[step,lift]=g.foot(i*.197),root=[Math.cos(a)*.22,Math.sin(a)*.22,.57];
    const joint=[Math.cos(a)*.53,Math.sin(a)*.53+step*.53,.26+anticipation*.12+lift*.47];
    seg(root,joint,.15,.16,leaf);tipAt(joint,[Math.cos(a)*.89,Math.sin(a)*.89+step,.08+lift],.11,moss);
   }
   facet(0,0,.52,.40,.35,.55,'#574052');
   for(const side of flanks){
    const base=[side*.24,.05,.63],end=[side*(.48+anticipation*.26),.19+release*.38,1.19+anticipation*.24];
    seg(base,end,.16,.15,moss);tipAt(end,[end[0]*.72,end[1]+.22,end[2]-.16],.19,leaf);
   }
   for(let i=0;i<5;i++){
    const a=i*TAU/5;
    tipAt([Math.cos(a)*.17,Math.sin(a)*.17,.77],[Math.cos(a)*.34,Math.sin(a)*.34,1.19],.18,'#9a567a');
   }
   gem(0,.27,.87,acid,.13);
  }
  function hydra(){
   facet(0,-.19,.94,.91,.86,.83,'#526252');
   facet(0,-.16,1.29,.70,.65,.42,'#778467');
   for(const side of flanks)for(const fore of flanks){
    const [step,lift]=g.paw(side,fore);
    const thigh=[side*.56,fore*.46,.91],claw=[side*1.08,fore*.49+step*plant,.15+lift*plant];
    const knee=M.joint(thigh,claw,.55,.51,[side*.9,fore<0?-.40:1,.3]);
    seg(thigh,knee,.38,.34,leaf);seg(knee,claw,.24,.24,moss);
    for(let toe=-1;toe<=1;toe++)tipAt([claw[0]+toe*.10,claw[1],claw[2]],[claw[0]+toe*.14,claw[1]+.27,claw[2]-.07],.084,sand);
   }
   tipAt([0,-.79,.91],[.49+stride*.4,-2.02,.55],.39,moss);
   for(let i=-1;i<=1;i++){
    const main=cast&&cast.head===i+1,r=main?release:0,w=main?anticipation:0;
    const pulse=main?look:look*(s?.id==='mire'?.38:-.17);
    const h=2.72-Math.abs(i)*.38,sway=Math.sin(now*(2.16+i*.17)+i*2)*.105+g.sway*.10;
    const origin=[i*.32,.34,1.22],joint=[i*.70+sway*.63,.59-w*.34+pulse*.41,1.91+w*.39-pulse*.20];
    const inward=main?(s?.id==='hydraBite'?.67:.44)*r:0;
    const head=[i*.82*(1-inward)+sway,.79+pulse*(s?.id==='hydraBite'?1.36:.82),h-pulse*.31+w*.30+sway*.29];
    seg(origin,joint,.33,.40,moss);seg(joint,head,.24,.29,'#788667');
    facet(...head,.29,.38,.40,i===0?'#879063':'#687d58');
    const jaw=[head[0],head[1]+.25,head[2]-.22-r*.14];
    b(...jaw,.36,.49,.16,'#455b43');
    for(const side of flanks){
     eye(head[0]+side*.13,head[1]+.33,head[2]+.036,acid);
     tipAt([head[0]+side*.22,head[1]-.17,head[2]+.11],[head[0]+side*.34,head[1]-.46,head[2]+.40],.14,sand);
    }
    if(!dead&&main&&s?.poison)gfLight(P(head[0],head[1]+.47,head[2]),.33,acid,.34);
   }
  }
  if(c.id==='hydra')hydra();
  else if(c.id==='spider'||c.id==='magma')crawler(c.id==='magma');
  else if(c.id==='wraith'||c.id==='flame')spirit(c.id==='flame');
  else if(c.id==='vine')vine();
  else if(['wolf','boar','amphibian','devourer','hellhound'].includes(c.id))quadBeast(c.id);
  else biped(c.id);
  if(!m.dead)drawEffects(m,c,now);
  return true;
 }
 const guides=new WeakMap();
 function boundary(c,shape){
  const count=shape.shape==='cone'?14:18,dx=Math.sin(c.angle),dy=Math.cos(c.angle);
  const origin=[c.x,c.y],center=[c.tx??c.x,c.ty??c.y];
  const ground=(x,y)=>[x,y,heightAt(x,y)+.093];
  const points=[];
  if(shape.shape==='cone'){
   points.push(ground(...origin));
   for(let i=0;i<=count;i++){
    const a=c.angle-shape.arc+i*shape.arc*2/count,x=Math.sin(a),y=Math.cos(a);
    const stop=arenaPath(c.x,c.y,x,y,shape.radius,.075);
    points.push(ground(c.x+x*stop,c.y+y*stop));
   }
  }else if(shape.shape==='circle'){
   for(let i=0;i<count;i++){
    const a=i*TAU/count,x=Math.sin(a),y=Math.cos(a);
    const stop=arenaPath(center[0],center[1],x,y,shape.radius,.075);
    let px=center[0]+x*stop,py=center[1]+y*stop;
    if(c.x!==center[0]||c.y!==center[1]){
     let lo=0,hi=stop;
     if(!rivalLineClear(c.x,c.y,px,py,.22)){
      for(let k=0;k<5;k++){const mid=(lo+hi)*.5;if(rivalLineClear(c.x,c.y,center[0]+x*mid,center[1]+y*mid,.22))lo=mid;else hi=mid;}
      px=center[0]+x*lo;py=center[1]+y*lo;
     }
    }
    points.push(ground(px,py));
   }
  }else{
   const r=shape.radius,len=shape.len,x=c.x+dx*len,y=c.y+dy*len;
   if(shape.shape==='strip'){
    points.push(ground(c.x-dy*r,c.y+dx*r),ground(x-dy*r,y+dx*r),ground(x+dy*r,y-dx*r),ground(c.x+dy*r,c.y-dx*r));
   }else for(const end of [0,1]){
    const cx=end?c.x:x,cy=end?c.y:y;
    for(let i=0;i<=8;i++){
     const a=c.angle-i*Math.PI/8+(end?Math.PI*1.5:Math.PI*.5);
     points.push(ground(cx+Math.sin(a)*r,cy+Math.cos(a)*r));
    }
   }
  }
  return points;
 }
 function warning(m,c,shape,col,intensity=0){
  if(shape.radius<=0)return;
  const stamp=[c.start,c.i??c.id,shape.shape,c.x,c.y].join('/');
  let guide=guides.get(m);
  if(guide?.stamp!==stamp){guide={stamp,points:boundary(c,shape)};guides.set(m,guide);}
  for(const [i,p] of guide.points.entries()){
   const q=guide.points[(i+1)%guide.points.length];
   if(Math.hypot(q[0]-p[0],q[1]-p[1])<.005)continue;
   segment(add(p,Z,.044),add(q,Z,.044),.064+intensity*.025,.026,col,Z);
  }
 }
 function impactSound(spec,attack){
  if(attack.shape==='guard'||attack.shape==='summon')return;
  const big=spec.tier==='boss',f=big?1:.58;
  if(attack.shape==='bolt')toneS(spec.biome===2?262:420,108,.15,.026*f,'triangle');
  else if(spec.biome===1||attack.id==='guardian-ring'){noiseS(.21,.10*f,690,137,'lowpass');toneS(104,49,.25,.080*f,'triangle');}
  else if(spec.biome===2){noiseS(.16,.08*f,1950,430);toneS(166,92,.13,.044*f,'sine');}
  else if(spec.biome===3){noiseS(.19,.08*f,1290,200,'lowpass');toneS(168,57,.18,.053*f,'triangle');}
  else toneS(248,101,.15,.048*f,'triangle');
 }
 function drawEffects(m,c,now){
  const cast=m.wildCast,pool=m.wildPool,trail=m.wildTrail,shade=c.tint;
  if(cast&&now<cast.fire){
   const attack=c.attacks[cast.i],k=cl((now-cast.start)/(cast.fire-cast.start),0,1);
   const footprint=W.footprint(attack),color=k>.67?'#ffd397':shade;
   if(attack.shape==='cone')warning(m,cast,{shape:'cone',...footprint},color,k);
   else if(attack.shape==='dash'||attack.shape==='bolt')warning(m,cast,{shape:'capsule',len:cast.len,...footprint},color,k);
   else if(attack.shape==='guard')ring(m.x,m.y,.85,shade,.056,.066);
   else if(attack.shape==='summon')ring(cast.tx,cast.ty,attack.width,shade,.055,.069);
   else warning(m,cast,{shape:'circle',...footprint},color,k);
  }else if(cast&&now-cast.fire<.38){
   const a=c.attacks[cast.i],age=now-cast.fire;
   if(age<.18&&m.wildImpactCue!==cast.start&&distBR(m,arenaViewer())<14){m.wildImpactCue=cast.start;impactSound(c,a);}
   if(a.shape==='circle'||a.shape==='pool'){
    ring(cast.tx,cast.ty,a.width*(.25+age*1.8),shade,.09,.09);
    if(c.tier==='boss')for(let i=0;i<5;i++){
     const angle=i*TAU/5+cast.angle,pt=W.point({x:cast.tx,y:cast.ty},angle,a.width*(.33+age*.95));
     const z=heightAt(pt.x,pt.y),peak=Math.sin(age/.38*Math.PI)*(c.id==='titan'?.45:.71);
     tip([pt.x,pt.y,z+.04],[pt.x+Math.sin(angle)*.23,pt.y+Math.cos(angle)*.23,z+.15+peak],.13,shade);
    }
    gfLight([cast.tx,cast.ty,heightAt(cast.tx,cast.ty)+.32],a.width*.48,shade,.48*(1-age/.38));
   }
  }
  if(pool){
   const a=c.attacks[pool.i];
   warning(m,pool,{shape:'circle',...W.footprint(a)},shade,.33);
   ring(pool.tx,pool.ty,a.width*(.79+Math.sin(now*4)*.055),a.poison?'#697449':'#c96347',.19,.045);
   gfLight([pool.tx,pool.ty,heightAt(pool.tx,pool.ty)+.08],a.width*.51,shade,.28);
  }
  if(trail){
   const a=c.attacks[trail.i],span=trail.len/(a.speed||16),u=cl(1-(trail.end-now)/Math.max(.01,span),0,1);
   const p=W.point(trail,trail.angle,trail.len*u),z=heightAt(p.x,p.y)+(a.id==='seismic'?.20:.84);
   if(a.shape==='bolt'){
    const before=W.point(p,trail.angle,-.6),axis=[Math.sin(trail.angle),Math.cos(trail.angle),0];
    tip([before.x,before.y,z],[p.x+axis[0]*.36,p.y+axis[1]*.36,z],a.width*.93,shade);
    gfLight([p.x,p.y,z],a.width*.85,shade,.62);
   }else gfLight([p.x,p.y,z*.25],.48,shade,.34);
  }
 }
 function treasure(c){
  const z=heightAt(c.x,c.y),shade=c.supreme?rune:gold,open=c.openedAt!=null;
  drawChest(c.x,c.y,z,c.supreme?4:3,c.openedAt);
  for(const side of flanks){
   const x=c.x+side*.43;
   tip([x,c.y,z+.23],[x+side*.17,c.y,z+.70],.125,shade);
   box([x,c.y,z+.42],[.10,.45,.13],shade);
  }
  if(!open){
   ring(c.x,c.y,.79,shade,.05,.064);
   gfLight([c.x,c.y,z+.62],.62,shade,.43);
  }
 }
 function cue(spec,attack){
  const pitch=[196,116,138,92][spec.biome],factor=spec.tier==='boss'?1:.57;
  if(attack==='arrow'||attack==='darkWave'||attack==='hydraSpit')toneS(pitch*1.8,pitch*1.05,.30,.060*factor,'triangle');
  else if(spec.biome===1){noiseS(.21,.10*factor,730,180,'lowpass');toneS(pitch,pitch*.51,.26,.11*factor,'triangle');}
  else if(spec.biome===2){toneS(pitch,pitch*1.6,.33,.071*factor,'sine');noiseS(.20,.053*factor,740,480);}
  else if(spec.biome===3){noiseS(.30,.085*factor,790,208,'lowpass');toneS(pitch*1.55,pitch*.61,.29,.089*factor,'triangle');}
  else chordS([pitch,pitch*1.19,pitch*1.49],.057*factor);
 }
 window.EmberWildArt=Object.freeze({draw,treasure,cue,warning,impactSound});
})();
