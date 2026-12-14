(function axeStudy(){
 'use strict';
 const lab=window.parent!==window&&new URLSearchParams(location.search).has('axe-stage');
 // This file runs once, after the shared game scripts, in both views.

 const weapon=WEAPONS[heavyAxe],spec=COMBAT.weapons[heavyAxe];
 const rad=Math.PI/180;
 const direction=(yaw,pitch=0)=>[Math.sin(yaw)*Math.cos(pitch),Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch)];
 const ease=x=>{x=cl(x,0,1);return x*x*(3-2*x);};
 const ramp=(t,a,b)=>ease((t-a)/(b-a));
 const options={modern:true,effects:true,target:true,rate:1,loop:true,angle:-118,tilt:34};
 let clip=0,clock=0,playing=true,sequence=[],hits=[],total=0,sampleNow;
 const names=['Machadada','Revés brutal','Ruptura','Talho Colossal','Salto Esmagador','Redemoinho Brutal'];

 // Seconds, chest yaw, pelvic yaw, lean, shoulder bank, pelvis height, weight X/Y,
 // handle center (lateral, reach, height), shaft azimuth, elevation, blade roll, hand spacing.
 const rest=[0,18,7,7,-5,.762,.015,0,.055,.33,.37,53,42,28,.32];
 const ready=(time,turn=0)=>{const key=rest.slice();key[0]=time;for(const i of [1,2,11])key[i]+=turn;return key;};
 const combo=[
  rest,
  [.086,44,21,11,-12,.70,.083,-.063,.095,.29,.40,79,44,25,.33],
  [.151,62,23,4,-15,.69,.114,-.084,.11,.32,.55,109,47,32,.32],
  [.194,39,4,10,-8,.694,.06,.012,.09,.37,.59,83,37,34,.29],
  [.25,-5,-14,18,6,.665,-.058,.12,.01,.436,.415,18,6,32,.235],
  [.318,-56,-28,25,13,.601,-.11,.156,-.06,.39,.26,-65,-20,24,.24],
  [.399,-74,-32,26,10,.598,-.117,.149,-.062,.348,.25,-91,-24,18,.26],
  [.537,-55,-23,17,7,.676,-.09,.085,-.04,.33,.32,-70,-10,13,.295],
  [.65,-36,-14,11,7,.71,-.076,.05,-.025,.296,.36,-47,4,9,.315],
  [.731,-65,-25,21,14,.62,-.12,.015,-.05,.326,.26,-86,-21,15,.284],
  [.78,-46,-5,19,8,.64,-.045,.077,-.04,.35,.26,-79,-21,19,.256],
  [.85,10,24,8,-8,.726,.078,.155,.03,.427,.342,-25,1,25,.224],
  [.919,65,36,-3,-13,.763,.124,.14,.082,.375,.48,73,29,25,.26],
  [1.006,83,37,-8,-15,.755,.127,.09,.094,.30,.59,112,44,35,.309],
  [1.145,53,26,1,-8,.713,.073,.051,.08,.34,.42,76,48,48,.32],
  [1.25,27,12,8,-7,.66,.021,-.007,.061,.32,.34,51,30,55,.33],
  [1.339,34,17,-9,-11,.722,.075,-.075,.084,.32,.63,48,72,71,.29],
  [1.405,21,6,-18,-5,.78,.052,-.008,.03,.31,.716,24,104,80,.25],
  [1.449,6,-9,-1,0,.749,-.015,.096,0,.399,.657,10,81,86,.22],
  [1.5,-5,-15,24,5,.628,-.077,.186,.018,.423,.426,7,7,82,.216],
  [1.554,-14,-18,34,8,.528,-.10,.207,.023,.38,.339,-4,-13,76,.22],
  [1.659,-16,-18,32,9,.549,-.105,.202,.02,.37,.316,-9,-15,71,.23],
  [1.81,5,-4,19,4,.651,-.04,.089,.08,.31,.335,12,-5,58,.287],
  ready(1.95)
 ];
 const colossal=[
  rest,
  [.062,42,27,16,-13,.661,.1,-.048,.08,.279,.29,70,16,9,.342],
  [.135,89,45,22,-17,.567,.153,-.119,.115,.337,.24,132,1,7,.36],
  [.176,76,21,15,-11,.601,.093,-.045,.115,.36,.32,126,10,8,.322],
  [.215,33,-9,12,2,.648,.009,.077,.051,.393,.407,74,18,11,.271],
  [.25,-12,-26,17,13,.66,-.087,.163,.045,.433,.46,25,8,16,.229],
  [.299,-84,-42,22,15,.608,-.145,.16,-.058,.383,.35,-86,-7,10,.249],
  [.371,-117,-56,23,8,.568,-.167,.119,-.039,.335,.34,-143,-13,4,.279],
  [.465,-99,-44,19,2,.599,-.141,.098,-.041,.34,.29,-126,-9,1,.28],
  [.608,-34,-17,12,2,.663,-.061,.025,.036,.306,.31,-38,1,11,.31],
  ready(.79)
 ];
 const leap=[
  rest,
  [.093,36,21,13,-7,.68,.06,-.058,.047,.295,.31,79,16,38,.31],
  [.187,36,18,32,-12,.48,.084,-.091,.096,.37,.31,82,-10,53,.34],
  [.25,15,-5,10,-7,.788,.013,.054,.085,.38,.56,51,48,60,.29],
  [.36,-14,-21,-11,-4,.713,-.012,.023,.05,.34,.671,28,92,69,.26],
  [.46,-23,-28,-24,-7,.659,.014,-.028,.026,.29,.726,5,118,88,.23],
  [.54,-10,-13,-17,1,.663,.014,.02,.02,.29,.752,2,112,88,.229],
  [.597,4,9,3,7,.737,.01,.066,.015,.394,.658,1,78,87,.212],
  [.65,7,12,32,10,.54,.01,.156,.003,.425,.346,-3,-7,87,.224],
  [.688,9,13,39,9,.476,.022,.167,.003,.388,.388,-4,-10,87,.238],
  [.784,7,12,36,7,.508,.026,.166,.009,.38,.36,-2,-10,84,.247],
  [.947,1,2,23,1,.626,-.031,.064,.04,.315,.37,8,-6,76,.27],
  ready(1.16)
 ];
 const spin=[
  rest,
  [.096,66,31,13,-10,.631,.095,-.068,.081,.289,.29,100,11,5,.32],
  [.156,85,39,19,-12,.595,.135,-.07,.114,.32,.245,137,-11,1,.339],
  [.204,42,5,17,-7,.629,.069,-.016,.11,.375,.319,102,-9,0,.285],
  [.25,-16,-36,13,3,.662,-.031,.041,.03,.44,.385,22,0,-3,.23],
  [.352,-100,-117,10,10,.694,-.058,.024,.068,.405,.436,-78,8,-6,.243],
  [.45,-197,-215,13,4,.667,.004,-.058,.05,.442,.41,-159,6,2,.226],
  [.559,-283,-302,17,-3,.644,.061,-.033,.055,.416,.37,-262,1,6,.242],
  [.65,-377,-392,20,9,.611,-.04,.069,.03,.44,.401,-335,-1,11,.229],
  [.742,-452,-420,27,12,.571,-.125,.112,-.039,.36,.283,-474,-15,6,.245],
  [.835,-460,-417,23,10,.595,-.097,.093,-.062,.334,.264,-485,-18,4,.255],
  [.96,-400,-389,13,3,.67,-.031,.043,.04,.309,.304,-412,-2,3,.302],
  ready(1.15,-360)
 ];
 const tracks=[combo,colossal,leap,spin];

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

 // Travel only during a lifted step. Stance positions are absolute on the stage floor.
 function footAt(time,sign){
  const right=sign===1;
  let x=.245*sign,y=right?-.152:.145,z=.077,turn=sign*.19;
  function step(start,end,forward,lift,wide=0){
   const f=ramp(time,start,end);
   y+=forward*f;x+=sign*wide*f;
   z+=Math.sin(Math.PI*f)*lift;
  }
  if(clip===0){
   if(!right){step(.077,.229,.248,.068,.042);step(1.31,1.475,.094,.06);step(1.722,1.947,-.342,.109,-.042);}
   else{step(.684,.826,.294,.062,.033);step(1.07,1.244,-.212,.086);step(1.675,1.846,-.082,.077,-.033);}
  }else if(clip===1){
   if(!right){step(.091,.224,.265,.081,.105);step(.534,.768,-.265,.083,-.105);}
   else{turn+=.65*ramp(time,.027,.166)-1.31*ramp(time,.203,.32)+.66*ramp(time,.436,.674);}
  }else if(clip===2){
   const folded=ramp(time,.25,.409)*(1-ramp(time,.509,.649));
   z+=folded*(right?.355:.254);
   y+=folded*(right?-.32:.149);
   if(!right){step(.34,.643,.2,0,.08);step(.933,1.157,-.2,.105,-.08);}
   else{step(.34,.642,-.106,0,.065);step(.808,1.024,.106,.074,-.065);}
  }else{
   const phases=right?[[.142,.286],[.315,.459],[.512,.668],[.783,1.011]]:
    [[.20,.35],[.408,.562],[.603,.775],[.889,1.113]];
   const angles=right?[-72,-175,-316,-360]:[-113,-254,-407,-360];
   let prev=0;
   for(let i=0;i<4;i++){
    const f=ramp(time,...phases[i]);
    turn+=(angles[i]-prev)*rad*f;prev=angles[i];
    z+=Math.sin(Math.PI*f)*(i===3?.067:.103);
   }
   [x,y]=transform(turn-sign*.19,[x,y,0]);
  }
  return {p:[x,y,z],toe:direction(turn)};
 }
 function bend(a,b,pole,upper,lower){
  const delta=sub(b,a),u=norm(delta),dist=cl(len(delta),.024,upper+lower-.0001);
  const along=(upper*upper-lower*lower+dist*dist)/(2*dist);
  const h=Math.sqrt(Math.max(0,upper*upper-along*along));
  const across=norm(sub(pole,mul(u,dot(pole,u))));
  return add(add(a,u,along),across,h);
 }
 let female=lab&&EmberIdentity.body(cosProfile.body,cosActiveSkin().id)==='f';
 function solve(time){
  const [,chest,hips,pitch,bank,z,x,y,lateral,reach,rise,yaw,elev,roll,spacing]=keyAt(time);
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
  const blade=direction(yaw*rad,elev*rad),tangent=direction(yaw*rad-Math.PI/2);
  const edge=add(mul(tangent,Math.cos(roll*rad)),cross(tangent,blade),Math.sin(roll*rad));
  const base=[x,y,hz],shoulderMid=add(base,up,.47);
  const shoulders=[1,-1].map(sign=>add(shoulderMid,side,sign*(female?.29:.34)));
  let mid=add(add(add(base,up,rise),forward,reach),side,lateral);
  // Project the single rigid handle into the intersection of the two arm spans.
  const offsets=[spacing*.5,-spacing*.5];
  const forwardShaft=Math.max(0,dot(blade,forward));
  const clearance=.21+(.03+spacing*.5)*forwardShaft;
  for(let k=0;k<12;k++){
   const depth=dot(sub(mid,base),forward);
   if(depth<clearance)mid=add(mid,forward,clearance-depth);
   let within=true;
   for(let i=0;i<2;i++){
    const anchor=add(shoulders[i],blade,-offsets[i]);
    const d=sub(mid,anchor),length=len(d);
    if(length>.553){mid=add(anchor,d,.553/length);within=false;}
   }
   if(within)break;
  }
  const hands=offsets.map(d=>add(mid,blade,d));
  const arms=hands.map((hand,i)=>{
   const sh=shoulders[i],pole=add(add(mul(side,i?-1:1),up,-.8),ahead,-.27);
   const elbow=bend(sh,hand,pole,.29,.27);
   return [norm(sub(elbow,sh)),norm(sub(hand,elbow))];
  });
  const u=clip===2?cl((time-.25)/.4,0,1):0;
  const origin=[0,1.67*u,3.52*u*(1-u)];
  const R=add(origin,hands[0]);
  return {g:{hips:[x,y,0],hz,side,forward,up,legs,arms,blade,w:1,prog:0},edge,origin,R,spacing,
   point:(length,width)=>add(add(R,blade,length),edge,width)};
 }
 // Lab-only geometry. Both lips use the same coordinates as the sampled cutting edge.
 function axe(R,d,e,spacing=sampleNow.spacing){
  const normal=norm(cross(d,e));
  const at=(length,width=0,depth=0)=>add(add(add(R,d,length),e,width),normal,depth);
  const basis=[e,normal,d];
  const butt=-spacing-.03;
  segment(at(butt),at(.902),.073,.073,'#69442e',normal);
  for(const end of [butt+.01,.128,.588,.858]){
   box(at(end),[.099,.099,.038],end===.588?'#d6a45d':'#af844e',basis);
  }
  box(at(.743),[.18,.145,.242],'#40414e',basis);
  box(at(.743),[.19,.15,.065],'#dda756',basis);
  const outline=[[.63,.062],[.83,.06],[.957,.235],[.852,.304],[.706,.326],[.523,.286],[.447,.227],[.603,.177]];
  for(const face of [-1,1]){
   const skin=(i,z)=>at(outline[i][0],face*outline[i][1],z);
   for(const sign of [-1,1]){
    const ridge=at(.728,.164*face,.078*sign);
    for(let i=0;i<outline.length;i++){
     const j=(i+1)%outline.length;
     const cutting=i>=2&&i<=5;
     const a=skin(i,.033*sign),b=skin(j,.033*sign);
     tri(ridge,a,b,cutting?'#9da6ba':'#596279');
     if(cutting)quad(mix(a,ridge,.27),a,b,mix(b,ridge,.27),'#f8e8c9');
     if(sign===1)quad(a,b,skin(j,-.033),skin(i,-.033),'#444657');
    }
   }
  }
 }

 const ribbons=[];
 // Lab coordinates are local to the take. In game the simulation owns translation.
 let toScene=p=>p,axisToScene=p=>p;

 function face(a,b,c,col,alpha){
  if(alpha>.006&&ribbons.length<280)ribbons.push({points:[toScene(a),toScene(b),toScene(c)],col,alpha});
 }
 function strip(a,b,c,d,col,alpha){face(a,b,c,col,alpha);face(a,c,d,col,alpha);}
 const honey=[1,.43,.094],pale=[1,.862,.61],ember=[.91,.143,.038],ice=[.21,.64,.98];
 const windows=[
  [[.15,.354],[.747,.96],[1.414,1.565]],[[.161,.367]],[[.536,.681]],[[.159,.772]]
 ];
 let traceCache=new Map();
 function bladePath(time,sign){
  const sample=time===clock?sampleNow:solve(time);
  return [sample.point(.468,.246*sign),sample.point(.725,.326*sign),sample.point(.954,.237*sign)];
 }
 function trail(){
  const life=[.131,.182,.168,.152][clip];
  const accent=clip===3?ice:clip===1?ember:honey;
  windows[clip].forEach(([start,end],i)=>{
   if(clock<=start||clock>end+life)return;
   const sign=i===1?-1:1;
   let previous=null;
   const from=Math.max(clock-life,start),to=Math.min(end,clock);
   const segmentCount=Math.ceil((to-from)*100);
   for(let j=0;j<=segmentCount;j++){
    const time=from+(to-from)*j/segmentCount;
    const fade=cl(1-(clock-time)/life,0,1);
    const weight=fade*ramp(time,start,start+.035);
    const [a,b,c]=j===segmentCount?bladePath(time,sign):traceCache.get(i)[Math.round((time-start)*180)];
    const tip=mix(b,c,.2+.80*weight),root=mix(b,a,weight);
    const detail=mix(tip,root,.07+.12*weight);
    if(previous){
     strip(previous.root,previous.tip,tip,root,accent,.45*weight);
     strip(previous.detail,previous.tip,tip,detail,pale,.77*weight);
     strip(previous.b,previous.line,mix(b,c,.058),b,accent,.58*weight);
     if(weight<.63&&j%3===1)face(previous.root,root,mix(b,a,1.26),pale,weight*.66);
    }
    previous={tip,root,detail,b,line:mix(b,c,.058)};
   }
  });
 }

 function strike(index,age){
  const slam=clip===2||clip===0&&index===2;
  const fade=1-age/.32;
  const at=solve(hits[index]);
  const edge=at.point(.743,index===1&&clip===0?-.32:.32);
  const center=clip===2?[edge[0],edge[1],.048]:edge;
  const dir=norm(sub(solve(hits[index]+.009).point(.75,0),solve(hits[index]-.009).point(.75,0)));
  const shavings=clip===1?9:6;
  for(let k=0;k<shavings;k++){
   const a=k*2.4+index*.83;
   const axis=norm(add(direction(a,.15+.42*Math.sin(3.7*k)),dir,.81));
   const width=mul(norm(cross(axis,Z)),(.017+.009*(k%3))*fade);
   const dist=(.39+.15*(k%4))*(1-fade**3);
   const tip=add(center,axis,dist);tip[2]+=.07-1.45*age*age;
   const tail=add(tip,axis,-fade*(.118+.03*k));
   face(add(tail,width),tip,sub(tail,width),k%2?pale:honey,fade**1.4);
  }
  if(age<.108){
   const size=.38*(1-age/.108);
   for(const axis of [Z,X,Y]){
    const p=add(center,axis,size),q=add(center,axis,-size);
    const width=mul(axis===Z?X:Z,size*.145);
    strip(p,add(center,width),q,sub(center,width),pale,.78*fade);
   }
   gfLight(toScene(center),.32,'#ffbb67',fade*.42);
  }
  if(!slam)return;
  const base=[edge[0],edge[1],.02];
  for(let k=0;k<(clip===2?9:4);k++){
   const yaw=2.4*k+.31;
   const heading=direction(yaw),out=direction(yaw+1.57);
   const length=(clip===2?1.53:.68)*(.58+.17*(k%3))*(1-fade**4);
   let last=base;
   for(let j=1;j<=3;j++){
    const p=add(add(base,heading,length*j/3),out,Math.sin(k+j*4)*length*.072);
    const w=mul(out,(4-j)*.016*fade);
    face(add(last,w),sub(last,w),p,j===1?pale:ember,.87*fade);
    last=p;
   }
   const rock=add(add(base,heading,length*.78),Z,age*(.32-age)*(11+5*(k%3)));
   const size=fade*(clip===2?1.28:1)*(.05+.025*(k%3));
   box(toScene(rock),[size,size*1.52,size*1.26],k%2?'#b17a55':'#716473',[axisToScene(out),axisToScene(heading),Z]);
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
 const basePose=pose,handWeapon=drawHandWeapon,baseGF=gfWeapon;
 pose=function(npc){return options.modern&&!npc?sampleNow.g:basePose(npc);};
 drawHandWeapon=function(w,R,d,...basis){
  if(options.modern&&w.id===heavyAxe)axe(R,d,sampleNow.edge);
  else handWeapon(w,R,d,...basis);
 };
 gfWeapon=function(...args){if(!options.modern&&options.effects)baseGF(...args);};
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
 if(!lab){
  const playback=new WeakMap(),paths=new Map();
  const starts=[0,.6,1.25],contact=[[.25,.85,1.5],[.25],[.65],[.25,.45,.65]];
  function state(actor,a){
   const prev=playback.get(actor);
   if(!a){
    if(!prev)return null;
    const elapsed=gfClock-prev.seen;
    if(elapsed<0||prev.time+elapsed>=prev.end){playback.delete(actor);return null;}
    return {...prev,time:prev.time+elapsed};
   }
   const id=a.combo?0:({heavy:1,leap:2,spin:3})[a.skill?.style];
   if(id===undefined){playback.delete(actor);return null;}
   const n=id===0?(a.index||0)%3:0;
   const start=starts[n],time=start+a.time;
   const same=prev&&prev.id===id&&prev.n===n&&time>=prev.time-.025&&gfClock-prev.seen<.16;
   const current={id,n,time,seen:gfClock,
    end:id===0?(starts[n+1]||1.95):tracks[id].at(-1)[0],
    anchors:same?prev.anchors:[]};
   playback.set(actor,current);
   return current;
  }
  function poseFor(rig,g){
   if(!rig.visible){playback.delete(rig.actor);return g;}
   const row=state(rig.actor,rig.action);
   if(!row)return g;
   clip=row.id;clock=row.time;female=rig.body==='f';
   const sample=solve(clock);
   sample.g.axe={sample,row,female};
   return sample.g;
  }
  function weaponFor(data,R,d,ang,origin){
   sampleNow=data.sample;
   const row=data.row;
   clip=row.id;clock=row.time;female=data.female;
   axe(R,d,transform(ang,sampleNow.edge));
   hits=contact[clip];
   axisToScene=p=>transform(ang,p);
   const base=sub(origin,axisToScene(sampleNow.origin));
   toScene=p=>add(base,axisToScene(p));
   if(windows[clip].some(([a,b])=>clock>=a&&clock<b+.19)){
    const key=clip*2+Number(female);
    if(!paths.has(key)){
     traceCache=new Map();
     buildTrace();
     paths.set(key,traceCache);
    }
    traceCache=paths.get(key);
    trail();
   }
   hits.forEach((hit,i)=>{
    const age=clock-hit;
    if(age<0||age>=.32||(!clip&&i!==row.n))return;
    const anchor=row.anchors[i]??={base,ang};
    axisToScene=p=>transform(anchor.ang,p);
    toScene=p=>add(anchor.base,axisToScene(p));
    strike(i,age);
   });
  }
  globalThis.EmberAxe={poseFor,weaponFor,drawMesh(R,d,e){axe(R,d,e,.36);},begin(){ribbons.length=0;}};
  return;
 }
 drawCombat=function(){
  ribbons.length=0;
  shadow(0,hero.y,.38,.33);
  if(options.modern){
   for(const leg of sampleNow.g.legs){
    const [x,y,z]=leg[2];
    if(z+sampleNow.g.hz+hero.hop<.12)shadow(x,y+hero.y,.163,.216);
   }
  }
  let front=0,back=0;
  if(options.modern&&options.effects)trail();
  hits.forEach((hit,i)=>{
   const age=clock-hit;
   if(age<0||age>=.32)return;
   const kick=Math.sin(Math.min(1,age/.089)*1.57)*(1-ramp(age,.069,.311));
   if(clip===3&&i===1)back=kick;else front=kick;
   if(!options.effects)return;
   if(options.modern)strike(i,age);
   else{
    const row=sequence[clip===0?i:0],plan=row.plans[clip===3?i:0];
    drawArenaBurst({age,duration:.33,attackStyle:plan.style,shape:plan.type,tint:plan.tint,
     x:plan.x,y:plan.y,r:plan.range||plan.radius,arc:plan.arc,angle:plan.angle,wid:heavyAxe,strikeIndex:plan.index});
   }
  });
  if(options.target){
   dummy(clip===2?3.17:1.52,front,1);
   if(clip===3)dummy(-1.52,back,-1);
  }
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
  buildTrace();
  restart();
 }
 function buildTrace(){
  traceCache.clear();
  windows[clip].forEach(([from,to],i)=>{
   const table=[];
   for(let k=0;k<=Math.ceil((to-from)*180);k++)table.push(bladePath(from+k/180,i===1?-1:1));
   traceCache.set(i,table);
  });
 }
 function update(){
  if(!sequence.length)return;
  const row=active(),a=row.a;
  t=gfClock=clock;
  a.time=clock-row.start;a.fired=a.time>=a.release;
  sampleNow=solve(clock);
  const modern=options.modern;
  const u=clip===2?cl((clock-a.release)/.37,0,1):0;
  hero.y=modern?sampleNow.origin[1]:clip===2?1.67*(1-(1-u)**2):clip===0&&a.fired?.21:0;
  hero.hop=modern?sampleNow.origin[2]:.94*Math.sin(Math.PI*u);
  action=a.time<=a.dur?a:modern?{kind:'slash',combo:true,time:0,dur:1,fired:true}:null;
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
   clock>hits.at(-1)?'Recuperação':clip===2&&clock>.25?'Voo':clip===3&&clock>.25?'Giro':
   row&&clock>row.start+row.a.release?'Recuperação':'Preparação')};
 }
 phaseBR='greatsword-stage';paused=true;heroOut=false;
 document.body.classList.remove('lobby-menu');
 for(const id of ['eclipseLobby','overlay','deviceSettingsBtn','mobileControls','freeWait','freeWaitFooter','brEnd','mapModal']){
  const element=$(id);if(element)element.hidden=true;
 }
 heightAt=()=>0;
 hero.x=hero.y=hero.a=hero.blend=hero.run=hero.hop=0;
 equipItem({kind:'weapon',id:heavyAxe,rank:0});
 wid=heavyAxe;weaponVisible=true;sheathed=false;
 meteorCameraCenter=()=>[0,clip===2?.67+.59*hero.y:clip===3?0:.37,clip===2?1.28+.27*hero.hop:1.03];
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
 window.AxeLab={read,select,seek,restart,
  toggle(){if(clock>=total)restart();playing=!playing;},
  frame(direction){seek(clock+direction/60);},
  configure(changes){Object.assign(options,changes);gfTrails.clear();update();}
 };
 requestAnimationFrame(tick);
})();
