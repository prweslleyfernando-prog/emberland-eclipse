(function(root,make){
 const value=make(typeof module==='object'&&module.exports?require('./world-interiors'):root.EmberInteriors);
 if(typeof module==='object'&&module.exports)module.exports=value;
 else root.EmberExpanse=value;
})(globalThis,function(I){
 'use strict';
 const size=384,half=size/2,revision=3,seed='eclipse-reconstruction-089';
 const TAU=2*Math.PI,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
 const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const pr=(x,y,n=0)=>{
  let a=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(n,69069);
  a=Math.imul(a^(a>>>13),1274126177);return ((a^(a>>>16))>>>0)/4294967296;
 };
 const paths=[
  {id:'summit',nodes:[[7,-35],[21,-56],[39,-73],[51,-91],[25,-107],[33,-124],[47,-133],[68,-126],[88,-111],[112,-92],[128,-60]]},
  {id:'defile',nodes:[[-77,-124],[-45,-99],[-24,-88],[1,-88],[26,-88],[44,-77]]},
  {id:'marsh',nodes:[[-148,130],[-121,103],[-95,88],[-74,66],[-53,59],[-38,31],[-20,19]]},
  {id:'south',nodes:[[-138,121],[-106,125],[-84,119],[-48,104],[-16,77],[12,60],[43,62],[61,54],[85,53],[122,54],[160,52]]},
  {id:'cinder',nodes:[[44,59],[62,74],[69,101],[85,117],[113,122],[144,113],[157,84],[143,63]]},
  {id:'crater',nodes:[[59,67],[76,73],[91,80],[103,94],[112,107],[129,112],[150,108]]},
  {id:'cryptRoad',nodes:[[-10,-30],[-9,-10],[0,12],[5,39],[12,59],[39,67]]},
  {id:'upperTrail',nodes:[[-159,-44],[-113,-50],[-69,-57],[-28,-62],[9,-54]]}
 ].map(({id,nodes})=>({id,nodes,segments:nodes.slice(1).map((b,i)=>{
  const a=nodes[i],dx=b[0]-a[0],dy=b[1]-a[1];
  return {a,b,dx,dy,d2:dx*dx+dy*dy,minX:Math.min(a[0],b[0])-8,maxX:Math.max(a[0],b[0])+8,minY:Math.min(a[1],b[1])-8,maxY:Math.max(a[1],b[1])+8};
 })}));
 const bridges=[
  {id:'ravine',name:'Ponte da Garganta',x:8.3,y:-88,half:11.2,width:2.0,region:1},
  {id:'roots',name:'Ponte das Raízes',x:-74,y:66,half:9.5,width:1.78,region:2},
  {id:'pilgrims',name:'Travessia dos Peregrinos',x:-76,y:119,half:10.5,width:1.72,region:2}
 ];
 const places=[
  {id:'keep',name:'Cidadela do Eclipse',x:0,y:-9,region:0,kind:'ruin'},
  {id:'crypt',name:'Cripta dos Juramentos',x:15,y:31,region:0,kind:'ruin'},
  {id:'king',name:'Pátio do Rei Esquecido',x:27,y:-10,region:0,kind:'boss'},
  ...I.areas.map(a=>({id:a.id,name:a.name,x:a.gate.x,y:a.gate.y,region:1,kind:'entrance'})),
  {id:'titan',name:'Coroa do Titã',x:46,y:-134,region:1,kind:'boss'},
  {id:'sun',name:'Templo do Sol Partido',x:112,y:-89,region:1,kind:'ruin'},
  {id:'hydra',name:'Lagoa da Hidra',x:-105,y:84,region:2,kind:'boss'},
  {id:'grove',name:'Raízes do Silêncio',x:-132,y:115,region:2,kind:'altar'},
  {id:'cinder',name:'Fortaleza das Cinzas',x:122,y:54,region:3,kind:'ruin'},
  {id:'ash',name:'Caldeira do Senhor das Cinzas',x:105,y:95,region:3,kind:'boss'},
  {id:'guard',name:'Santuário do Guardião',x:5,y:52,region:3,kind:'altar'},
  ...bridges.map(({id,name,x,y,region})=>({id,name,x,y,region,kind:'bridge'}))
 ];
 const forges=[{id:1,x:4,y:-15,name:'Forja das Ruínas'},{id:2,x:18,y:-54,name:'Forja do Vale'},
  {id:3,x:-95,y:88,name:'Forja do Pântano'},{id:4,x:90,y:60,name:'Forja da Cratera'}];
 const finalPoints=[[0,-25],[19,-42],[-35,33],[-8,53],[37,44],[46,61],[-48,13],[2,16]];
 const nests=[
  [{x:27,y:-10},{x:-5,y:8},{x:21,y:2},{x:-27,y:19}],
  [{x:46,y:-134},{x:18,y:-65},{x:82,y:-118},{x:-77,y:-99},{x:117,y:-85}],
  [{x:-105,y:84},{x:-78,y:42},{x:-134,y:112},{x:-88,y:128},{x:-135,y:39}],
  [{x:105,y:95},{x:62,y:53},{x:133,y:51},{x:82,y:124},{x:145,y:111}]
 ];
 function region(x,y){
  const area=I.areaAt(x,y);
  if(area?.gate)return area.id==='castle'?0:1;
  const r=Math.hypot(x,y),vale=-36+x*.06+Math.sin(x*.045)*7,marsh=-32+Math.sin(y*.054)*9;
  return r<41+3*Math.sin(Math.atan2(y,x)*3)?0:y<vale?1:x<marsh?2:3;
 }
 function blend(x,y,out=[]){
  const r=Math.hypot(x,y);
  const ruin=1-ease((r-33)/17);
  const valley=1-ease((y+36-x*.06-Math.sin(x*.045)*7+8)/16);
  const marsh=1-ease((x+32-Math.sin(y*.054)*9+8)/16);
  out[0]=ruin;out[1]=(1-ruin)*valley;out[2]=(1-ruin)*(1-valley)*marsh;out[3]=(1-ruin)*(1-valley)*(1-marsh);
  return out;
 }
 function linePoint(x,y){
  let best=64;
  for(const path of paths)for(const s of path.segments){
   if(x<s.minX||x>s.maxX||y<s.minY||y>s.maxY)continue;
   const u=clamp(((x-s.a[0])*s.dx+(y-s.a[1])*s.dy)/s.d2);
   best=Math.min(best,(x-s.a[0]-s.dx*u)**2+(y-s.a[1]-s.dy*u)**2);
  }
  return {d:Math.sqrt(best)};
 }
 function marX(y){return -72+4.4*Math.sin((y-66)/14)+4.7*Math.sin((y-66)/27);}
 function ravineX(y){return 8.3+8.2*Math.sin((y+88)/32)+4.2*Math.sin((y+88)/13);}
 function lavaAt(x,y){
  if(!I.contains(I.outside,x,y)||region(x,y)!==3)return false;
  // Thermal beds stay away from the ambulatory boss terrace and its access roads.
  const down=y-96;
  const arm=Math.abs(x-(120+.49*down+3.7*Math.sin(down*.164)));
  return ((x-122)/8.6)**2+((y-84)/9.25)**2<1||
   (y>91&&y<119&&arm<1.65&&linePoint(x,y).d>2.45);
 }
 function river(x,y){
  if(!I.contains(I.outside,x,y))return null;
  if(y>-12&&y<174&&Math.abs(x-marX(y))<4.2)return {x:marX(y),kind:'water',width:4.2};
  const pool=((x+110)/22)**2+((y-111)/17)**2;
  if(pool<1)return {x:-110,kind:'water',width:18,pool};
  if(y< -56&&y> -155&&Math.abs(x-ravineX(y))<1.7)return {x:ravineX(y),kind:'creek',width:1.7};
  return null;
 }
 function bridgeAt(x,y){return bridges.find(b=>Math.abs(x-b.x)<=b.half&&Math.abs(y-b.y)<=b.width);}
 function walkable(x,y,r=.22){
  const area=I.areaAt(x,y);
  return !!area&&I.contains(area,x,y,r+.19);
 }
 function water(x,y){return !!river(x,y)&&!bridgeAt(x,y);}
 function style(x,y){
  if(lavaAt(x,y))return 6;
  if(bridgeAt(x,y))return 3;
  if(water(x,y))return 5;
  if(I.areaAt(x,y)?.gate)return 2;
  const road=linePoint(x,y);
  if(road.d<1.88+.35*Math.sin(y))return 1;
  if(region(x,y)===3)return 2;
  return 0;
 }
 const geometryLimits=Object.freeze({lavaPerSecond:7});
 // A full object is an occasional silhouette, never a continuous band of vegetation.
 const sizes={
  oak:[.44,.44,4.2],birch:[.32,.32,3.4],dead_tree:[.41,.41,3.4],pine:[.48,.48,5.0],
  rock:[.48,.38,1.6],we_cinder:[.31,.27,.95],we_root:[.29,.27,2.6],we_wall:[1.35,.36,1.9],
  we_spire:[.62,.62,3],we_bastion:[1.18,1.18,3.1],we_pier:[.40,.40,1.8],
  we_statue:[.42,.43,2.35],we_altar:[.65,.50,1.05],we_ossuary:[.79,.42,.76],
  we_arch:[1.5,.30,3.4],we_banner:[.08,.08,2.36],we_rubble:[.37,.35,.49],we_shard:[.23,.23,.77]
 };
 const scenery=[];
 function place(asset,x,y,r=0,s=1,solid=true){
  const dim=sizes[asset],a=dim[(r%2+2)%2]*s,b=dim[1-(r%2+2)%2]*s;
  scenery.push({asset,x,y,r,s,block:solid?[x,y,a,b,dim[2]*s]:null});
 }
 function objects(){
  if(scenery.length)return scenery;
  for(let y=-180;y<=180;y+=11)for(let x=-180;x<=180;x+=11){
   const nx=x+(pr(x,y,5)-.5)*8,ny=y+(pr(x,y,6)-.5)*8,k=region(nx,ny),u=pr(x,y,11);
   if(linePoint(nx,ny).d<3.45||water(nx,ny)||lavaAt(nx,ny)||bridgeAt(nx,ny)||
      places.some(p=>distance(p,{x:nx,y:ny})<6.1))continue;
   let model;
   if(u<([.055,.073,.069,.028][k]))model=['oak','pine','dead_tree','dead_tree'][k];
   else if(u<.47)model=k===3?(pr(x,y,12)<.48?'we_cinder':'rock'):'rock';
   else if(u<.57)model=k===0?'we_rubble':k===3?'we_shard':null;
   else if(u<.60&&k===2)model='we_root';
   if(!model||!walkable(nx,ny))continue;
   const decor=['oak','birch','pine','dead_tree','we_root','we_rubble','we_shard','we_cinder'].includes(model);
   place(model,nx,ny,Math.floor(pr(x,y,23)*4),.73+pr(x,y,37)*(model==='rock'?1.54:.77),!decor);
  }
  function compose(center,layout){
   for(const [asset,x,y,r=0,s=1,solid=true] of layout)place(asset,center.x+x,center.y+y,r,s,solid);
  }
  const fort=[
   ['we_bastion',-5,-3],['we_bastion',5,-3],['we_wall',-2.9,-3.5],['we_wall',1.7,-3.5],
   ['we_pier',-2.9,4],['we_pier',2.9,4],['we_arch',0,4,0,1.6,false],['we_altar',0,-1],['we_banner',-3.5,3,0,1,false],
   ['we_banner',3.5,3,0,1,false],['we_statue',4.3,.0],['we_rubble',-4.9,1,1,1.2,false]
  ];
  for(const p of places){
   if(p.kind==='ruin')compose(p,fort);
   if(p.kind==='altar')compose(p,[['we_altar',0,-2],['we_pier',-2.5,-2],['we_pier',2.5,-2],['we_rubble',-3.1,1,0,1.2,false]]);
   if(p.kind==='boss')compose(p,p.region===1?[['rock',-5.5,-4,0,2.0],['we_spire',-.5,-7,0,1.15],['rock',5.0,4.5,1,1.5]]:
    p.region===2?[['we_root',-5,-3,0,2.7,false],['we_root',5,3,2,2.8,false],['we_altar',-3,6]]:
     p.region===0?[['we_wall',-5,-4,1],['we_spire',-4.5,3.5],['we_ossuary',5.2,-2],['we_banner',3.9,4,0,1,false]]:
      [['we_cinder',-5,-4,0,2,false],['we_shard',5.6,5.4,1,1.6,false],['rock',-6.2,4,0,1.5]]);
  }
  scenery.push(...I.props());
  return scenery;
 }
 function walls(){return objects().flatMap(o=>o.block?[o.block]:[]);}
 function spawns(can){
  const selected=[];
  for(const [r,n,offset] of [[77,8,.24],[139,16,.065]]){
   for(let k=0;k<n;k++){
    const angle=offset+k*TAU/n;
    for(let i=0;i<62;i++){
     const a=angle+Math.sin(i*2.39)*i*.0052,rr=r+(pr(k,i,8)-.5)*Math.min(33,i*2),x=Math.sin(a)*rr,y=Math.cos(a)*rr;
     const p={x,y};
     if(!can(x,y,.5)||water(x,y)||lavaAt(x,y)||selected.some(([u,v])=>Math.hypot(u-x,v-y)<23)||
        places.some(s=>s.kind==='boss'&&distance(p,s)<20))continue;
     selected.push([x,y]);break;
    }
   }
  }
  return selected;
 }
 function loot(can,starts,count=112){
  const all=[];
  function add(x,y,n){
   if(!can(x,y,.30)||water(x,y)||lavaAt(x,y)||Math.hypot(x,y)>177||all.some(([u,v])=>Math.hypot(x-u,y-v)<2.5))return false;
   const rank=n%16===0?4:n%7===0?3:n%5===0?2:n%4===0?1:0;
   const template=n<10?{kind:'weapon',id:43,rank}:n%11===0?{kind:'potion',rank:0}:n%6===0?{kind:'armor',rank}:{kind:'weapon',id:43,rank};
   const type=template.kind==='potion'?'barrel':n%4===0?'crate':'chest';
   all.push([x,y,type,template]);
   return true;
  }
  for(const [i,[x,y]] of starts.entries()){
   for(let j=0;j<10;j++){
    const a=j*TAU/10+i*1.38,d=5.6+j*.33;
    if(add(x+Math.sin(a)*d,y+Math.cos(a)*d,1+i%8))break;
   }
  }
  for(const [i,p] of places.entries()){
   for(let j=0;j<12;j++){
    const a=j*TAU/12+i*.64,d=2.5+j*.55;
    if(add(p.x+Math.sin(a)*d,p.y+Math.cos(a)*d,i*2+j)&&j>4)break;
   }
  }
  for(let i=0;i<1300&&all.length<count;i++){
   const a=i*2.399963,x=Math.cos(a)*(20+pr(i,0,5)*155),y=Math.sin(a)*(20+pr(i,1,7)*155);
   add(x,y,i);
  }
  return all.slice(0,count);
 }
 return Object.freeze({size,half,revision,seed,paths,bridges,places,forges,finalPoints,nests,region,blend,walkable,
  water,river,style,lavaAt,bridgeAt,geometryLimits,objects,walls,spawns,pr,spaces:I});
});
