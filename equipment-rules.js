(function(root,make){
 const value=make(typeof module==='object'&&module.exports?require('./forge-rules'):root.EmberForge);
 if(typeof module==='object'&&module.exports)module.exports=value;
 else root.EmberEquipment=value;
})(globalThis,function(F){
 'use strict';
 const helmets=[
  {name:'Capacete de Couro',min:300,max:500,color:'#ac7049',trim:'#e0af79'},
  {name:'Capacete de Ferro',min:600,max:900,color:'#78838f',trim:'#b1bfce'},
  {name:'Capacete de Aço',min:1000,max:1400,color:'#8caec7',trim:'#e4c489'},
  {name:'Capuz do Sábio',min:300,max:420,color:'#4c456e',trim:'#c7acd8',trait:'cooldown',value:.055,model:'sage'},
  {name:'Capuz do Caçador',min:325,max:450,color:'#496853',trim:'#c4bd81',trait:'critical',value:.064,model:'hunter'},
  {name:'Elmo do Guardião',min:740,max:900,color:'#4e667c',trim:'#dfb776',trait:'guard',value:0,model:'guardian'},
  {name:'Elmo do Berserker',min:340,max:475,color:'#57414b',trim:'#cf8468',trait:'berserk',value:.074,model:'berserk'},
  {name:'Capuz do Sacerdote',min:265,max:390,color:'#a2947a',trim:'#efca84',trait:'heal',value:.088,model:'priest'}
 ];
 const boots=[
  {name:'Botas do Viajante',color:'#785841',trim:'#cc9a67',trait:'travel',value:.071,model:'travel'},
  {name:'Botas Espectrais',color:'#504268',trim:'#baa0dc',trait:'dodge',value:.107,model:'spectral'},
  {name:'Botas do Titã',color:'#4e6071',trim:'#bea57c',trait:'control',value:.133,model:'titan'},
  {name:'Botas do Pântano',color:'#455c43',trim:'#aac17f',trait:'water',value:.273,model:'marsh'},
  {name:'Botas das Cinzas',color:'#64454a',trim:'#e39169',trait:'volcanic',value:.169,model:'ash'}
 ];
 const caps=Object.freeze({reduction:.68,armor:.31,helmet:.155,travel:.105,critical:.12,critPower:1.24,heal:1.38,
  cooldown:.10,control:.21,dodge:.17,water:.42,volcanic:.27,berserk:.11});
 const labels=Object.freeze({weapon:'Arma',helmet:'Capacete',armor:'Armadura',boots:'Botas'});
 const traits=Object.freeze({
  cooldown:'Redução de recarga',critical:'Chance de crítico',guard:'Proteção',berserk:'Dano com pouca vida',heal:'Cura de habilidades',
  travel:'Velocidade fora de combate',dodge:'Distância da esquiva',control:'Resistência a controle',water:'Redução da penalidade na água',volcanic:'Resistência vulcânica'
 });
 const config=Object.freeze({combatDelay:4,berserkAt:.30,rankGain:.04,forgeGain:.085,forgedArmor:.005,forgedHelmet:.0038});
 const catalog={helmet:helmets,boots};
 const spec=item=>catalog[item?.kind]?.[item?.id];
 function trait(item,name){
  const data=spec(item);
  if(!data||data.trait!==name)return 0;
  return Math.min(caps[name]-(name==='heal'?1:0),data.value*(1+F.tier(item.rank)*config.rankGain+F.effective(item)*config.forgeGain));
 }
 function guard(item){
  if(!item)return 0;
  return Math.min(caps.helmet,(item.protection||0)/10000*(1+F.tier(item.rank)*config.rankGain)+F.effective(item)*config.forgedHelmet);
 }
 const armor=(item,base,step)=>Math.min(caps.armor,base+F.tier(item?.rank)*step+F.effective(item)*config.forgedArmor);
 const cooldown=(seconds,helmet)=>seconds*(1-trait(helmet,'cooldown'));
 const control=(seconds,boots)=>seconds*(1-trait(boots,'control'));
 const dodge=(distance,boots)=>distance*(1+trait(boots,'dodge'));
 const walking=(boots,outside,water)=>water<1?1-(1-water)*(1-trait(boots,'water')):1+(outside?trait(boots,'travel'):0);
 const heal=(base,helmet)=>Math.min(caps.heal,base*(1+trait(helmet,'heal')));
 const thermal=(boots,cause)=>['lava','volcanic'].includes(cause)?1-trait(boots,'volcanic'):1;
 function attack(helmet,hp,max,random){
  const chance=trait(helmet,'critical');
  const critical=chance>0&&random()<chance;
  const berserk=hp>0&&hp<=max*config.berserkAt?trait(helmet,'berserk'):0;
  return {factor:Math.min(caps.critPower,1+berserk+(critical?caps.critPower-1:0)),critical};
 }
 const roll=(kind,rng,rank)=>({kind,id:kind==='helmet'?3+Math.floor(rng()*5):Math.floor(rng()*5),rank:rank??rollRank(rng)});
 function rollRank(rng){const r=rng();return r<.42?0:r<.70?1:r<.86?2:r<.956?3:r<.992?4:5;}
 return Object.freeze({helmets,boots,catalog,labels,traits,caps,config,spec,trait,guard,armor,cooldown,control,dodge,walking,heal,thermal,attack,roll,rollRank});
});

