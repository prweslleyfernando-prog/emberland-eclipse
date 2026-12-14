(function worldEvolution(){
 'use strict';
 const S=EmberNet;
 const masonry='#65606a',trim='#99918b',basalt='#453e49',moss='#576955',wood='#514139';
 const statics=['we_bastion','we_spire','we_wall','we_pier','we_ossuary','we_altar','we_statue','we_root'];
 const former=/^(med_|house|cabin|shop|smith|npc$)/;
 const palette=['#77736e','#655f67','#88807a','#615966'];
 function addAsset(id,w,h,parts,solid=false){
  const item={id,w,h,parts,name:id,category:solid?'Construções':'Decoração',solid};
  assetsById.set(id,item);
  if(solid){motionAssets.set(id,item);solidTerrain.add(id);}
 }
 function wall(){
  const p=[B([0,0,.39],[2.70,.68,.71],basalt)];
  for(let i=0;i<3;i++)for(let j=0;j<4-i;j++){
   const x=(j-1.5)*.63+(i%2?.15:0);
   p.push(B([x,0,.25+i*.39],[.64,.73-i*.026,.35],palette[(i+j)%4]));
  }
  return [...p,B([-.75,.38,.42],[.46,.055,.18],moss),B([-.28,.31,1.04],[.37,.15,.10],trim)];
 }
 addAsset('we_wall',2.70,.72,wall(),true);
 addAsset('we_bastion',2.35,2.35,[
  CY([0,0,.27],[2.44,2.44,.54],basalt),CY([0,0,1.29],[2.06,2.06,2.10],masonry),
  CY([0,0,2.32],[2.10,2.10,.15],trim),B([0,1.019,1.5],[.26,.075,.81],'#30313c'),
  ...[-1,.2,1.35,2.6,3.5].map(a=>B([Math.cos(a)*.89,Math.sin(a)*.89,2.64],[.42,.42,.53],masonry)),
  ...[-1,1].map(x=>B([x*.71,.63,.20],[.55,.43,.31],moss))
 ],true);
 addAsset('we_spire',1.25,1.23,[
  B([0,0,.15],[1.25,1.23,.30],basalt),CY([0,0,1.03],[.83,.81,1.60],masonry),
  CY([0,0,1.87],[1.02,1.0,.20],trim),beam([0,0,1.94],[.21,-.13,2.48],.53,.46,masonry),
  B([0,.43,.90],[.19,.026,.55],'#423550')
 ],true);
 addAsset('we_pier',.76,.76,[
  B([0,0,.15],[.75,.75,.30],basalt),CY([0,0,.79],[.48,.48,1.16],masonry),
  B([0,0,1.40],[.64,.62,.16],trim),B([.09,0,1.58],[.37,.43,.26],basalt)
 ],true);
 addAsset('we_arch',3.8,.58,[-1,1].flatMap(sign=>{
  const p=[[1.49*sign,0,1.33],[1.4*sign,0,1.92],[.89*sign,0,2.45],[0,0,3.0]];
  return p.slice(1).map((b,i)=>beam(p[i],b,.37,.49,i===1?trim:masonry));
 }));
 addAsset('we_ossuary',1.55,.80,[
  B([0,0,.17],[1.54,.82,.34],basalt),B([0,0,.35],[1.45,.76,.13],masonry),
  C([-.06,0,.44],[1.37,.67,.21],trim),B([.18,0,.56],[.45,.083,.035],'#a28b68')
 ],true);
 addAsset('we_altar',1.31,1.01,[
  B([0,0,.12],[1.31,1.01,.24],basalt),CY([0,0,.45],[.77,.71,.60],masonry),
  B([0,0,.76],[1.14,.83,.19],trim),B([0,.42,.76],[.49,.027,.065],'#bc8cc3'),
  ...[-.31,.28].map((x,i)=>C([x,.04,.91],[.085,.077,.19+i*.03],'#ffbd78'))
 ],true);
 addAsset('we_statue',.95,.85,[
  B([0,0,.19],[.95,.85,.38],basalt),CY([0,0,.43],[.72,.65,.12],trim),
  C([-.07,0,.88],[.56,.43,.99],masonry),beam([.09,-.01,1.07],[.43,-.04,1.40],.21,.17,trim),
  CY([-.16,.02,1.43],[.25,.25,.26],masonry),B([.34,.26,.41],[.19,.19,.16],moss)
 ],true);
 addAsset('we_banner',.92,.27,[
  B([0,0,1.15],[.078,.077,2.28],wood),B([0,0,2.23],[.89,.075,.11],'#9b7d61'),
  B([-.06,.05,1.67],[.56,.034,.86],'#783f4d'),B([-.18,.05,1.16],[.28,.034,.21],'#783f4d'),
  B([.11,.07,1.24],[.15,.028,.24],'#693844'),B([-.06,.074,1.69],[.091,.025,.27],'#c8a275')
 ]);
 addAsset('we_root',.57,.54,[
  beam([0,0,.12],[.10,-.04,1.50],.23,.23,wood),beam([.10,-.04,1.50],[-.14,0,2.48],.16,.17,wood),
  ...[-1,1].flatMap(i=>[
   beam([0,0,.24],[i*.83,i*.28,.045],.13,.12,'#594739'),
   beam([.07,0,1.45],[i*.76,.22,2.07],.12,.12,wood),
   beam([i*.45,.15,1.82],[i*.58,.25,2.25],.08,.09,'#6f5745')])
 ],true);
 addAsset('we_briar',.5,.47,[
  C([.03,0,.29],[.89,.76,.57],'#4e6760'),C([-.21,.12,.23],[.57,.49,.48],'#576e62'),
  beam([-.25,.12,.10],[.44,-.19,.16],.07,.11,'#604f43')
 ]);
 addAsset('we_cinder',.72,.58,[
  C([0,0,.29],[.93,.73,.58],basalt),C([.20,.03,.54],[.54,.46,.51],'#514150'),
  beam([-.36,.22,.20],[.28,.28,.32],.056,.11,'#f19b60')
 ]);
 addAsset('we_shard',.52,.50,[
  C([0,0,.23],[.64,.58,.50],'#604967'),C([.12,-.09,.45],[.29,.25,.61],'#94678f'),
  C([-.19,.17,.32],[.29,.24,.40],'#714f80')
 ]);
 addAsset('we_stone_bridge',7.9,1.45,[
  B([0,0,.075],[7.9,1.47,.15],'#625f64'),
  ...Array.from({length:10},(_,i)=>B([i*.78-3.51,0,.175],[.755,1.43,.05],palette[i%4])),
  ...[-1,1].flatMap(sign=>[-3.53,-2.08,-.62,.64,2.10,3.55].map((x,i)=>B([x,sign*.68,.335],[.23,.20,i%3?.27:.22],masonry)))
 ]);
 // Landmark layouts are mounted in the existing 220 × 220 world.
 const sites=[
  {name:'Catedral do Eclipse',x:0,y:-8,layout:[['gate',0,-3],['we_spire',-4,-3],['we_spire',4,-3],['we_wall',-4,0,1],['we_wall',4,0,1],['we_altar',0,3],['we_statue',-3,2],['we_statue',3,2],['we_banner',-2,3],['we_banner',2,3]]},
  {name:'Fortaleza das Cinzas',x:48,y:30,layout:[['we_bastion',-4,-3],['we_bastion',4,3],['we_wall',-2,-3],['we_wall',4,0,1],['gate',-1,3],['we_cinder',0,-1],['we_banner',3,1]]},
  {name:'Ponte dos Condenados',x:S.riverX(-18),y:-18,layout:[['we_pier',-5,-1.5],['we_pier',5,1.5],['we_banner',-4,-2.1]]},
  {name:'Templo do Sol Partido',x:20,y:-48,layout:[['gate',0,-3],['we_pier',-3,-1],['we_pier',3,-1],['we_wall',3,2,1],['we_altar',0,2],['we_statue',-3,2]]},
  {name:'Cemitério dos Reis',x:-44,y:35,layout:[['gate',0,-3],['we_ossuary',-3,-1],['we_ossuary',3,-1,1],['we_ossuary',-3,2],['we_ossuary',3,2],['we_root',-4,0]]},
  {name:'Bosque dos Esquecidos',x:-51,y:-34,layout:[['we_root',-4,0],['we_root',4,-1],['we_pier',-2,2],['we_altar',0,3],['we_rubble',2,2]]}
 ];
 addAsset('we_rubble',.62,.62,[C([0,0,.16],[.75,.68,.32],basalt),C([.25,-.18,.11],[.28,.32,.23],trim)]);
 const oldCarve=carveBR24;
 function place(asset,x,y,r=0,s=1){
  const actual=lookup(asset);
  if(!actual||isWater(x,y)&&motionAssets.has(asset))return;
  if(motionAssets.has(asset)&&!canTraverse(x,y,Math.max(actual.w,actual.h)*s*.48))return;
  addWorld(asset,x,y,r,s);
 }
 function gate(x,y,r=0,s=1){
  addWorld('we_arch',x,y,r,s);
  for(const sign of [-1,1])place('we_pier',x+(r?0:1.49*sign*s),y+(r?1.49*sign*s:0),0,s);
 }
 let authoredWorld=null;
 const active=()=>authoredWorld===world;
 carveBR24=function(useArtwork=true){
  oldCarve();
  if(!useArtwork)return;
  authoredWorld=world;
  trails.length=0;
  const sitesOld=allObjects.filter(o=>former.test(o.asset)&&o.asset!=='npc');
  allObjects=allObjects.filter(o=>!former.test(o.asset));
  rebuildBuckets24();
  for(let y=-HALF;y<HALF;y++)for(let x=-HALF;x<HALF;x++){
   const i=index(x,y),[m,z]=world.tiles[i];
   if(S.waterTile(x,y))world.tiles[i]=[5,0];
   else if(m===5)world.tiles[i]=[0,z];
  }
  for(const o of sitesOld){
   const b=biomeBR24(o.x,o.y),i=Math.floor(pr(o.x,o.y,316)*statics.length);
   const type=b===BR4[2]&&i%2?'we_root':statics[i];
   place(type,o.x,o.y,o.r,.80+pr(o.x,o.y,317)*.52);
   if(pr(o.x,o.y,318)>.53)place('we_banner',o.x+.9,o.y-.8,o.r,.81);
  }
  for(const o of allObjects){
   const b=biomeBR24(o.x,o.y),p=pr(o.x,o.y,311);
   if(b===BR4[2]&&['dead_tree','dark_oak','young_tree'].includes(o.asset)&&p<.58)o.asset='we_root';
   if(o.asset==='bush'&&p<.59)o.asset='we_briar';
   if(b===BR4[3]&&o.asset==='crystal')o.asset='we_shard';
   // Cinders are terrain detail. The original rocks continue to supply cover.
   if(b===BR4[3]&&o.asset==='rock'&&p<.32)addWorld('we_cinder',o.x+.48,o.y+.37,o.r,.65);
  }
  for(const y of S.BRIDGES){
   const bridge=allObjects.find(o=>o.asset==='bridge'&&o.y===y&&o.x===S.riverX(y));
   if(bridge)Object.assign(bridge,{asset:'we_stone_bridge',r:0,s:1});
  }
  for(const site of sites)for(const [id,dx,dy,r=0] of site.layout){
   if(id==='gate')gate(site.x+dx,site.y+dy,r||0);
   else place(id,site.x+dx,site.y+dy,r,.92+pr(site.x+dx,site.y+dy,319)*.18);
  }
  rebuildBuckets24();
 };
 const terrainColor=groundColor;
 const toHex=rgb=>'#'+rgb.map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('');
 groundColor=function(x,y,material){
  if(!active()||!brWorldMode24()||(material!==0&&material!==2))return terrainColor(x,y,material);
  const r=Math.hypot(x+.5,y+.5),edgeX=smooth((x+9)/6),edgeY=smooth((y+11)/6);
  const central=1-smooth((r-15)/7);
  const ash=Math.sin(x*.23+y*.19)+Math.cos(y*.33-x*.11)>1.15?'#8a503b':'#574c4f';
  if(central===0&&[0,1].includes(edgeX)&&[0,1].includes(edgeY))return terrainColor(x,y,material);
  const south=mix(color(BR4[2].c),color(ash),edgeX);
  const outdoor=mix(color(BR4[1].c),south,edgeY);
  return toHex(mix(outdoor,color('#8e8579'),central));
 };
 const baseAtmosphere=atmosphere;
 atmosphere=function(){
  if(!active()||!brWorldMode24())return baseAtmosphere();
  const result={...ATM.vale,fog:[.51,.53,.53],grade:[1.02,.99,1.03],haze:.11,bg:'#7a8181'};
  if(eclipseActive()){
   const viewer=arenaViewer(),e=smooth((distBR(viewer,zone)-zone.r+9)/12);
   result.fog=mix(result.fog,[.34,.29,.42],e);
   result.grade=mix(result.grade,[.92,.86,1.06],e);
   result.haze+=.11*e;
  }
  return result;
 };
 const shallow=(x,y)=>EmberExpanseClient.active()?EmberExpanse.water(x,y):S.shallowWater(x,y);
 const trails=[];
 const gait=updateActorGait,rendered=drawEncounters;
 updateActorGait=function(actor,distance,dt){
  gait(actor,distance,dt);
  if(!active()||phaseBR!=='match'||actor.dead||distance<=.015||distance>dt*9||actor.hop>.12||
     !shallow(actor.x,actor.y)||distBR(actor,hero)>20)return;
  if(t<(actor.lastWetRing||0)+.18)return;
  actor.lastWetRing=t;
  if(trails.length>=20)trails.shift();
  trails.push({x:actor.x,y:actor.y,at:t});
 };
 drawEncounters=function(){
  rendered();
  if(!active()||(phaseBR!=='match'&&phaseBR!=='spectate'))return;
  while(trails.length&&t-trails[0].at>.46)trails.shift();
  for(const w of trails){
   const age=(t-w.at)/.46;
   if(age>=0&&inRenderView(w.x,w.y,.1,1))ring(w.x,w.y,.16+age*.37,'#9db8bd',.024*(1-age),.065);
  }
 };
 const atlas=drawMapTo;
 drawMapTo=function(canvas){
  atlas(canvas);
  if(EmberExpanseClient.active()||!active()||!brPlaying24()||canvas.id==='mini')return;
  const ctx=canvas.getContext('2d');
  ctx.save();ctx.font='600 11px Inter,system-ui';ctx.lineWidth=3;ctx.strokeStyle='#181b22';ctx.fillStyle='#eee3c8';
  for(const s of sites){
   const [x,y]=worldToMap(s.x,s.y,canvas);
   ctx.strokeText(s.name,x+4,y-5);ctx.fillText(s.name,x+4,y-5);
  }
  ctx.restore();
 };
 function submergence(actor,x,y){
  if(!active()||!brPlaying24()||!shallow(x,y))return 0;
  return Math.max(0,.17-(actor.hop||0));
 }
 window.EmberWorldArt=Object.freeze({sites,submergence,active});
})();
