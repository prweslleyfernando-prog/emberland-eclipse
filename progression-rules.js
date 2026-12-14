(function(root,make){
 const rules=make();
 if(typeof module==='object'&&module.exports)module.exports=rules;
 else root.EmberProgressionRules=rules;
})(globalThis,function(){
 'use strict';

 const modes=Object.freeze({1:'Solo',2:'Duo',3:'Trio'});
 const season='foundation-01',startingRating=1000;
 const levelCurve=Object.freeze({first:110,growth:35});
 const divisions=Object.freeze([
  {name:'Bronze',min:0,color:'#df9d77',glyph:'M4 6h16l-2 13-6 3-6-3z M8 12h8'},
  {name:'Prata',min:850,color:'#c6dce8',glyph:'M4 7l8-4 8 4v10l-8 5-8-5z M8 16l8-8'},
  {name:'Ouro',min:1050,color:'#f4ce7d',glyph:'M3 7l5 5 4-8 4 8 5-5-2 13H5z'},
  {name:'Platina',min:1250,color:'#9feac9',glyph:'M4 4h16v10l-8 8-8-8z M8 12l4 5 4-5-4-5z'},
  {name:'Diamante',min:1450,color:'#a3d7fa',glyph:'M2 9l5-5h10l5 5-10 13z M2 9h20 M9 9l3 13 3-13'},
  {name:'Mestre',min:1700,color:'#d9b3f7',glyph:'M12 2l3 7 7-4-4 10 2 5H4l2-5L2 5l7 4z M9 16h6'},
  {name:'Soberano do Eclipse',min:2000,color:'#ffcd93',glyph:'M16 3a9 9 0 1 0 5 15A8 8 0 0 1 16 3z M19 3v6m-3-3h6'}
 ]);
 const achievements=Object.freeze([
  {id:'first-blood',name:'Primeira Brasa',desc:'Consiga sua primeira eliminação online.',key:'kills',goal:1,glyph:2,reward:'title'},
  {id:'first-win',name:'Depois do Eclipse',desc:'Vença sua primeira partida online.',key:'wins',goal:1,glyph:6,reward:'title'},
  {id:'solo-wins',name:'Última Sombra',desc:'Vença três partidas Solo online.',key:'wins',mode:1,goal:3,glyph:4,reward:'title'},
  {id:'duo-wins',name:'Pacto das Brasas',desc:'Vença três partidas Duo.',key:'wins',mode:2,goal:3,glyph:3,reward:'title'},
  {id:'trio-wins',name:'Tríade do Eclipse',desc:'Vença três partidas Trio.',key:'wins',mode:3,goal:3,glyph:5,reward:'title'},
  {id:'guardian',name:'Queda do Guardião',desc:'Derrote o Guardião do Eclipse.',key:'guardians',goal:1,glyph:6,reward:'emblem'},
  {id:'reviver',name:'Segunda Centelha',desc:'Reanime cinco aliados em partidas online.',key:'revives',goal:5,glyph:1,reward:'emblem'},
  {id:'healer',name:'Farol de Aço',desc:'Restaure 300 PV efetivos de aliados.',key:'healing',goal:300,glyph:3,reward:'title'},
  {id:'mastery',name:'Mestre do Arsenal',desc:'Acerte rivais com cinco famílias de armas diferentes.',key:'mastery',goal:5,glyph:5,reward:'emblem'},
  {id:'survivor',name:'Sob o Céu Partido',desc:'Sobreviva por 30 minutos somados em partidas online.',key:'survival',goal:1800,glyph:4,reward:'emblem'},
  {id:'regular',name:'Veterano das Cinzas',desc:'Conclua dez partidas online válidas.',key:'played',goal:10,glyph:0,reward:'title'}
 ]);
 const appearance={skin:'base',back:'signature',trail:'none',dance:'victory',body:'m',skinTone:'#c79d74',hair:'#514033',cloth:'#88785b'};
 const counters=['played','wins','kills','deaths','survival','damage','healing','revives','guardians','events'];
 const options=Object.freeze({minSurvival:20,minDistance:4,minEventDamage:25,maxHealXP:100,maxKillXP:8,boardLimit:50});
 const number=value=>Number.isFinite(value)?Math.max(0,value):0;
 function level(xp){
  let value=number(xp),current=1,next=levelCurve.first;
  while(value>=next){value-=next;next+=levelCurve.growth;current++;}
  return {level:current,current:value,next};
 }
 function xpFor(row){
  const rank=row.rank,field=row.field;
  return 18+Math.floor(Math.min(600,row.survival)/12)+Math.round(30*(field-rank)/Math.max(field-1,1))+
   (row.won?35:0)+7*Math.min(row.kills,options.maxKillXP)+10*Math.min(row.uniqueRevives,3)+
   Math.floor(Math.min(row.healing,options.maxHealXP)/10)+18*row.guardians+10*Math.min(row.events,2);
 }
 function ratingDelta(row,expected){
  const performance=Math.min(.08,row.kills*.012+row.uniqueRevives*.018+row.healing*.00045+row.damage*.00016);
  const result=(row.field-row.rank)/Math.max(1,row.field-1);
  return Math.round(36*(result-expected+performance));
 }
 function division(rating){
  for(let i=divisions.length-1;i>=0;i--)if(rating>=divisions[i].min)return i;
  return 0;
 }
 return Object.freeze({modes,season,startingRating,levelCurve,divisions,achievements,appearance,counters,options,level,xpFor,ratingDelta,division});
});

