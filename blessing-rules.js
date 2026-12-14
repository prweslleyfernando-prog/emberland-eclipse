(function(root,make){
 const equipment=typeof module==='object'&&module.exports?require('./equipment-rules'):root.EmberEquipment;
 const rules=make(equipment);
 if(typeof module==='object'&&module.exports)module.exports=rules;
 else root.EmberBlessings=rules;
})(globalThis,function(E){
 'use strict';

 const active=[
  {id:'rage',name:'Fúria das Cinzas',duration:5.5,cd:31,value:.10,tempo:.10,tint:'#f3a461',
   text:'Aumenta o dano em até 10% e reduz em 10% a duração do ataque básico.'},
  {id:'veil',name:'Véu Espectral',duration:3.3,cd:30,tint:'#b7a8ec',
   text:'Oculta você por 3,3 s. Atacar encerra o véu. Inimigos muito próximos ainda conseguem vê-lo.'},
  {id:'ward',name:'Proteção Ancestral',duration:5.5,cd:32,value:24,tint:'#ecc482',
   text:'Absorve até 24 PV de dano por 5,5 s. Não acumula com o escudo do Cajado da Luz.'},
  {id:'storm',name:'Ira da Tempestade',duration:.42,cd:33,value:20,radius:3.15,tint:'#b2d4ff',
   text:'Após 0,42 s, causa 20 de dano em um raio de 3,15 m. Obstáculos podem proteger o alvo.'},
  {id:'wave',name:'Poder do Eclipse',duration:.47,cd:35,value:22,range:9.50,width:.65,speed:13.5,tint:'#b795f2',
   text:'Após 0,47 s, lança uma onda reta de até 9,5 m que causa 22 de dano. A onda para em obstáculos.'},
  {id:'renew',name:'Renascimento Vital',duration:6,cd:35,value:4,pulses:6,tint:'#a3deb4',
   text:'Recupera até 4 PV por segundo durante 6 s.'}
 ];
 const passive=[
  {id:'life',name:'Essência da Vida',value:7,cd:7,tint:'#a2e2a5',text:'Recupera até 7 PV ao derrotar uma criatura. Intervalo de 7 s.'},
  {id:'hunter',name:'Instinto do Caçador',value:.13,tint:'#68c6ba',text:'Causa até 13% a mais de dano com armas contra criaturas.'},
  {id:'stone',name:'Pele de Pedra',value:.065,tint:'#b5b7cf',text:'Reduz em até 6,5% o dano de combate restante, dentro do limite global.'},
  {id:'swift',name:'Espírito Veloz',value:.065,tint:'#b4d1f3',text:'Até 6,5% de velocidade adicional fora de combate e em terra firme, dentro do limite global.'},
  {id:'wisdom',name:'Sabedoria Ancestral',value:.065,tint:'#d0abef',text:'Até 6,5% de redução nas recargas da arma e da armadura, dentro do limite global.'},
  {id:'blood',name:'Sangue do Berserker',value:.08,tint:'#e79091',text:'Até 8% de dano de arma adicional abaixo de 30% da vida, dentro do limite global.'}
 ];
 const catalog=Object.fromEntries([...active.map(d=>({...d,slot:'active'})),...passive.map(d=>({...d,slot:'passive'}))].map(d=>[d.id,Object.freeze(d)]));
 const chances=Object.freeze({common:.07,elite:.23,altar:.34,regional:.60,supreme:1,event:.42});
 const tuning=Object.freeze({revealWithin:2.15,lock:.34,pickupRadius:2.30,ttl:85});
 const limit=E.caps;
 const create=()=>({active:null,passive:null,ready:0,lifeReady:0,until:0,started:0,lock:0,ward:0,next:0,left:0,pending:null});
 const spec=item=>item?.kind==='blessing'?catalog[item.id]:null;
 const has=(state,id)=>state?.passive===id;
 const effect=(state,id,now)=>state?.active===id&&state.until>now;
 const visible=(state,now,d)=>!effect(state,'veil',now)||d<=tuning.revealWithin;
 const point=(x,y,dx,dy,d)=>({x:x+dx*d,y:y+dy*d});
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

 function roll(origin,random){
  if(random()>=chances[origin])return null;
  const pool=random()<.5?active:passive;
  return {kind:'blessing',id:pool[Math.floor(random()*pool.length)].id,rank:2};
 }
 function wear(state,item,now){
  const d=spec(item);
  if(!d||state[d.slot]===d.id)return false;
  if(d.slot==='active'){
   state.until=now;state.ward=0;state.left=0;state.pending=null;
  }
  state[d.slot]=d.id;
  return true;
 }
 function canActivate(state,now,ward=false){
  return !!state?.active&&state.ready<=now&&state.lock<=now&&(state.active!=='ward'||!ward);
 }
 function activate(state,actor,now,dx,dy,ctx){
  if(!canActivate(state,now,ctx.externalShield))return null;
  const d=catalog[state.active],norm=Math.hypot(dx,dy);
  [dx,dy]=norm>.001?[dx/norm,dy/norm]:[Math.sin(actor.a),Math.cos(actor.a)];
  state.started=now;state.ready=now+d.cd;state.until=now+d.duration;state.lock=now+tuning.lock;
  state.ward=0;state.left=0;state.pending=null;
  if(d.id==='ward')state.ward=d.value;
  if(d.id==='renew'){state.left=d.pulses;state.next=now+1;}
  let data={id:d.id,x:actor.x,y:actor.y,dx,dy,at:now,fire:now+d.duration,until:state.until};
  if(d.id==='wave'){
   const len=ctx.path(actor,dx,dy,d.range,.10);
   data={...data,len,until:data.fire+len/d.speed};
  }
  if(d.id==='storm'||d.id==='wave')state.pending={...data,last:0,hits:new Set()};
  return data;
 }
 const guard=(state,now)=>effect(state,'ward',now)?state.ward:0;
 function absorb(state,now,damage){
  const amount=Math.min(damage,guard(state,now));
  if(amount>0){state.ward-=amount;if(state.ward<=0)state.until=now;}
  return damage-amount;
 }
 const breakVeil=(state,now)=>{if(effect(state,'veil',now))state.until=now;};
 function cancel(state){
  if(!state)return;
  state.until=0;state.ward=0;state.left=0;state.pending=null;
 }
 function update(state,now,ctx){
  if(!state)return;
  if(state.left&&now>=state.next){
   state.left--;state.next+=1;ctx.heal(catalog.renew.value,'renew');
  }
  const a=state.pending;
  if(!a||now<a.fire)return;
  const d=catalog[a.id];
  if(a.id==='storm'){
   for(const p of ctx.targets())if(dist(p,a)<=d.radius&&ctx.line(a,p))ctx.hit(p,d.value,d.id);
   state.pending=null;return;
  }
  const moved=Math.min(a.len,Math.max(0,now-a.fire)*d.speed);
  if(a.len<=.001){state.pending=null;return;}
  if(moved<=a.last)return;
  const previous=point(a.x,a.y,a.dx,a.dy,a.last),end=point(a.x,a.y,a.dx,a.dy,moved);
  for(const p of ctx.targets()){
   if(a.hits.has(p))continue;
   const along=(p.x-previous.x)*a.dx+(p.y-previous.y)*a.dy;
   const q=point(previous.x,previous.y,a.dx,a.dy,Math.max(0,Math.min(moved-a.last,along)));
   if(dist(q,p)<=d.width&&ctx.line(q,p)){a.hits.add(p);ctx.hit(p,d.value,d.id);}
  }
  a.last=moved;
  if(moved>=a.len||dist(previous,end)<=.0001)state.pending=null;
 }
 function killHeal(state,now){
  if(!has(state,'life')||state.lifeReady>now)return 0;
  state.lifeReady=now+catalog.life.cd;
  return catalog.life.value;
 }
 const pace=(state,boots,outside,water)=>{
  const base=E.walking(boots,outside,water);
  return has(state,'swift')&&outside&&water>=1?Math.min(1+limit.travel,base+catalog.swift.value):base;
 };
 const cooldown=(state,seconds,helmet)=>{
  const baseline=E.cooldown(seconds,helmet);
  return has(state,'wisdom')?Math.max(seconds*(1-limit.cooldown),baseline*(1-catalog.wisdom.value)):baseline;
 };
 const mitigation=(state,remaining)=>has(state,'stone')?Math.max(1-limit.reduction,remaining*(1-catalog.stone.value)):remaining;
 function attack(state,rolled,hp,max,now,helmet){
  const low=hp>0&&hp/max<E.config.berserkAt;
  const blood=has(state,'blood')&&low?Math.min(catalog.blood.value,Math.max(0,limit.berserk-E.trait(helmet,'berserk'))):0;
  const rage=effect(state,'rage',now)?catalog.rage.value:0;
  return Math.min(limit.critPower,rolled+blood+rage);
 }
 const tempo=(state,now)=>effect(state,'rage',now)?1-catalog.rage.tempo:1;
 const basic=(state,now,values)=>values.map(x=>Math.max(1,Math.round(x*tempo(state,now))));
 const hunt=(state,damage,pve)=>pve&&has(state,'hunter')?damage*(1+catalog.hunter.value):damage;
 function view(state){
  if(!state)return null;
  const {active,passive,ready,until,started,lock,ward}=state;
  return {active,passive,ready,until,started,lock,ward};
 }
 return Object.freeze({active,passive,catalog,chances,tuning,create,spec,roll,wear,activate,canActivate,update,cancel,view,visible,guard,
  absorb,breakVeil,killHeal,pace,cooldown,mitigation,attack,tempo,basic,hunt,point});
});
