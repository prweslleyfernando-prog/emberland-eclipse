(function(root,make){
 const rules=make();
 if(typeof module==='object'&&module.exports)module.exports=rules;
 else root.EmberTeams=rules;
})(globalThis,function(){
 'use strict';
 const parameters=Object.freeze({
  downTime:25,downHealth:.25,crawl:.28,reviveTime:4,reviveRadius:2.15,reviveHealth:.30,
  pingInterval:1.2,pingLife:15,pingRange:18,reconnect:45
 });
 const staffId=45;
 const support=Object.freeze({heal:26,shield:29,shieldTime:4.5,own:.62,circleHeal:5,circlePulses:5,circleInterval:.85,circleRadius:2.9,healLock:.72});
 const staff=Object.freeze({name:'Cajado da Luz',family:'light',profile:'staff',ci:4,damage:15,range:8.1,scale:1,color:'#e8d396',shot:['lightPulse',12.7,.24],wind:.21,duration:.60,skills:[
  {name:'Toque Restaurador',mode:'ally',style:'lightHeal',shape:'team',range:7,radius:.5,power:0,cost:25,cd:9,wind:.32,tint:'#f3dfa6',desc:'Cura até 26 PV de um aliado visível. A cura em si mesmo é menor.'},
  {name:'Círculo da Vida',mode:'ground',style:'lightCircle',shape:'team',range:7.2,radius:support.circleRadius,power:0,cost:39,cd:15,wind:.43,tint:'#dfd594',desc:'Cria uma área com cinco pulsos de cura para aliados que permanecerem nela.'},
  {name:'Proteção Divina',mode:'ally',style:'lightWard',shape:'team',range:7,radius:.5,power:0,cost:31,cd:13,wind:.35,tint:'#ffe7be',desc:'Absorve até 29 de dano por 4,5 s. Escudos não se acumulam.'}
 ]});
 const supported=[1,2,3];
 const size=value=>supported.includes(value)?value:1;
 const ally=(a,b)=>a!==b&&a?.team!=null&&a.team===b?.team;
 const active=p=>!p.dead&&!p.down;
 const sameSide=(a,b)=>a===b||ally(a,b);
 function membership(players,group,count){
  const totals=new Map();
  for(const p of players)totals.set(p.team,(totals.get(p.team)||0)+1);
  if(group!=null)return totals.get(group)>=count?null:group;
  for(let id=1;;id++)if((totals.get(id)||0)<count)return id;
 }
 function spawns(groups,centers,can,radius,distance,random){
  const points=new Map();
  for(let i=0;i<groups.length;i++){
   const squad=groups[i],center=centers[i],spots=[center];
   const azimuth=random()*Math.PI*2;
   for(let j=1;j<squad.length;j++){
    let found;
    for(const range of [1.65,2.15,2.8,3.4,4]){
     for(let k=0;k<12;k++){
      const a=azimuth+k*Math.PI/6,x=center[0]+Math.cos(a)*range,y=center[1]+Math.sin(a)*range;
      if(Math.hypot(x,y)>radius-.65||!can(x,y,.45))continue;
      if(spots.some(([u,v])=>Math.hypot(x-u,y-v)<1.2))continue;
      if(centers.some(([u,v],n)=>i!==n&&Math.hypot(x-u,y-v)<distance))continue;
      found=[x,y];break;
     }
     if(found)break;
    }
    if(!found){
     // The baked layout reserves a lattice of separated, already validated spawn anchors.
     found=centers.slice(groups.length).find(([x,y])=>![...points.values(),...spots].some(([u,v])=>Math.hypot(x-u,y-v)<1.2));
     if(!found)throw new Error('Invalid squad spawn layout');
    }
    spots.push(found);
   }
   squad.forEach((p,j)=>points.set(p.id,spots[j]));
  }
  return points;
 }
 return Object.freeze({parameters,supported,size,ally,active,sameSide,membership,spawns,staffId,staff,support});
});
