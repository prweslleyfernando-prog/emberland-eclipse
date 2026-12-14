(function premiumArt(){
 'use strict';

 const models={
  'eclipse-knight':{face:'#977461',hair:'#24212c',boot:'#6e627e',legs:'plate'},
  'ash-sovereign':{face:'#9a6858',hair:'#332525',boot:'#73544b',legs:'split'},
  'celestial-warden':{face:'#ad795c',hair:'#6c5354',boot:'#c6ac7d',legs:'plate'},
  'spectral-lord':{face:'#6d9995',hair:'#27393b',boot:'#58766f',legs:'slant'}
 };
 const metals={
  eclipse:['#282535','#52475c','#8d8294','#b48ad3','#d6a9f1'],
  ash:['#302329','#65423e','#815d4d','#d76742','#ffb56c'],
  celestial:['#bcb8a6','#7b7d83','#eddfbe','#c5a370','#fff3d3'],
  spectral:['#2f4347','#50676a','#819c96','#75b8a7','#b4e5d1']
 };
 const cosmeticLevel=()=>globalThis.EmberPresentation?.quality.cosmetics??.55;
 const state=new WeakMap();
 let lightTime=-1,lights=0;
 function glow(pos,radius,color,strength){
  if(lightTime!==t){lightTime=t;lights=0;}
  if(lights>=12)return;
  lights++;gfLight(pos,radius,color,strength);
 }
 function line(a,b,width,col){segment(a,b,width,width,col,Z);}
 function leaf(p,a,b,c,color){tri(p(...a),p(...b),p(...c),color);}
 function sheet(a,b,c,col){tri(a,b,c,col);tri(c,b,a,col);}
 function sheetQuad(a,b,c,d,col){sheet(a,b,c,col);sheet(a,c,d,col);}

 // Beveled metal plates are built in the existing pose basis.
 function plate(p,profile,depth,bevel,front,edge,recess){
  const mid=profile.reduce((sum,[x,z])=>[sum[0]+x/profile.length,sum[1]+z/profile.length],[0,0]);
  const outer=profile.map(([x,z])=>p(x,depth-bevel,z));
  const inner=profile.map(([x,z])=>p(x+(mid[0]-x)*.20,depth,z+(mid[1]-z)*.20));
  const crown=p(mid[0],depth+bevel*.42,mid[1]);
  for(let i=0;i<outer.length;i++){
   const j=(i+1)%outer.length;
   tri(crown,inner[j],inner[i],i%2?front:recess);
   quad(outer[i],inner[i],inner[j],outer[j],edge);
  }
 }
 function jewel(p,x,y,z,w,h,a,b){
  const mid=p(x,y+.026,z);
  const shape=[p(x,y,z+h),p(x+w,y,z),p(x,y,z-h),p(x-w,y,z)];
  for(let i=0;i<4;i++)tri(shape[i],shape[(i+1)%4],mid,i%2?a:b);
 }
 function helm(p,b,variant,colors,compact){
  const [base,iron,edge,rune,bright]=colors;
  switch(variant){
   case 'eclipse':
    plate(p,[[-.235,.99],[-.19,.76],[0,.69],[.19,.76],[.235,.99]],.279,.037,base,edge,iron);
    b(0,-.025,.994,[.46,.39,.15],base);
    for(const s of [-1,1]){
     tip(p(.18*s,-.025,1.02),p(.32*s,-.13,1.152),.115,iron);
     line(p(.040*s,.307,.891),p(.165*s,.288,.925),.022,bright);
     line(p(.11*s,.292,.774),p(.173*s,.267,.815),.013,edge);
    }
    break;
   case 'ash':
    plate(p,[[-.24,1.00],[-.18,.72],[.11,.72],[.226,.88],[.203,1.035]],.277,.041,base,iron,'#473030');
    for(const [x,h] of [[-.17,.22],[-.055,.29],[.08,.20],[.181,.18]])
     tip(p(x,-.045,1.00),p(x*1.32,-.10,1.00+h),.10,iron);
    b(0,.295,.917,[.23,.026,.028],bright);
    for(const x of [-.093,0,.093])b(x,.291,.796,[.030,.025,.076],iron);
    break;
   case 'celestial':
    plate(p,[[-.213,.951],[-.135,.758],[0,.711],[.135,.758],[.213,.951],[0,1.033]],.269,.038,'#ddd0b5',rune,'#afa8a0');
    for(const s of [-1,1]){
     const ridge=[[.07*s,-.085,1.03],[.22*s,-.11,1.084],[.25*s,-.13,1.232],[.10*s,-.14,1.178]];
     for(let i=0;i<ridge.length-1;i++)line(p(...ridge[i]),p(...ridge[i+1]),.027,edge);
     line(p(.045*s,.294,.886),p(.141*s,.273,.908),.018,'#6f646a');
    }
    jewel(p,0,.282,.991,.046,.061,rune,edge);
    break;
   case 'spectral':
    plate(p,[[-.245,.999],[-.236,.774],[-.09,.704],[.16,.762],[.243,.905],[.173,1.035]],.265,.034,base,edge,iron);
    tip(p(-.13,-.065,1.066),p(-.25,-.24,1.192),.20,base);
    b(.067,.295,.883,[.13,.027,.027],rune);
    b(-.115,.28,.887,[.09,.026,.019],bright);
    if(!compact)line(p(-.224,.093,.804),p(-.241,-.16,.637),.059,base);
    break;
  }
 }
 function skin(spec,p,b,compact,covered){
  const colors=metals[spec.variant],[base,iron,edge,rune,bright]=colors;
  const eclipse=spec.variant==='eclipse',ash=spec.variant==='ash',celestial=spec.variant==='celestial';
  const spectral=!eclipse&&!ash&&!celestial,level=cosmeticLevel();
  if(!covered)helm(p,b,spec.variant,colors,compact);
  const profile=eclipse?[[-.29,.51],[-.26,.25],[0,.095],[.26,.25],[.29,.51],[0,.59]]:
   ash?[[-.32,.48],[-.23,.10],[.13,.11],[.28,.24],[.26,.54],[-.08,.57]]:
   celestial?[[-.24,.51],[-.22,.31],[0,.11],[.22,.31],[.24,.51],[0,.61]]:
   [[-.26,.52],[-.25,.26],[-.07,.09],[.20,.15],[.251,.45],[.08,.54]];
  plate(p,profile,.213,.052,base,edge,iron);
  jewel(p,0,.261,.36,celestial?.08:.055,.10,rune,edge);
  for(const s of [-1,1]){
   const wing=celestial?.405:ash&&s===-1?.50:.40,z=ash&&s===-1?.63:.53;
   leaf(p,[s*.20,.105,.50],[s*.215,-.16,.56],[s*wing,-.09,z+.095],edge);
   leaf(p,[s*.20,.105,.50],[s*wing,-.09,z+.095],[s*wing,.075,z-.03],iron);
   leaf(p,[s*.20,.105,.50],[s*wing,.075,z-.03],[s*.34,.12,.37],base);
   if(!compact){
    line(p(s*.112,.247,.373),p(s*.203,.217,.482),.021,rune);
    line(p(s*.199,.204,.48),p(s*.264,.171,.52),.016,edge);
    const y=celestial?.178:.189;
    plate(p,[[s*.094,.092],[s*.078,-.08],[s*.225,-(spectral?.165:.11)],[s*.269,.06]],y,.024,iron,edge,base);
   }
  }
  if(ash){
   leaf(p,[-.21,.10,.49],[-.48,.055,.63],[-.49,-.125,.55],'#60413e');
   tip(p(-.365,-.054,.57),p(-.53,-.19,.73),.095,iron);
   if(!compact){
    const fault=[[.178,.221,.477],[.105,.252,.407],[.134,.246,.305],[.074,.237,.267]];
    for(let i=1;i<fault.length;i++)line(p(...fault[i-1]),p(...fault[i]),.019,bright);
   }
  }else if(celestial){
   for(const s of [-1,1]){
    leaf(p,[s*.19,.052,.48],[s*.31,-.08,.615],[s*.42,-.055,.505],edge);
    leaf(p,[s*.09,.180,.115],[s*.23,.176,.10],[s*.21,.153,-.22],iron);
    leaf(p,[s*.09,.180,.115],[s*.21,.153,-.22],[s*.103,.167,-.11],base);
   }
  }else if(spectral){
   for(const [i,s] of [-1,1].entries()){
    leaf(p,[s*.15,-.19,.55],[s*.34,-.23,.38],[s*(.27+i*.03),-.23,.16-i*.06],iron);
    if(!compact)leaf(p,[s*.19,.172,.22],[s*.246,.176,.14],[s*.216,.154,-.14-i*.052],base);
   }
  }
  if(level<=0||compact)return;
  const pulse=.52+.35*Math.sin(t*(ash?4.2:2.8));
  const lit=p(0,.28,.365);
  glow(lit,.16,bright,pulse*(level>.6?.47:.29));
  if(ash){
   for(const s of [-1,1]){
    const q=(t*.53+(s+1)*.20)%1;
    const ember=p(s*(.22+q*.12),.083,.30+q*.43);
    glow(ember,.037,bright,(1-q)*.38);
   }
  }else if(spectral){
   glow(p(-.23,-.103,.54),.11,rune,pulse*.34);
  }else if(celestial){
   if(!covered)glow(p(0,.19,1.015),.096,bright,pulse*.25);
  }else{
   const mark=(Math.floor(t*5)%3)-1;
   glow(p(mark*.132,.233,.49),.065,rune,pulse*.42);
  }
 }

 function motion(actor,rig){
  const intent=actor===hero?cosEmote:actor.netDance;
  const dance=!!intent&&intent.until>t;
  const attack=rig.action||rig.channel;
  const dodge=rig.action?.kind==='dive'||actor.cosmeticRoll;
  const stride=cl(actor.blend||0,0,1),run=cl(actor.run||0,0,1);
  let cache=state.get(actor);
  if(!cache||Math.abs(t-cache.time)>1){cache={time:t,angle:actor.a||0,air:stride,turn:0,lean:0};state.set(actor,cache);}
  if(t!==cache.time){
   const dt=cl(t-cache.time,0,.08),a=actor.a||0,delta=Math.atan2(Math.sin(a-cache.angle),Math.cos(a-cache.angle));
   const slide=cl(delta/Math.max(.018,dt)*.071,-.24,.24);
   cache.turn+=(slide-cache.turn)*(1-Math.exp(-dt*8));
   cache.air+=(stride+(dodge?.41:0)-cache.air)*(1-Math.exp(-dt*(stride>.1?9:5)));
   cache.lean+=(Number(!!dodge)-cache.lean)*(1-Math.exp(-dt*11));
   cache.angle=a;cache.time=t;
  }
  return {dance,attack:!!attack,dodge,stride,run,air:cache.air,turn:cache.turn,lean:cache.lean};
 }
 function wing(item,p,m,compact){
  const stage=phaseBR==='lobby'||phaseBR==='victory'||phaseBR.endsWith('-stage');
  const fan=item.variant==='celestial',bat=item.variant==='infernal',dragon=item.variant==='draconic';
  const palette=fan?['#eee1be','#c2ac83','#957550']:bat?['#974d42','#6f3c39','#d08a5d']:
    dragon?['#618c7e','#355654','#aaab86']:['#8accc0','#497782','#b7ddcb'];
  const [pale,tone,bone]=palette,beat=Math.sin(t*(1.37+m.run*3.1));
  const spread=(stage?1:.76)*(m.attack?.76:1)*(1-.34*m.lean)*(1+.09*Number(m.dance)*beat);
  const tuck=(m.air*.23+m.lean*.30+m.attack*.10);
  for(const sign of [-1,1]){
   const lift=beat*(fan?.045:bat?.065:.050)+m.dance*.12+m.lean*.086;
   const anchor=p(sign*.135,-.23,.385);
   const w=(x,y,z)=>p(sign*(.135+(x-.135)*spread),y-tuck*(x-.10)+m.turn*sign*.19,z+lift*(x-.12));
   const elbow=w(.38,-.38,.59);
   if(fan){
    const count=compact?4:7;
    for(let i=0;i<count;i++){
     const f=i/(count-1),tip=w(.35+f*.66,-.48-.13*f,.13+.77*f);
     const base=w(.22+f*.18,-.38,.32+.20*f),ridge=w(.38+f*.32,-.49,.39+.34*f);
     sheetQuad(base,ridge,w(.39+f*.60,-.51,.225+.71*f),tip,i%2?pale:tone);
     if(!compact)sheet(base,tip,w(.28+f*.25,-.45,.21+.23*f),pale);
    }
   }else if(bat){
    const crown=w(.56,-.46,.71),claw=w(.98,-.56,.94),outer=w(1.16,-.65,.44),low=w(.75,-.68,.18);
    const fold=w(.54,-.57,.33);
    sheet(anchor,elbow,fold,tone);sheet(elbow,crown,fold,pale);
    sheet(crown,claw,fold,tone);sheet(claw,outer,fold,pale);sheet(fold,outer,low,tone);
    if(!compact){line(crown,outer,.027,bone);line(elbow,low,.024,bone);tip(claw,w(1.025,-.59,1.00),.038,bone);}
   }else if(dragon){
    sheetQuad(anchor,elbow,w(.98,-.59,.74),w(.57,-.59,.19),tone);
    const count=compact?3:5;
    for(let i=0;i<count;i++){
     const q=i/(count-1),x=.33+.55*q,z=.39+.34*q;
     const a=w(x,-.46,z+.12),b=w(x+.21,-.58,z+.04),c=w(x+.072,-.62,z-.21);
     sheet(a,b,c,i%2?tone:pale);
     if(!compact)sheet(a,c,w(x-.04,-.525,z-.12),bone);
    }
   }else {
    const count=compact?3:4;
    for(let i=0;i<count;i++){
     const f=i/(count-1),ridge=w(.41+.42*f,-.56,.20+.58*f),end=w(.56+.50*f,-.68,.05+.62*f);
     sheetQuad(anchor,w(.29+.26*f,-.38,.43+.22*f),end,ridge,i%2?pale:tone);
     if(!compact)sheet(ridge,end,w(.65+.43*f,-.70,.07+.54*f),pale);
    }
    if(!compact&&cosmeticLevel()>.6)glow(w(.70,-.64,.41),.12,bone,.25);
   }
   if(!compact)line(anchor,elbow,.048,bone);
  }
 }
 function cape(item,p,m,compact){
  const royal=item.variant==='royal',ash=item.variant==='ash';
  const [main,trim]=[item.main,item.accent],shadow=royal?'#672c3d':ash?'#322c32':'#382b4b';
  const wave=(m.dance?.050:.025)*Math.sin(t*3.3),swing=m.turn+wave;
  const length=royal?.98:ash?.73:.89;
  const n=compact?2:3;
  const levels=[0,.32,.69,1];
  function at(u,v){
   const w=.242+v*(royal?.13:.074), bend=v*v;
   const tail=ash?(.097*Math.cos(u*8.5))*bend:royal?.08*Math.abs(u)*bend:.23*(1-Math.abs(u))**3*bend;
   return p(u*w+swing*bend,-.232-v*.16-m.air*.31*bend-m.lean*.16*v,.49-v*length+m.air*.19*bend+tail);
  }
  for(let j=0;j<n;j++){
   const v=levels[j],next=j===n-1?1:levels[j+1];
   const step=compact?1:.5;
   for(let u=-1;u<1;u+=step){
    sheetQuad(at(u,v),at(u+step,v),at(u+step,next),at(u,next),u>=0&&j>0?shadow:main);
   }
  }
  if(compact)return;
  for(const sign of [-1,1]){
   line(at(sign,.08),at(sign,.43),.017,trim);
   line(at(sign,.43),at(sign,1),.017,trim);
   line(at(sign,1),at(sign*.5,1),.019,trim);
   line(at(sign*.5,1),at(0,1),.019,trim);
   if(royal)line(at(sign*.76,.35),at(sign*.76,.87),.012,trim);
  }
  const stamp=at(0,.53),a=at(-.28,.58),b=at(.28,.58),c=at(0,.75),rim=add(stamp,[0,0,.071]);
  sheet(a,b,c,trim);sheet(a,rim,b,trim);
  if(!royal&&!ash){sheet(at(-.20,.62),at(0,.58),at(.20,.62),shadow);}
 }
 function back(item,g,actor,world,loc,compact,rig){
  const point=(x,y,z)=>world(loc(x,y,z));
  const kinetic=motion(actor,rig);
  if(item.category==='cape')cape(item,point,kinetic,compact);
  else wing(item,point,kinetic,compact);
 }
 window.EmberPremiumArt=Object.freeze({models,skin,back});
})();
