(function(){
 'use strict';

 const tau=Math.PI*2,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
 const blend=(a,b,k)=>a+(b-a)*k;
 const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
 const loop=x=>x-Math.floor(x);
 // Distance per cycle, planted fraction, foot clearance, pelvis rise, breathing speed/amplitude, and fall style.
 const gait={
  skeleton:[1.10,.61,.16,.040,1.8,.020,'collapse'],
  archer:[.96,.69,.12,.023,1.6,.014,'back'],
  wraith:[1.25,.60,.10,.06,1.29,.043,'dissolve'],
  cursed:[1.31,.68,.15,.041,1.46,.016,'kneel'],
  wolf:[1.60,.55,.16,.043,2.5,.013,'side'],
  boar:[1.16,.66,.13,.035,1.72,.014,'forward'],
  stone:[1.00,.72,.125,.025,1.15,.012,'collapse'],
  golem:[1.28,.72,.154,.053,1.25,.016,'kneel'],
  spider:[.87,.66,.185,.025,1.58,.018,'curl'],
  amphibian:[1.02,.65,.14,.043,1.90,.025,'curl'],
  vine:[.93,.72,.17,.055,1.4,.021,'wither'],
  devourer:[1.31,.69,.17,.075,1.13,.028,'forward'],
  hellhound:[1.66,.49,.24,.071,2.73,.015,'side'],
  flame:[1.12,.60,.12,.09,2.15,.045,'dissolve'],
  magma:[1.04,.71,.18,.024,1.38,.014,'curl'],
  ashdemon:[1.28,.62,.21,.07,1.77,.025,'forward'],
  king:[1.28,.69,.14,.041,1.20,.014,'kneel'],
  titan:[1.67,.76,.18,.057,.87,.015,'collapse'],
  hydra:[1.50,.67,.18,.061,1.04,.025,'side'],
  ashlord:[1.51,.58,.23,.092,1.85,.024,'forward'],
  guardian:[1.42,.74,.16,.055,1.06,.019,'kneel']
 };
 const pawOrder={
  wolf:[0,.54,.49,.04],boar:[0,.50,.74,.24],hellhound:[0,.36,.43,.83],
  devourer:[0,.51,.26,.78],hydra:[0,.50,.31,.81]
 };
 // Authored body and arm keys. Torso lean, torso twist, knees, then reach/lift/sweep per hand, neck accent.
 // Values apply at the loaded pose, the actual combat release, and the follow-through.
 const moves={
  slash:[[-.10,-.27,.07,-.16,.29,.17,.08,-.04,-.04,-.09],[.14,.29,.04,.38,.12,-.32,-.09,.24,-.04,.06],[.09,.40,.06,.21,-.13,-.36,-.13,.07,-.05,.09]],
  arrow:[[.02,-.28,.055,-.42,.31,-.17,.38,.30,.085,-.03],[.06,-.16,.04,-.12,.24,.02,.43,.30,.08,.02],[-.04,-.13,.06,-.19,.16,.10,.28,.20,.04,-.07]],
  veil:[[-.08,.13,.05,-.18,.29,.27,-.17,.17,-.25,-.13],[.13,-.18,-.045,.38,.40,-.18,.24,.29,.19,.15],[.045,-.08,.055,.13,.18,-.15,.13,.06,.15,.06]],
  shield:[[.07,-.24,.12,-.16,-.03,.04,.35,.13,.13,-.08],[.13,-.26,.17,-.09,-.13,.08,.42,.23,.19,-.11],[.08,-.21,.13,-.1,-.08,.06,.36,.18,.13,-.07]],
  cleave:[[-.13,-.35,.09,-.18,.58,.27,.07,.08,.03,.03],[.20,.39,.12,.44,-.01,-.38,-.1,.25,-.10,.12],[.18,.53,.15,.20,-.18,-.42,-.12,.18,-.12,.10]],
  bite:[[-.10,.04,.12,-.12,.10,-.02,0,0,0,-.31],[.22,-.03,.045,.36,-.15,-.16,.13,0,0,.51],[.11,.04,.08,.22,-.03,.04,.08,0,0,.16]],
  pounce:[[-.16,0,.19,-.18,-.1,0,0,0,0,-.33],[.25,.01,-.075,.48,.28,0,0,0,0,.55],[.18,-.04,.16,.23,-.13,0,0,0,0,.26]],
  knuckle:[[-.07,-.30,.15,-.28,.21,.10,.03,.09,0,-.05],[.22,.29,.16,.52,-.29,-.09,-.08,.17,0,.11],[.22,.32,.22,.45,-.18,-.16,-.13,.06,0,.09]],
  brace:[[.11,.04,.13,.18,.19,-.05,.18,.19,.05,.02],[.15,0,.20,.28,.22,-.083,.25,.25,.083,-.08],[.15,0,.17,.21,.15,-.05,.21,.15,.05,-.08]],
  stomp:[[-.18,.16,.08,-.12,.62,.17,-.14,.55,-.17,-.03],[.25,-.05,.24,.41,-.28,.06,.35,-.20,-.01,.19],[.25,0,.29,.24,-.36,.06,.24,-.33,-.02,.14]],
  sting:[[-.04,.08,.12,-.12,.09,0,0,0,0,-.27],[.21,.04,.09,.35,-.09,0,0,0,0,.38],[.16,.08,.17,.17,-.16,0,0,0,0,.21]],
  tongue:[[-.13,-.055,.16,-.12,.04,0,0,0,0,-.29],[.19,.05,.075,.53,.05,0,0,0,0,.44],[.12,-.04,.12,.30,-.11,0,0,0,0,.20]],
  thorn:[[-.13,-.23,.07,-.24,.26,.16,-.08,.12,-.12,-.07],[.23,.27,.13,.48,.23,-.23,.11,.19,.02,.16],[.19,.36,.12,.28,.10,-.24,.11,.14,-.09,.10]],
  venom:[[-.13,-.09,.11,-.18,.12,.09,-.09,.03,-.09,-.23],[.16,.12,.08,.37,.13,-.12,.08,.10,.07,.39],[.11,.03,.16,.20,.01,.02,.12,.06,0,.19]],
  swallow:[[-.15,-.16,.18,-.18,.17,.11,-.12,.12,-.11,-.40],[.24,.22,.22,.33,-.18,-.12,.15,-.13,.15,.51],[.29,.15,.31,.21,-.21,-.15,.08,-.18,.09,.34]],
  ember:[[-.11,.22,.01,-.17,.45,.21,-.05,.11,-.05,-.13],[.15,-.27,-.08,.44,.35,-.23,.09,.18,.13,.16],[.07,-.22,.025,.34,.13,-.20,.05,.17,.14,.07]],
  pincer:[[-.06,.14,.073,-.13,.18,.24,-.13,.18,-.24,-.12],[.16,-.06,.06,.42,-.13,-.21,.35,-.11,.16,.14],[.11,-.12,.09,.26,-.07,-.14,.22,-.05,.13,.13]],
  burst:[[-.16,.11,.06,-.17,.44,.27,-.14,.50,-.24,-.04],[.12,-.08,.17,.41,.36,.19,.36,.31,-.15,.18],[.14,.01,.24,.27,.13,.15,.19,.09,-.12,.10]],
  ram:[[-.10,-.20,.18,-.12,.17,.11,-.22,-.09,-.06,-.24],[.32,.18,.17,.56,.22,-.23,.28,.12,.14,.21],[.31,.31,.25,.28,-.04,-.28,.23,.02,.23,.21]],
  crusher:[[-.23,-.43,.08,-.27,1.57,.37,.16,.10,.10,-.10],[.36,.27,.33,.64,-.30,-.18,-.07,.27,-.15,.23],[.33,.39,.39,.45,-.36,-.24,.02,.16,-.13,.20]],
  quake:[[-.24,0,.09,-.23,1.57,.48,-.24,1.57,-.48,-.12],[.34,0,.39,.45,-.30,.06,.45,-.30,-.06,.31],[.29,0,.42,.29,-.37,.06,.30,-.37,-.06,.29]],
  seismic:[[-.15,.42,.18,.14,.05,.10,-.32,.55,-.23,-.09],[.24,-.43,.27,.01,.38,.21,.65,-.22,.38,.25],[.17,-.51,.32,-.05,.17,.21,.44,-.24,.45,.21]],
  hydraBite:[[-.08,.04,.10,0,0,0,0,0,0,-.47],[.14,-.07,.10,0,0,0,0,0,0,.66],[.09,.02,.14,0,0,0,0,0,0,.34]],
  hydraSpit:[[-.055,-.05,.06,0,0,0,0,0,0,-.32],[.075,.08,.10,0,0,0,0,0,0,.32],[-.035,.04,.08,0,0,0,0,0,0,.12]],
  mire:[[-.04,.02,.14,0,0,0,0,0,0,-.39],[.13,.09,.18,0,0,0,0,0,0,.46],[.08,-.09,.24,0,0,0,0,0,0,.36]],
  flameCut:[[-.21,-.51,.15,-.27,.76,.45,-.11,.10,-.04,-.17],[.31,.43,.24,.59,.23,-.63,.28,.21,.26,.19],[.27,.56,.35,.32,-.05,-.56,.17,.12,.19,.24]],
  furnace:[[-.22,0,.05,-.19,.88,.46,-.16,.88,-.46,-.16],[.10,.03,.11,.34,.91,.61,.32,.91,-.61,.23],[.15,.08,.17,.29,.40,.50,.28,.39,-.50,.21]],
  firePool:[[-.12,.20,.15,-.17,.62,.25,-.12,.26,-.15,-.09],[.24,-.20,.19,.48,.25,-.31,.42,.18,.27,.17],[.15,-.26,.25,.34,.14,-.27,.26,.14,.22,.12]],
  ashCharge:[[-.11,-.31,.21,-.16,.51,.23,-.18,.03,-.07,-.23],[.32,.16,.18,.51,.12,-.26,.37,.04,.18,.21],[.29,.37,.29,.31,-.16,-.24,.20,-.11,.16,.25]],
  royalCut:[[-.13,-.50,.12,-.22,.64,.32,.11,.16,.09,-.13],[.18,.47,.13,.52,.22,-.54,-.12,.18,.03,.11],[.20,.63,.18,.22,-.06,-.64,-.14,.10,-.08,.13]],
  darkWave:[[-.10,.33,.11,-.03,.63,-.29,.06,.54,.37,-.07],[.19,-.37,.15,.55,.37,-.11,.43,.32,.27,.20],[.16,-.31,.20,.41,.25,-.16,.26,.21,.23,.15]],
  summon:[[-.08,.17,.12,-.11,-.05,.09,-.15,.79,-.18,-.09],[.08,-.14,.085,.12,.13,.12,.20,1.03,-.20,.13],[.03,-.13,.10,.18,.10,.11,.18,.74,-.26,.09]],
  haunt:[[-.15,-.15,.09,-.14,.43,-.12,-.20,.41,-.38,-.10],[.18,.09,.15,.22,.67,-.22,.48,.67,-.28,.15],[.12,.14,.18,.15,.54,-.16,.29,.47,-.24,.12]],
  'guardian-cleave':[[-.20,-.53,.14,-.25,1.06,.30,-.14,.28,-.13,-.15],[.32,.51,.29,.58,-.08,-.50,.18,.03,.17,.24],[.27,.63,.32,.37,-.25,-.57,.09,.11,.20,.23]],
  'guardian-ring':[[-.21,-.30,.17,-.20,.96,.18,-.11,.58,-.18,-.13],[.24,.48,.33,.39,-.22,-.38,.38,-.11,.30,.23],[.18,.55,.33,.34,-.31,-.33,.19,-.19,.22,.18]],
  'guardian-wave':[[-.11,.32,.10,-.10,.70,-.31,-.02,.68,.34,-.065],[.25,-.26,.25,.49,.39,-.13,.47,.35,.31,.20],[.15,-.36,.28,.42,.28,-.22,.26,.13,.22,.16]]
 };
 const zero=Array(10).fill(0);
 function motion(c,id,now){
  const keys=moves[id];
  if(!c||!keys||now<c.start||now>=c.end)return {lean:0,twist:0,sink:0,wind:0,strike:0,press:0,head:0,arms:zero};
  let from,to,k,wind=0,strike=0,press=0;
  if(now<c.fire){
   const q=(now-c.start)/(c.fire-c.start);
   const load=.73;
   if(q<load){from=zero;to=keys[0];k=ease(q/load);wind=k;}
   else {from=keys[0];to=keys[1];k=clamp((q-load)/(1-load))**2.30;wind=1-k;strike=k;}
  }else{
   const q=clamp((now-c.fire)/(c.end-c.fire)),impact=.23;
   if(q<impact){from=keys[1];to=keys[2];k=ease(q/impact);strike=1-k*.47;press=k;}
   else {from=keys[2];to=zero;k=ease((q-impact)/(1-impact));strike=.53*(1-k);press=1-k;}
  }
  const pose=from.map((v,i)=>blend(v,to[i],k));
  return {lean:pose[0],twist:pose[1],sink:pose[2],arms:pose,head:pose[9],wind,strike,press};
 }
 function sample(m,id,now){
  const [len,duty,lift,bob,breathHz,breathSize,fall]=gait[id];
  const p=(m.walk||0)/4/len,weight=clamp(m.mobGait||0),idle=Math.sin(now*tau*breathHz*.45+(m.index||0)*.31);
  const sway=Math.cos(p*tau)*weight,h=idle*breathSize*(1-.38*weight)+(1-Math.cos(p*tau*2))*.5*bob*weight;
  function foot(offset=0,reach=1){
   const f=loop(p+offset),distance=len*(duty*.5),swing=(f-duty)/(1-duty),planted=f<=duty;
   const y=planted?len*(duty*.5-f):blend(-distance,distance,ease(swing));
   const z=planted?0:lift*Math.sin(Math.PI*clamp(swing))**1.28;
   return [y*weight*reach,z*weight];
  }
  function paw(side,front){
   const n=(side>0?2:0)+(front>0?0:1);
   return foot((pawOrder[id]||pawOrder.wolf)[n]);
  }
  return {p,weight,h,sway,foot,paw,fall};
 }
 // Two-link articulation without changing the foot target.
 function joint(a,b,upper,lower,pole){
  const diff=b.map((v,i)=>v-a[i]),distance=Math.hypot(...diff);
  if(distance<1e-5)return [a[0],a[1],a[2]];
  const axis=diff.map(v=>v/distance),cos=axis.reduce((sum,v,i)=>sum+v*pole[i],0);
  const bend=pole.map((v,i)=>v-axis[i]*cos),bn=Math.hypot(...bend)||1;
  const len=clamp(distance,Math.abs(upper-lower)+.0001,upper+lower-.0001);
  const along=(upper*upper-lower*lower+len*len)/(2*len),rise=Math.sqrt(Math.max(0,upper*upper-along*along));
  return a.map((v,i)=>v+axis[i]*along+bend[i]*rise/bn);
 }
 function hop(h,now){
  if(!h)return {z:0,load:0,fold:0,land:0,extend:0};
  if(now<h.take)return {z:0,load:ease((now-h.start)/(h.take-h.start)),fold:0,land:0,extend:0};
  if(now<h.land){
   const u=clamp((now-h.take)/(h.land-h.take));
   return {z:4*u*(1-u)*.56,load:0,fold:Math.sin(Math.PI*u),land:0,extend:(1-ease(u/.35))+.73*ease((u-.64)/.36)};
  }
  const q=clamp((now-h.land)/(h.end-h.land)),contact=1-ease(q);
  return {z:0,load:0,fold:0,land:contact,extend:contact*.32};
 }
 function death(style,time){
  const q=clamp(time),impact=style==='kneel'?.63:style==='collapse'?.62:.52;
  const drop=ease(q/impact),settle=ease((q-.22)/.75),roll=ease((q-.15)/.55);
  if(style==='dissolve')return {drop:0,roll:-.13*settle,shrink:1-ease((q-.13)/.83),fall:-.14*drop};
  if(style==='wither')return {drop:.86*drop,roll:.24*roll,shrink:1-.44*settle,fall:-.23*settle};
  if(style==='curl')return {drop:.44*drop,roll:.62*roll,shrink:1-.08*settle,fall:-.10*settle};
  if(style==='side')return {drop:.79*drop,roll:1.08*roll,shrink:1,fall:-.23*settle};
  if(style==='forward')return {drop:.81*drop,roll:.14*roll,shrink:1,fall:.63*roll};
  if(style==='back')return {drop:.83*drop,roll:-.34*roll,shrink:1,fall:-.69*roll};
  return {drop:(style==='kneel'?.68:.85)*drop,roll:(style==='kneel'?.18:.32)*roll,shrink:1,fall:.39*settle};
 }
 function contacts(m,before,after,distance,dt,run,emit){
  const id=m.wild||(m.guardian?'guardian':null);
  if(id==='amphibian'||id==='wraith'||id==='flame')return;
  const travel=gait[id]?.[0];
  if(!travel){emit(m,before/tau,after/tau,1,distance,dt,run);return;}
  const contacts=['spider','magma','vine'].includes(id)?4:2;
  emit(m,before/(4*travel),after/(4*travel),contacts,distance,dt,run);
 }
 globalThis.EmberWildMotion=Object.freeze({gait,moves,motion,sample,joint,hop,death,contacts});
})();
