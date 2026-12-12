(function greatswordArt(){
 'use strict';

 const query=new URLSearchParams(location.search);
 const local=location.protocol==='file:'||['localhost','127.0.0.1','[::1]'].includes(location.hostname);
 const lab=local&&query.has('espadao-palco');
 // time, pelvis yaw, forward lean, hip height, weight shift, lead step,
 // grip height, grip reach, grip side, blade yaw, blade elevation, foot lift.
 const guard=[0,0,.01,.77,0,0,.32,.30,.035,.28,.78,0];
 const end=[1,...guard.slice(1)];
 const ascend=[
  guard,[.31,-.67,.19,.64,-.08,-.19,.14,.20,-.26,-1.43,-.66,0],
  [.49,-.48,.24,.63,-.04,-.08,.16,.27,-.15,-.88,-.56,.05],
  [.58,.03,.12,.73,.10,.28,.31,.45,.08,.03,.26,0],
  [.74,.66,.05,.79,.10,.30,.49,.25,.24,1.46,.91,0],end
 ];
 const sweep=[
  guard,[.32,.90,.16,.67,.11,-.15,.34,.11,.28,1.70,.10,0],
  [.49,.66,.16,.67,.06,-.05,.31,.21,.23,1.21,.04,.05],
  [.58,-.02,.12,.70,-.10,.26,.33,.45,-.025,-.12,.09,0],
  [.76,-.94,.24,.62,-.13,.29,.23,.26,-.27,-1.76,-.13,0],end
 ];
 const cleave=[
  guard,[.32,-.58,.10,.67,-.10,-.16,.53,.15,-.17,-1.73,.94,0],
  [.46,-.46,-.14,.78,-.06,.06,.56,.18,-.15,-.91,1.32,.09],
  [.58,.04,.29,.64,.10,.34,.35,.46,.03,.02,.12,0],
  [.70,.42,.44,.56,.13,.36,.20,.47,.13,.68,-.62,0],
  [.83,.28,.25,.63,.11,.32,.24,.43,.09,.62,-.41,0],end
 ];
 const finish=[
  guard,[.33,.44,.21,.59,.11,-.22,.20,.20,.23,1.50,-.41,0],
  [.48,.18,-.19,.75,.04,.04,.55,.14,.05,.80,1.36,.06],
  [.58,-.03,.31,.63,-.05,.33,.30,.44,-.05,-.08,.02,0],
  [.72,-.38,.48,.53,-.10,.36,.18,.45,-.13,-.30,-.68,0],
  [.84,-.27,.33,.60,-.09,.32,.19,.40,-.09,-.23,-.55,0],end
 ];
 const leap=[
  guard,[.22,-.21,.28,.52,-.05,-.19,.31,.21,.01,-.25,.89,0],
  [.42,.04,-.16,.80,0,-.05,.55,.17,.06,.22,1.16,.21],
  [.55,.15,-.12,.76,.04,.10,.53,.18,.08,.33,1.38,.25],
  [.68,.04,.11,.70,.07,.23,.48,.34,.04,.16,.78,.08],
  [.76,-.05,.48,.53,.06,.28,.16,.46,.04,-.14,-.72,0],
  [.85,-.12,.38,.56,.04,.28,.16,.40,.02,-.12,-.61,0],end
 ];
 const spin=[
  guard,[.19,-1.08,.23,.61,-.08,-.18,.28,.16,-.23,-1.92,-.19,0],
  [.36,0,.20,.67,0,.19,.29,.40,0,.24,.05,0],
  [.52,2.05,.17,.65,.10,-.16,.29,.39,.04,2.47,.14,.10],
  [.69,4.25,.21,.62,-.10,.23,.25,.41,.04,4.58,.05,.08],
  [.84,6.11,.28,.61,.05,.29,.22,.44,.06,6.55,-.13,0],
  [1,TAU,.01,.77,0,0,.32,.30,.035,TAU+.28,.78,0]
 ];
 const basic=[ascend,sweep,finish];
 const remembered=new WeakMap(),trail=new WeakMap();
 const faces=[];
 let modern=true,visuals=true;

 function enabled(){
  return lab||globalThis.EmberCharacterStudy?.preview===true||['match','spectate','warmup'].includes(phaseBR)||!!globalThis.EmberOnline?.practice;
 }
 function kind(a){
  if(a?.combo)return 'basic';
  if(a?.skill?.shape==='stepSweep')return 'heavy';
  return ['heavy','leap','spin'].includes(a?.skill?.style)?a.skill.style:null;
 }
 function duration(a,type){
  if(type==='leap')return a.release+.61;
  if(type==='spin')return Math.max(a.dur,a.release+.53);
  return a.dur;
 }
 function state(actor,weapon,a){
  if(!enabled()||!modern||weapon.id!==great)return null;
  const type=kind(a);
  if(type){
   const take=a.skill?.shape==='stepSweep'?{...a,release:a.release+.25}:a;
   const active={a:take,source:a,type,age:a.time,stamp:t};
   remembered.set(actor,active);
   return active;
  }
  if(a){remembered.delete(actor);return null;}
  const earlier=remembered.get(actor);
  if(!earlier)return null;
  const age=earlier.age+t-earlier.stamp;
  if(age>=duration(earlier.a,earlier.type))return null;
  return {...earlier,age};
 }
 function mapTime(age,a,type){
  if(type==='leap'){
   if(age<a.release)return .28*cl(age/a.release,0,1);
   const elapsed=age-a.release;
   return elapsed<.40?.28+.48*elapsed/.40:.76+.24*cl((elapsed-.40)/.21,0,1);
  }
  const contact=type==='spin'?.36:.58;
  if(age<=a.release)return contact*cl(age/a.release,0,1);
  return contact+(1-contact)*cl((age-a.release)/Math.max(.05,duration(a,type)-a.release),0,1);
 }
 function sample(keys,phase){
  let i=1;
  while(i<keys.length-1&&keys[i][0]<phase)i++;
  const before=keys[i-1],after=keys[i];
  const fraction=cl((phase-before[0])/(after[0]-before[0]),0,1);
  const eased=fraction*fraction*(3-2*fraction);
  const blend=fraction+(eased-fraction)*.54;
  return before.map((value,index)=>value+(after[index]-value)*blend);
 }
 function direction(yaw,pitch){
  const horizontal=Math.cos(pitch);
  return [Math.sin(yaw)*horizontal,Math.cos(yaw)*horizontal,Math.sin(pitch)];
 }
 function joint(origin,target,bend,first,second){
  const delta=sub(target,origin),axis=norm(delta),dist=cl(len(delta),.03,first+second-.004);
  let plane=sub(bend,mul(axis,dot(bend,axis)));
  if(len(plane)<.005)plane=cross(axis,X);
  const along=(first*first-second*second+dist*dist)/(2*dist);
  const hinge=add(add(origin,axis,along),norm(plane),Math.sqrt(Math.max(0,first*first-along*along)));
  return [hinge,add(origin,axis,dist)];
 }
 function pose(g,actor,w,a){
  const s=state(actor,w,a);
  if(!s)return g;
  const {type,age}=s;
  const p=mapTime(age,s.a,type);
  const keys=type==='basic'?basic[s.a.index%3||0]:type==='heavy'?cleave:type==='leap'?leap:spin;
  const [,yaw,pitch,hz,shift,step,gripZ,gripY,gripX,bladeYaw,bladeZ,lift]=sample(keys,p);
  const side=direction(yaw+Math.PI/2,0),heading=direction(yaw,0);
  g.hz=hz;g.side=side;
  g.up=norm(add(Z,heading,pitch));g.forward=norm(cross(g.up,side));
  g.blade=direction(bladeYaw,bladeZ);
  g.hips=[shift,step*.38,0];
  const pivot=type==='spin'?yaw:yaw*.22;
  const stanceSide=direction(pivot+Math.PI/2,0),stanceForward=direction(pivot,0);
  const lead=type==='basic'&&s.a.index===1?-1:1;
  for(let i=0;i<2;i++){
   const sign=i===0?1:-1,first=sign===lead;
   const hip=add(g.hips,side,.17*sign);
   const ankle=add(add([0,0,.086-hz+(first?lift:lift*.64)],stanceSide,.235*sign),stanceForward,first?.14+step:-.22+Math.min(0,step*.30));
   const [knee,foot]=joint(hip,ankle,heading,.40,.36);
   g.legs[i]=[hip,knee,foot,add(foot,stanceForward,.17)];
  }
  g.great={...s,phase:p,grip:add(add(add([shift,step*.38,hz],side,gripX),g.forward,gripY),g.up,gripZ)};
  return g;
 }

 function grip(g,hands){
  const blade=g.blade,offset=mul(blade,-.18);
  let right=g.great.grip;
  const shoulders=[hands[0].sh,sub(hands[1].sh,offset)];
  for(let pass=0;pass<3;pass++)for(const shoulder of shoulders){
   const delta=sub(right,shoulder),d=len(delta);
   if(d>.549)right=add(shoulder,delta,.549/d);
  }
  for(let i=0;i<2;i++){
   const sh=hands[i].sh,hand=i===0?right:add(right,offset);
   const [el]=joint(sh,hand,add(mul(g.side,i===0?.8:-.8),Z,-.48),.29,.27);
   hands[i]={sh,el,ha:hand};
  }
 }

 const warm=[1,.42,.14],gold=[1,.72,.35],ivory=[1,.92,.74],violet=[.53,.32,.87],dust=[.48,.27,.15];
 function triangle(a,b,c,col,alpha){
  if(alpha>0&&faces.length<420)faces.push({points:[a,b,c],col,alpha});
 }
 function band(a,b,c,d,col,alpha){
  triangle(a,b,c,col,alpha);triangle(a,c,d,col,alpha);
 }
 function blade(actor,s,R,d){
  if(!visuals||!s)return;
  const p=s.phase,age=s.age,tip=add(R,d,1.32),edge=add(R,d,.48);
  let h=trail.get(actor);
  // Remote snapshots reconstruct the action object while a swing is in progress.
  const action=s.source||s.a;
  const sameAction=h&&(h.a===action||(action.net&&action.id!=null&&h.a.id===action.id));
  if(!sameAction||age<h.age){h={a:action,age,points:[]};trail.set(actor,h);}
  h.age=age;
  const live=s.type==='spin'?p>.26&&p<.91:s.type==='leap'?p>.59&&p<.81:p>.43&&p<.76;
  const prior=h.points.at(-1);
  if(prior&&len(sub(prior.tip,tip))>3.3)h.points.length=0;
  if(live&&(!prior||age-prior.age>.013))h.points.push({tip,edge,age});
  while(h.points.length>9||h.points.length&&age-h.points[0].age>.19)h.points.shift();
  const palette=s.type==='spin'?violet:warm;
  for(let i=1;i<h.points.length;i++){
   const a=h.points[i-1],b=h.points[i],fade=cl(1-(age-b.age)/.19,0,1);
   if(b.age-a.age>.115)continue;
   const breakup=1-.49*(1-fade)**2;
   const root=pt=>mix(pt.tip,pt.edge,breakup);
   const border=pt=>mix(pt.tip,pt.edge,.16+.12*(1-fade));
   band(root(a),a.tip,b.tip,root(b),palette,.39*fade**2);
   band(border(a),a.tip,b.tip,border(b),ivory,.75*fade**2);
   if(i%2===0&&fade<.78)triangle(mix(a.tip,a.edge,.4),b.tip,add(b.tip,d,.13*fade),gold,.20*fade);
  }
 }

 function impact(f){
  if(!visuals)return;
  const p=cl(f.age/f.duration,0,1),fade=(1-p)**2;
  const stomp=f.attackStyle==='leap',spinHit=f.attackStyle==='spin',heavy=f.attackStyle==='heavy';
  const orbit=spinHit?[.20,2.6,5.1][f.strikeIndex??0]||0:0;
  const angle=(f.angle||0)+orbit,reach=stomp?0:(spinHit?1.02:Math.min(1.20,f.r*.50));
  const x=f.x+Math.sin(angle)*reach,y=f.y+Math.cos(angle)*reach;
  const z=heightAt(x,y),center=[x,y,z+(stomp?.10:.83)];
  const segments=stomp?12:heavy?6:4;
  for(let i=0;i<segments;i++){
   const a=angle+i*2.39996,dx=Math.sin(a),dy=Math.cos(a);
   const length=(stomp?f.r*(.25+.76*p):.23+.48*p)*(i%3===0?1.1:.77);
   const base=add(center,[dx,dy,0],length);
   const width=(stomp?.37:.14)*fade;
   const tangent=[dy,-dx,0];
   const peak=add(base,[dx,dy,stomp?.11:.52],.22+width);
   triangle(add(base,tangent,-width),peak,add(base,tangent,width),stomp?dust:ivory,fade*(stomp?.61:.66));
   if(stomp){
    const height=.13+2.2*p*(1-p)*(i%2===0?1:.67);
    const rock=add(base,Z,height);
    triangle(add(rock,tangent,-.065),add(rock,Z,.13),add(rock,tangent,.11),i%3===0?gold:dust,.78*fade);
   }
  }
  gfLight(center,stomp?.48:.23,stomp?'#f3ab61':'#fff1d4',fade*.58);
 }

 function append(v){
  for(const f of faces)for(const p of f.points)v(p,0,0,f.col,f.alpha);
 }
 function paint(ctx,project){
  for(const f of faces){
   const points=f.points.map(project);
   ctx.globalAlpha=f.alpha;
   ctx.fillStyle='rgb('+f.col.map(c=>Math.round(c*255)).join(',')+')';
   ctx.beginPath();ctx.moveTo(...points[0]);ctx.lineTo(...points[1]);ctx.lineTo(...points[2]);ctx.closePath();ctx.fill();
  }
 }
 globalThis.EmberGreatsword={lab,enabled,pose,grip,blade,impact,append,paint,
  begin:()=>{faces.length=0;},configure:(original,vfx)=>{modern=!original;visuals=vfx;},
  visible:()=>visuals,modern:()=>modern,reset:actor=>{remembered.delete(actor);trail.delete(actor);}
 };
})();
