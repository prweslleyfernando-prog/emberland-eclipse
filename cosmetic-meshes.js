(function cosmeticMeshes(){
 'use strict';

 const models={
  'aurora-vanguard':{hair:'#3c302d',face:'#c49a74',boot:'#ad997d',helm:'crest',chest:'sun',legs:'plate',ear:'#d49c56'},
  'astral-duelist':{hair:'#bdb5d2',face:'#ab785f',boot:'#a6a2c2',helm:'orbit',chest:'starlace',legs:'slant',ear:'#e9c68c'},
  'cinder-margrave':{hair:'#352a31',face:'#805344',boot:'#82706c',helm:'forge',chest:'rivets',legs:'plate',ear:'#ba783e'},
  'ember-warmaster':{hair:'#892e30',face:'#c5916f',boot:'#a8756f',helm:'horns',chest:'split',legs:'split',ear:'#e29858'},
  'jade-swordsman':{hair:'#302b30',face:'#b88459',boot:'#77816e',helm:'knot',chest:'robe',legs:'wrap',ear:'#a6d8ab'},
  'veil-assassin':{hair:'#d6c9db',face:'#a58485',boot:'#737088',helm:'veil',chest:'scales',legs:'slant',ear:'#c0b7eb'}
 };

 function face(a,b,c,color){tri(a,b,c,color);tri(c,b,a,color);}
 function panel(a,b,c,d,color){face(a,b,c,color);face(a,c,d,color);}
 function edge(a,b,width,color){segment(a,b,width,width,color,Z);}
 function crest(p,r,col,shade){
  const mid=[p[0],p[1],p[2]+r];
  tip(p,mid,r*.64,col);tip(p,[p[0],p[1],p[2]-r],r*.64,shade);
 }

 function character(s,model,p,B,compact,covered=false){
  const {main:m,accent:a,leg:l,cloak:k}=s;
  const head=(x,y,z,size,col)=>{if(!covered||z<.65)B(x,y,z,size,col);};
  const front=(x,y,z)=>p(x,y,z);
  const collar=(side,rise,sideColor)=>tip(p(side*.24,-.01,.45),p(side*.51,-.07,rise),.14,sideColor);
  if(!covered)switch(model.helm){
   case 'crest':
    head(0,-.02,1.02,[.41,.35,.12],model.hair);
    tip(p(0,-.13,1.04),p(.02,.16,1.32),.19,a);
    for(const d of [-1,1]){head(d*.17,.11,.87,[.10,.23,.16],m);collar(d,.64,a);head(d*.32,.03,.47,[.20,.29,.08],k);}
    break;
   case 'orbit':
    head(0,-.035,1.027,[.39,.35,.11],model.hair);
    for(const d of [-1,1]){
     edge(p(d*.17,.12,.96),p(d*.26,-.015,1.10),.05,a);
     edge(p(d*.26,-.015,1.10),p(d*.15,-.16,1.17),.037,a);
    }
    if(!compact)edge(p(.13,-.20,.91),p(.27,-.29,.36),.12,model.hair);
    collar(-1,.61,k);crest(p(.06,.22,.39),.11,a,m);
    break;
   case 'forge':
    head(0,.207,.82,[.40,.10,.26],m);
    head(0,.258,.86,[.26,.014,.04],a);
    head(0,.22,1.02,[.14,.085,.20],model.boot);
    tip(p(-.33,-.05,.53),p(-.58,-.17,.73),.19,k);
    collar(1,.51,m);
    for(const x of [-.12,0,.12])if(!compact)head(x,.266,.76,[.046,.018,.071],model.boot);
    break;
   case 'horns':
    head(0,-.02,1.05,[.43,.36,.13],m);
    for(const d of [-1,1])tip(p(d*.19,-.03,1.09),p(d*.33,-.14,1.21),.09,a);
    head(-.17,.13,.92,[.12,.13,.20],model.hair);
    head(.19,-.11,.93,[.10,.21,.20],model.hair);
    collar(1,.75,k);collar(-1,.53,l);
    break;
   case 'knot':
    head(0,-.03,1.026,[.40,.37,.10],model.hair);
    tip(p(.07,-.15,1.04),p(.09,-.30,1.19),.12,model.hair);
    head(0,.187,.93,[.37,.028,.055],a);
    if(!compact)edge(p(.16,-.18,.83),p(.33,-.23,.56),.076,k);
    break;
   case 'veil':
    head(0,.185,.75,[.34,.070,.15],m);
    head(0,-.02,1.019,[.39,.36,.15],model.hair);
    head(.12,.176,.90,[.16,.032,.17],model.hair);
    for(const d of [-1,1]){
     collar(d,.59,a);
     if(!compact)edge(p(d*.135,-.17,.83),p(d*.22,-.30,.41),.086,model.hair);
    }
    break;
  }
  if(covered){
   if(model.helm==='crest')for(const d of [-1,1]){collar(d,.64,a);head(d*.32,.03,.47,[.20,.29,.08],k);}
   if(model.helm==='orbit'){collar(-1,.61,k);crest(p(.06,.22,.39),.11,a,m);}
   if(model.helm==='forge'){tip(p(-.33,-.05,.53),p(-.58,-.17,.73),.19,k);collar(1,.51,m);}
   if(model.helm==='horns'){collar(1,.75,k);collar(-1,.53,l);}
   if(model.helm==='veil')for(const d of [-1,1])collar(d,.59,a);
  }
  if(!compact&&!covered){
   for(const d of [-1,1])head(d*.193,.155,.77,[.044,.038,.067],model.ear);
   if(model.helm==='crest')edge(p(-.12,.205,.91),p(.12,.205,.91),.026,model.hair);
   if(model.helm==='orbit')head(.13,.219,.80,[.030,.010,.025],model.ear);
   if(model.helm==='horns')edge(p(.08,.223,.90),p(.117,.223,.80),.018,a);
   if(model.helm==='knot'){
    edge(p(-.104,.201,.76),p(.104,.201,.76),.027,model.hair);
    tip(p(.012,.197,.71),p(.003,.204,.65),.055,model.hair);
   }
   if(model.helm==='veil')head(-.08,.225,.851,[.092,.013,.027],a);
  }
  switch(model.chest){
   case 'sun':
    panel(front(-.23,.193,.47),front(.23,.193,.47),front(.16,.205,.22),front(-.16,.205,.22),'#d9d3c4');
    crest(p(0,.223,.35),.12,a,m);
    break;
   case 'starlace':
    for(const d of [-1,1])edge(front(d*.19,.193,.45),front(0,.224,.15),.049,k);
    break;
   case 'rivets':
    panel(front(-.24,.19,.49),front(.24,.19,.49),front(.19,.22,.25),front(0,.24,.15),k);
    if(!compact)for(const d of [-1,1])head(d*.165,.221,.34,[.065,.035,.065],a);
    break;
   case 'split':
    for(const d of [-1,1]){
     panel(front(d*.035,.228,.49),front(d*.23,.184,.43),front(d*.22,.19,.20),front(d*.075,.228,.25),k);
     tip(p(d*.14,.086,.13),p(d*.31,.12,-.21),.13,l);
    }
    break;
   case 'robe':
    panel(front(-.22,.196,.47),front(.24,.196,.09),front(.15,.217,.05),front(-.26,.212,.38),a);
    if(!compact)for(const d of [-1,1])head(d*.14,.21,-.08,[.066,.036,.21],d>0?k:a);
    break;
   case 'scales':
    for(let i=0;i<3;i++)head(0,.181+i*.012,.23+i*.083,[.32-i*.043,.051,.064],i%2?k:l);
    break;
  }
 }

 function footwear(model,foot,knee,dir,basis,a,compact){
  const [right,forward,up]=basis;
  const shin=add(knee,forward,.11);
  if(model.legs==='plate')box(shin,[.19,.046,.23],model.boot,basis);
  else if(model.legs==='split')tip(add(shin,up,-.10),add(shin,up,.16),.11,model.boot);
  else if(model.legs==='wrap')box(add(foot,up,.16),[.21,.26,.045],model.boot,basis);
  else edge(add(shin,right,-.075),add(add(shin,right,.07),up,.10),.06,model.boot);
  if(!compact)box(add(foot,up,.075),[.19,.105,.028],a,[right,dir,up]);
 }

 function drawBack(item,g,actor,world,loc,compact){
  const glow=item.main,shade=item.accent;
  const sway=Math.sin(t*3+(actor.phase||0)*6)*(.025+.035*(actor.blend||0));
  const p=(x,y,z)=>world(loc(x,y,z));
  if(['royal','shadow','traveler'].includes(item.id)){
   const length=item.id==='royal'?.69:item.id==='shadow'?.52:.36;
   const width=item.id==='royal'?.35:.28;
   const lower=(x,z)=>p(x+sway,-.35-(actor.blend||0)*.10,z);
   const neck=p(0,-.20,.50),left=p(-.255,-.21,.47),right=p(.255,-.21,.47);
   const bottom=-length+.30,center=lower(0,bottom+.055),l=lower(-width,bottom),r=lower(width,bottom);
   const hinge=p(0,-.27,.12);
   panel(left,neck,hinge,p(-.29,-.28,.10),glow);
   panel(neck,right,p(.29,-.28,.10),hinge,shade);
   panel(p(-.29,-.28,.10),hinge,center,l,glow);
   panel(hinge,p(.29,-.28,.10),r,center,glow);
   if(item.id==='royal'){
    edge(l,center,.024,shade);edge(center,r,.024,shade);
    crest(p(0,-.29,.22),.09,shade,glow);
   }else if(item.id==='shadow'){
    face(l,lower(-.20,bottom-.14),lower(-.09,bottom+.04),shade);
    face(r,lower(.14,bottom-.16),center,shade);
   }else if(!compact){
    panel(p(.093,-.291,.24),p(.172,-.288,.22),p(.159,-.314,.085),p(.078,-.31,.092),shade);
    edge(p(-.18,-.28,.29),p(-.12,-.30,.10),.016,shade);
   }
   return;
  }
  for(const side of [-1,1]){
   const w=(x,y,z)=>p(side*x,y-Math.max(0,x-.12)*sway*2,z+sway*x);
   const root=w(.13,-.20,.43);
   if(item.id==='angel'){
    const elbow=w(.46,-.25,.76);
    edge(root,elbow,.085,shade);
    for(let i=0;i<(compact?4:6);i++){
     const q=i/(compact?3:5);
     const a=w(.31+q*.18,-.26,.58+q*.18),b=w(.44+q*.13,-.28,.68+q*.15),
       c=w(.49+q*.50,-.33,.20+q*.49),d=w(.40+q*.50,-.34,.16+q*.45);
     panel(a,b,c,d,i%2?glow:shade);face(b,w(.56+q*.36,-.31,.42+q*.39),c,glow);
    }
   }else if(item.id==='demon'){
    const joint=w(.49,-.26,.73),claw=w(.97,-.34,.76),mid=w(.73,-.39,.42),low=w(.56,-.40,.105);
    face(root,joint,mid,shade);face(joint,claw,mid,glow);face(root,mid,low,glow);
    face(root,low,w(.20,-.33,.03),shade);
    for(const point of [claw,mid,low])edge(joint,point,.031,shade);
    tip(claw,w(1.05,-.35,.81),.035,glow);
   }else if(item.id==='dragon'){
    const joint=w(.47,-.30,.64),peak=w(.84,-.39,.82),fin=w(1,-.40,.44);
    panel(root,joint,fin,w(.47,-.43,.17),shade);
    face(joint,peak,fin,glow);
    const count=compact?3:5;
    for(let i=0;i<count;i++){
     const q=i/(count-1),x=.35+q*.43,z=.35+q*.23;
     face(w(x,-.39,z+.20),w(x+.21,-.44,z+.02),w(x+.01,-.46,z-.115),i%2?shade:glow);
    }
    edge(root,joint,.065,glow);
   }else if(item.id==='crystal'){
    const count=compact?3:5;
    for(let i=0;i<count;i++){
     const q=i/(count-1);
     const pearl=w(.18+q*.19,-.28,.39+q*.21),a=w(.40+q*.22,-.39,.10+q*.41),b=w(.59+q*.35,-.43,.22+q*.65);
     face(pearl,a,b,glow);face(pearl,b,w(.45+q*.27,-.49,.34+q*.36),shade);
    }
   }else{
    const count=compact?3:4;
    for(let i=0;i<count;i++){
     const q=i/(count-1),mid=w(.55+q*.14,-.33,.27+q*.35),
       end=w(.79+q*.19,-.43,.07+q*.53);
     panel(root,w(.32+q*.20,-.24,.51+q*.24),end,mid,i%2?glow:shade);
     if(!compact)face(mid,end,w(.91+q*.10,-.47,.12+q*.49+sway),glow);
    }
   }
  }
 }
 globalThis.EmberCosmeticMeshes={models,character,footwear,drawBack};
})();
