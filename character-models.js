/* Meshes stay in bone-local coordinates. Only projected joint transforms vary per actor. */
(function characterModels(){
 'use strict';
 const meshes=new Map();
 const palette={skin:'#cf9770',hair:'#392c35',hairLight:'#584047',cloth:'#286267',shade:'#204650',collar:'#426d72',
  leather:'#503831',boot:'#443538',metal:'#879ba2',steel:'#465761',gold:'#e2af67',lining:'#a4503c',
  linen:'#d3c2a3',dark:'#292d36',eye:'#302526'};
 function builder(distant=false){
  const points=[],faces=[];
  function point(x,y,z){points.push([x,y,z]);return points.length-1;}
  function face(a,b,c,material){faces.push([a,b,c,material]);}
  function patch(vertices,material){
   const ids=vertices.map(v=>point(...v));
   for(let i=1;i<ids.length-1;i++)face(ids[0],ids[i],ids[i+1],material);
  }
  // z, width, depth, material above this ring, x/y offset, tilt across x
  function shell(count,rows,cap=true){
   // Preserve the outer profile at match scale. Buried lids and narrow
   // intermediate bevels project to less than a pixel on the distant mesh.
   if(distant){
    count=Math.min(count,5);
    if(rows.length>=4)rows=[rows[0],rows[rows.length-2],rows.at(-1)];
   }
   let prev,material;
   for(const [z,w,d,col,x=0,y=0,tilt=0] of rows){
    const ring=[];
    for(let i=0;i<count;i++){
     const a=(i+.5)*Math.PI*2/count,u=Math.cos(a),v=Math.sin(a);
     ring.push(point(x+w*u,y+d*v,z+tilt*u));
    }
    if(prev){
     for(let i=0;i<count;i++){
      const j=(i+1)%count;face(prev[i],prev[j],ring[j],material);face(prev[i],ring[j],ring[i],material);
     }
    }else if(cap&&!distant)for(let j=1;j<count-1;j++)face(ring[0],ring[j+1],ring[j],col);
    prev=ring;material=col;
   }
   if(cap)for(let i=1;i<count-1;i++)face(prev[0],prev[i],prev[i+1],material);
  }
  return {points,faces,shell,patch};
 }
 function torso(style,f,far){
  const m=builder(far),n=far?5:style==='C'?8:6,c=style==='C';
  const waist=f?.174:.218,shoulder=f?.286:.346;
  // Flared hem, leather girdle, rib cage and sloped shoulder line.
  m.shell(n,[[f?-.228:-.15,f?.35:.285,.185,'cloth',0,-.015,f?.064:-.022],[.065,waist+.02,.154,'leather'],
   [.124,waist,.15,'cloth'],[.385,shoulder-.022,.184,'cloth'],[.49,shoulder,.16,'collar'],[.555,.118,.107,'collar']]);
  m.shell(far?4:6,[[.52,.103,.096,'skin',0,.005],[.673,.086,.086,'skin',0,.018]],!far);
  const chin=f?.085:.123;
  m.shell(n,[[.615,chin,.105,'skin',0,.034],[.706,f?.15:.171,.143,'skin',0,.025],
   [.825,f?.16:.18,.165,'skin',0,.012],[.929,.142,.143,'skin',0,.004]]);
  // Nose and brows are flat wedges. The face points along positive Y.
  const front=(n===6?1:.924)*.165;
  m.patch([[-.034,front+.006,.794],[0,front+.068,.746],[.038,front+.006,.756]].reverse(),'skin');
  for(const sign of [-1,1]){
   const brow=[[.018,.187,.816],[.118,.168,.84],[.109,.17,.817],[.028,.189,.8]];
   const mirror=verts=>verts.map(([x,y,z])=>[x*sign,y,z]);
   m.patch(mirror(sign>0?brow:brow.slice().reverse()),'hair');
   const eye=[[.026,.19,.796],[.107,.172,.803],[.089,.176,.779],[.033,.19,.779]];
   m.patch(mirror(sign>0?eye:eye.slice().reverse()),'eye');
  }
  if(f){
   // A swept temple lock breaks the outline even when the braid is hidden by a cape.
   m.shell(5,[[.646,.024,.025,'hair',-.128,.096],[.727,.053,.045,'hairLight',-.158,.108],
    [.848,.071,.061,'hair',-.136,.081],[.925,.041,.045,'hair',-.105,.068]]);
   m.shell(n,[[.838,.173,.171,'hair',0,-.005,-.054],[.944,.17,.159,'hairLight',-.018,-.01,-.02],[1.017,.075,.072,'hair',-.036,-.027]]);
   m.shell(5,[[.573,.055,.052,'gold',.116,-.093],[.63,.076,.071,'hair',.107,-.115],[.83,.116,.128,'hair',.065,-.083]]);
  }else{
   m.shell(n,[[.832,.182,.164,'hair',0,-.013,.034],[.92,.185,.172,'hairLight',.004,-.017,.033],[.996,.094,.094,'hair',.044,-.025,.012]]);
   m.patch([[-.12,.107,.716],[-.084,.132,.665],[0,.149,.634],[.092,.129,.667],[.127,.108,.716],[0,.171,.675]],'hair');
  }
  if(c){
   // Offset storm mantle; the falling lapel is weighted towards one hip.
   m.shell(8,[[.325,shoulder+.044,.213,'gold',-.028,-.012,.065],[.35,shoulder+.039,.214,'steel',-.027,-.012,.065],
    [.475,shoulder+.02,.191,'metal',-.018,0,.026],[.562,.144,.133,'steel']]);
   m.patch([[-.22,.15,.432],[-.035,.202,.386],[.165,.147,.11],[.083,.17,.071]],'lining');
   m.patch([[-.012,.21,.415],[.027,.222,.378],[-.016,.224,.338],[-.054,.217,.378]],'gold');
   m.patch([[.04,.166,.09],[.193,.12,.081],[.219,.148,-.245],[.13,.185,-.314],[.067,.188,-.15]],'lining');
   if(f){
    m.shell(5,[[.37,.038,.043,'gold',-.164,-.115],[.43,.065,.065,'hair',-.148,-.141],[.61,.068,.076,'hairLight',-.122,-.156],[.79,.089,.086,'hair',-.097,-.135]]);
   }
   m.shell(5,[[.344,.179,.156,'gold',-.30,-.013,.063],[.373,.185,.162,'steel',-.30,-.013,.063],
    [.52,.172,.149,'metal',-.285,0,.029],[.616,.069,.073,'metal',-.24,0,-.012]]);
   // Short high collar and split side falds leave the sword arm free.
   m.patch([[-.19,-.12,.46],[-.19,.044,.51],[-.125,.015,.65],[-.09,-.13,.69]],'steel');
   for(const sign of [-1,1]){
    const panel=[[.16,.114,.11],[.255,.062,.10],[.325,.065,-.19],[.266,.128,-.26],[.215,.149,-.14]];
    m.patch((sign>0?panel:panel.reverse()).map(([x,y,z])=>[x*sign,y,z]),'steel');
   }
   if(!f)m.shell(5,[[.92,.10,.079,'gold',.035,-.12],[.965,.107,.085,'hair',.033,-.139],[1.074,.072,.059,'hairLight',.045,-.155]]);
  }else{
   m.shell(n,[[.43,shoulder*.94,.185,'linen',0,0,.033],[.536,.135,.12,'linen']]);
  }
  return m;
 }
 function limbMesh(part,c,f,far){
  const m=builder(far),n=far?4:c?6:5;
  const r=f?.90:1;
  // Unit length goes from the distal joint to the proximal joint.
  const profiles={
   upper:[[0,.070,.074,'cloth'],[.68,.112,.108,'cloth'],[1,.098,.091,'cloth']],
   fore:[[0,.054,.058,'leather'],[.59,.083,.081,c?'metal':'skin'],[1,.075,.074,'skin']],
   thigh:[[0,.085,.091,'dark'],[.74,.122,.125,'dark'],[1,.115,.11,'dark']],
   shin:[[0,.067,.076,'boot'],[.56,.091,.095,'boot'],[.72,.107,.104,'leather'],[1,.081,.089,'dark']],
   hand:[[-.045,.057,.059,'skin'],[.35,.065,.06,'skin'],[1,.048,.05,'leather']]
  };
  if(part==='shoe'){
   const sole=[-.065,.101,.158,'boot',0,.054],ankle=[.08,.084,.112,'boot',0,.025];
   m.shell(far?4:6,far?[sole,ankle]:[sole,[-.024,.107,.171,'leather',0,.06],ankle]);
  }
  else{
   const rows=profiles[part];
   const reduced=far?[rows[0],rows.at(-1)]:rows;
   m.shell(n,reduced.map(([z,x,y,mat])=>[z,x*r,y*r,mat]),part==='hand');
  }
  return m;
 }
 function mesh(key,make){if(!meshes.has(key))meshes.set(key,make());return meshes.get(key);}
 const projected=[];
 function draw(m,origin,axes,colors){
  for(let i=0;i<m.points.length;i++){
   const [x,y,z]=m.points[i],p=projected[i]||(projected[i]=[0,0,0]);
   for(let j=0;j<3;j++)p[j]=origin[j]+x*axes[0][j]+y*axes[1][j]+z*axes[2][j];
  }
  for(const [a,b,c,col] of m.faces)tri(projected[a],projected[b],projected[c],colors[col]);
 }
 function renderer(style){
  const c=style==='C',palettes=new Map();
  let lastRig,lastPalette;
  function colors(rig){
   if(rig===lastRig)return lastPalette;
   const f=rig.body==='f',key=[f,rig.skin,rig.hair,rig.cloth].join('/');
   if(!palettes.has(key))palettes.set(key,{...palette,skin:rig.skin||palette.skin,
    hair:f?'#623c36':'#443134',cloth:rig.cloth||(c?(f?'#4d657b':'#385b65'):(f?'#496767':'#3d6660'))});
   lastRig=rig;lastPalette=palettes.get(key);
   return lastPalette;
  }
  function distant(rig){return rig.compact||span>6;}
  function part(name,rig){const f=rig.body==='f',far=distant(rig);return mesh(style+name+f+far,()=>limbMesh(name,c,f,far));}
  function bone(name,distal,proximal,side,rig){
   const axis=sub(proximal,distal),z=norm(axis);
   let x=norm(sub(side,mul(z,dot(z,side))));if(len(x)<.01)x=norm(cross(z,Y));
   draw(part(name,rig),distal,[x,cross(z,x),axis],colors(rig));
  }
  return {
   body(world,loc,rig){
    const f=rig.body==='f',origin=world(loc(0,0,0));
    const axes=[[1,0,0],[0,1,0],[0,0,1]].map(v=>sub(world(loc(...v)),origin));
    if(f){axes[2]=add(axes[2],axes[0],c?.043:.024);}
    const far=distant(rig);
    draw(mesh(style+'body'+f+far,()=>torso(style,f,far)),origin,axes,colors(rig));
   },
   leg(h,k,f,toe,basis,rig){
    bone('thigh',k,h,basis[0],rig);bone('shin',f,k,basis[0],rig);
    const v=sub(toe,f),forward=norm([v[0],v[1],0]);
    draw(part('shoe',rig),f,[cross(forward,Z),forward,Z],colors(rig));
   },
   arm(sh,el,ha,basis,rig){
    bone('upper',el,sh,basis[0],rig);bone('fore',ha,el,basis[0],rig);
    bone('hand',add(ha,norm(sub(ha,el)),.057),mix(ha,el,.13),basis[0],rig);
   }
  };
 }
 window.characterRenderers={B:renderer('B'),C:renderer('C')};
})();
