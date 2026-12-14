(function(){
 'use strict';

 const E=EmberEquipment,F=EmberForge;
 function hex(p,z,rx,ry){return Array.from({length:6},(_,i)=>{const a=i*TAU/6;return p(Math.cos(a)*rx,Math.sin(a)*ry,z);});}
 function crown(p,style,color,trim){
  const wide=style==='guardian'?.26:.241;
  const bottom=hex(p,-.065,wide,.228),middle=hex(p,.115,wide+.008,.228);
  const top=hex(p,style==='sage'?.275:.209,.142,.152);
  for(let i=0;i<6;i++){
   const j=(i+1)%6;
   if(i!==1)quad(bottom[i],bottom[j],middle[j],middle[i],i%2?trim:color);
   quad(middle[i],middle[j],top[j],top[i],color);
   tri(p(0,-.04,style==='sage'?.325:.245),top[i],top[j],trim);
  }
 }
 function helmet(item,p){
  const data=E.spec(item);
  if(!data?.model)return false;
  const {model,color,trim}=data;
  crown(p,model,color,trim);
  if(model==='hunter'){
   quad(p(-.25,.09,.13),p(.25,.09,.13),p(.20,.29,.035),p(-.20,.29,.035),trim);
   for(const side of [-1,1]){
    tri(p(side*.21,.02,-.04),p(side*.29,-.09,-.14),p(side*.22,-.20,.17),color);
   }
  }else if(model==='guardian'||model==='berserk'){
   for(const side of [-1,1]){
    quad(p(side*.23,.11,.08),p(side*.19,.24,.01),p(side*.19,.23,-.177),p(side*.24,.05,-.13),color);
    segment(p(side*.23,.09,-.12),p(side*.20,.24,-.03),.037,.036,trim);
    if(model==='berserk')tip(p(side*.22,-.01,.115),p(side*.38,-.14,.32),.095,trim);
   }
   if(model==='guardian'){
    quad(p(-.13,.235,.015),p(.13,.235,.015),p(.10,.23,-.14),p(-.10,.23,-.14),color);
    segment(p(0,.236,.12),p(0,.25,-.14),.043,.041,trim);
    tri(p(-.09,.19,.199),p(.09,.19,.199),p(0,.195,.328),trim);
   }
  }else{
   for(const side of [-1,1]){
    tri(p(side*.23,.08,.04),p(side*.23,.21,-.182),p(side*.128,.20,-.18),color);
    if(model==='sage')segment(p(side*.216,.147,.085),p(side*.21,.216,-.13),.029,.028,trim);
   }
   if(model==='priest'){
    const l=p(-.125,.192,.15),r=p(.125,.192,.15),top=p(0,.195,.29),bottom=p(0,.223,.083);
    quad(l,top,r,bottom,trim);
   }
  }
  detail(item,p(0,.238,.099),true);
  return true;
 }
 function boot(item,point,basis,wearing,burst=false){
  const data=E.spec(item);
  if(!data)return;
  const [side,forward,up]=basis,at=(x,y,z)=>add(add(add(point,side,x),forward,y),up,z),{color,trim,model}=data;
  box(at(0,.04,.006),[.255,.347,.087],color,basis);
  box(at(0,-.09,.102),[.219,.204,model==='titan'?.196:.134],trim,basis);
  if(model==='travel'){
   for(const y of [-.045,.025])box(at(0,y,.064),[.235,.031,.033],trim,basis);
  }else if(model==='titan'){
   box(at(0,.163,.035),[.224,.091,.10],'#92939b',basis);
   box(at(0,-.181,.13),[.15,.026,.12],color,basis);
  }else if(model==='spectral'){
   for(const sign of [-1,1])tip(at(sign*.09,-.026,.101),at(sign*.18,-.175,.175),.045,trim);
  }else if(model==='marsh'){
   for(const sign of [-1,1])tri(at(sign*.105,.10,.072),at(sign*.152,-.07,.105),at(sign*.11,-.14,.177),color);
  }else{
   for(const sign of [-1,1])segment(at(sign*.104,.02,.061),at(sign*.11,-.104,.126),.029,.032,trim);
  }
  detail(item,at(0,.17,.069),burst||!wearing);
  if(burst){
   const glow=.13+F.effective(item)*.043,rarity=F.colors[item.rank];
   gfLight(at(0,-.23,.063),.13,rarity,glow);
   gfLight(at(0,-.37,.035),.086,rarity,glow*.52);
  }
 }
 function armor(item,p,basis){
  if(!item)return;
  const style=item.id,outfit=OUTFITS[ARM[item.id].out],trim=outfit.trim;
  if(style===0){
   for(const sign of [-1,1])segment(p(sign*.07,.173,.43),p(sign*.12,.175,.05),.033,.027,trim,basis[2]);
  }else if(style===1){
   segment(p(-.25,.192,.39),p(.18,.193,.09),.057,.038,trim,basis[2]);
   box(p(-.16,.216,.33),[.075,.045,.072],outfit.glove,basis);
  }else{
   for(const sign of [-1,1]){
    quad(p(0,.205,.39),p(sign*.247,.164,.37),p(sign*.163,.184,.21),p(0,.214,.231),trim);
   }
  }
  detail(item,p(0,.224,.27),false);
 }
 function detail(item,point,bright){
  const lv=F.effective(item),color=F.colors[item.rank];
  if(item.rank||lv){
   const size=.022+lv*.009;
   const a=add(point,X,size),b=add(point,X,-size),c=add(point,Z,size),d=add(point,Z,-size);
   tri(a,c,b,color);tri(a,b,c,color);tri(a,b,d,color);tri(a,d,b,color);
  }
  if(lv||item.rank>=3)gfLight(point,.075+lv*.037,color,(bright?.18:.11)+lv*(.046+.023*Math.sin(t*4.7)));
 }
 window.EmberEquipmentArt=Object.freeze({armor,helmet,boot});
})();

