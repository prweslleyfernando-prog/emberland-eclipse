(function(){
 'use strict';
 const X=globalThis.EmberExpanse,S=globalThis.EmberNet,I=globalThis.EmberInteriors;
 let collision,worldWalls;const lights=new Map();
 const walls=()=>worldWalls??=X.walls();
 const shared=()=>collision??=S.collider(walls(),X.half,X.water,X);
 const presets=[48,55,62],defaultAngle=55,defaultZoom=100;
 const optionKey='emberland-camera-087';
 const read=()=>{
  try{return JSON.parse(localStorage.getItem(optionKey))||{};}catch{return {};}
 };
 const options=read();
 const limits=(value,min,max,fallback)=>Number.isFinite(Number(value))?cl(Number(value),min,max):fallback;
 let angle=limits(options.angle,45,65,defaultAngle),zoom=limits(options.zoom,80,132,defaultZoom);
 const active=()=>world?.expansion===X.revision;
 const viewActive=()=>active()&&brPlaying24();
 const can=(x,y,r)=>shared().can(x,y,r);
 const line=(a,b,kind)=>!active()||shared().line(a,b,kind);
 const area=()=>viewActive()?I.areaOf(arenaViewer())||I.outside:I.outside;
 let shown=I.outside;
 function targetVisible(target){
  if(!viewActive())return true;
  const viewer=arenaViewer();
  if(!I.same(viewer,target))return false;
  if(line(viewer,target))return true;
  const dx=target.x-viewer.x,dy=target.y-viewer.y,d=Math.hypot(dx,dy)||1;
  const r=target.giant?.55:.31;
  return line(viewer,{x:target.x+dy/d*r,y:target.y-dx/d*r})||
   line(viewer,{x:target.x-dy/d*r,y:target.y+dx/d*r});
 }
 function actorVisible(actor){
  const viewer=arenaViewer();
  if(actor!==viewer&&(actor.veilUntil>t||actor.bless&&!globalThis.EmberBlessingUI?.visible(actor,viewer)))return false;
  if(!viewActive())return true;
  if(actor!==viewer&&actor.bless?.active==='veil'&&actor.bless.until>(actor.blessTime??t))return targetVisible(actor);
  return I.same(viewer,actor)&&(actor===viewer||globalThis.EmberTeamUI?.ally(actor)||targetVisible(actor));
 }
 function landing(actor,skill,point){
  if(!point||!viewActive()||skill?.shape!=='leap')return point;
  const dx=point[0]-actor.x,dy=point[1]-actor.y,d=Math.hypot(dx,dy);
  if(d<.01)return point;
  const step=shared().path(actor.x,actor.y,dx/d,dy/d,Math.min(d,skill.range),.23)/d;
  return [actor.x+dx*step,actor.y+dy*step];
 }
 const base=['#8b8271','#73894f','#556e53','#625054'];
 const stone=['#948a78','#8d8979','#68786b','#796365'];
 const water=['#547b81','#517986','#405c59','#603e3d'];
 const mapBase=[color('#928979'),color('#859865'),color('#58715a'),color('#735961')];
 const mapStone=[color('#a49789'),color('#a29888'),color('#6f8178'),color('#89706e')];
 const mapWater=[color('#59868c'),color('#507990'),color('#456a68'),color('#74493d')];
 let tiles=null,mapAtlas=null;
 function create(){
  seed=X.seed;seedInt=hashSeed(seed);
  if(!tiles){
   const palette=Array.from({length:7},(_,i)=>Object.freeze([i,0]));
   tiles=Array.from({length:N*N},(_,i)=>palette[X.style(i%N-HALF+.5,Math.floor(i/N)-HALF+.5)]);
  }
  world={format:'emberland-world',version:1,name:'Emberland',atmosphere:'vale',size:N,tiles,objects:[],expansion:X.revision};
  allObjects=[];buckets=new Map();nextId=1;
  for(const entry of X.objects()){
   if(!lookup(entry.asset))continue;
   const o={...entry,id:nextId++},key=keyOf(o.x,o.y);
   allObjects.push(o);
   if(!buckets.has(key))buckets.set(key,[]);
   buckets.get(key).push(o);
  }
  shown=I.outside;
  if(!lights.size)for(const a of I.areas)lights.set(a.id,allObjects.filter(o=>o.asset==='torch'&&I.areaOf(o)===a));
  hero.portalCombat=hero.portalReady=0;
  landmarks=X.places.map(p=>({...p,type:p.kind}));roads=[];drops=[];waypoint=null;enemiesLive=[];
  hero.vx=hero.vy=0;hero.blend=hero.run=hero.phase=hero.slowUntil=0;action=null;
  regionName='';worldReady=true;occluded.clear();dirty=true;
 }
 function mesh(o){
  const {w,d,h,col,shape,base}=o.piece;
  if(shape!=='rock'){
   box([o.x,o.y,base+h/2],[w,d,h],col);
   return;
  }
  const step=TAU/7,rings=[0,.54,1].map((level,k)=>Array.from({length:7},(_,j)=>{
   const theta=step*j,x=Math.cos(theta),y=Math.sin(theta);
   const taper=[1,.79,.33][k]*(.84+.15*X.pr(o.id,j,k+4));
   return [o.x+x*w*.52*taper+level*w*.11,o.y+y*d*.57*taper-level*d*.07,level*h*(.79+X.pr(o.id,j,1)*.22)];
  }));
  for(let k=0;k<2;k++)for(let j=0;j<7;j++){
   const next=(j+1)%7;
   quad(rings[k][j],rings[k][next],rings[k+1][next],rings[k+1][j],tone(col,(j%3-1)*8+k*5));
  }
  for(let j=0;j<7;j++)tri(rings[2][j],rings[2][(j+1)%7],[o.x+w*.12,o.y-d*.07,h*1.05],tone(col,12));
 }
 function occludes(o,origin,eye){
  const {w,d,h,base}=o.piece;
  const center=[o.x,o.y,base+h*.5],bounds=[w*.5,d*.5,h*.5];
  let min=.08,max=14;
  for(let j=0;j<3;j++){
   const q=origin[j]-center[j],r=bounds[j]+.10,v=eye[j];
   if(Math.abs(v)<.0001){if(Math.abs(q)>r)return false;continue;}
   const a=(-r-q)/v,b=(r-q)/v;
   min=Math.max(min,Math.min(a,b));max=Math.min(max,Math.max(a,b));
   if(min>max)return false;
  }
  return min<=max;
 }
 const road=['#b3a180','#a99d7c','#89917a','#a28871'];
 const palettes=[base,road,stone].map(row=>row.map(color)),blendWeights=[0,0,0,0],floorRgb=[0,0,0];
 const floorShade=.66+.34*light[2],floorAmbient=1-light[2];
 const vertexX=[0,1,1,0,1,0],vertexY=[0,0,1,0,1,1];
 function floor(x,y,env){
  const m=env.gate?2:tiles[(y+HALF)*N+x+HALF]?.[0]??0;
  let v=(X.pr(x,y,25)-.5)*10+Math.sin(x*.18+y*.26)*4;
  if(env.gate)for(const lamp of lights.get(env.id)||[]){
   const dx=x+.5-lamp.x,dy=y+.5-lamp.y,d=dx*dx+dy*dy;
   if(d<11)v+=10*(1-d/11);
  }
  let named;
  if(env.id==='castle'){
   const rx=x-env.origin;
   if(Math.abs(rx+.5)<2.9&&y>=-19&&y<=8){
    const border=Math.abs(rx+.5)>1.8||y===-19||y===8;
    const weave=(y+22)%4===0&&Math.abs(rx+.5)<.55;
    named=border?'#ab805f':weave?'#9a654f':'#663a54';
    v*=.48;
   }else{
    const seam=y%3===0||((x+(Math.floor(y/3)%2)*2)%4===0);
    named=y<-4?'#665d69':'#5d5863';
    if(seam)v-=3.7;
   }
  }else if(env.id==='cavern'){
   const dx=x+.5-env.origin,vein=Math.abs(dx-(Math.sin(y*.26)*4+6));
   named=vein<.48&&y<-4?'#836b9a':y<-4?'#56516b':'#585163';
  }else if(m===6)named='#a34728';
  else if(m===3){named='#806b52';if(x%2===0)v-=11;}
  else if(m===5)named=water[X.region(x+.5,y+.5)];
  if(named){
   const rgb=color(named);
   for(let k=0;k<3;k++)floorRgb[k]=Math.round(cl(rgb[k]*255+v,0,255))/255;
  }else{
   const cell=palettes[m]||palettes[0],b=X.blend(x+.5,y+.5,blendWeights);
   for(let k=0;k<3;k++){
    const value=cell[0][k]*b[0]+cell[1][k]*b[1]+cell[2][k]*b[2]+cell[3][k]*b[3];
    floorRgb[k]=Math.round(cl(value*255+v,0,255))/255;
   }
  }
  const [r,g,b]=floorRgb;
  floorRgb[0]=cl(r*floorShade*1.035+.013*floorAmbient,0,1);
  floorRgb[1]=cl(g*floorShade+.022*floorAmbient,0,1);
  floorRgb[2]=cl(b*floorShade*.96+.031*floorAmbient,0,1);
 }
 function paint(x0,y0,x1,y1,env,patches=null,step=1){
  const data=patches??new Float32Array((x1-x0)*(y1-y0)*36);
  let offset=patches?patches.length:0;
  for(let y=y0;y<y1;y+=step)for(let x=x0;x<x1;x+=step){
   const w=Math.min(step,x1-x),h=Math.min(step,y1-y);
   floor(x+Math.floor(w/2),y+Math.floor(h/2),env);
   for(let i=0;i<6;i++){
    data[offset++]=x+w*vertexX[i];data[offset++]=y+h*vertexY[i];data[offset++]=0;
    data[offset++]=floorRgb[0];data[offset++]=floorRgb[1];data[offset++]=floorRgb[2];
   }
  }
  return data;
 }
 function resetCamera(immediate){
  tiltGoal=Math.tan(angle*Math.PI/180);zoomGoal=CAM_SPAN*100/zoom;
  if(immediate){camTilt=tiltGoal;span=zoomGoal;}
 }
 function updateCamera(dt){
  resetCamera(false);
  const f=1-Math.exp(-dt*11);
  camTilt+=(tiltGoal-camTilt)*f;span+=(zoomGoal-span)*f;
 }
 function syncView(viewer,announce=false){
  if(!active())return false;
  const next=I.areaOf(viewer)||I.outside;
  if(next===shown)return false;
  globalThis.EmberPresentation?.noteFrameEvent('environment',{from:shown.id,to:next.id});
  shown=next;cam=[viewer.x,viewer.y];camLead=[0,0];camPointer=null;
  occluded.clear();regionName='';updateRegion(true,viewer);dirty=true;
  if(announce){
   transition.textContent=next.gate?name(next):roomStrings().outdoor;
   transition.classList.remove('crossing');
   void transition.offsetWidth;
   transition.classList.add('crossing');
  }
  return true;
 }
 function actionable(actor){
  if(!viewActive()||!actor||actor===hero&&heroOut)return null;
  const route=I.portal(actor);
  return route&&line(actor,route.point)?route:null;
 }
 function portalHint(){
  const next=actionable(hero);
  if(!next)return null;
  // Equipment at an entry remains available outside the immediate door threshold.
  if(nearbyLoot()&&Math.hypot(hero.x-next.point.x,hero.y-next.point.y)>1.32)return null;
  return next;
 }
 function portalLabel(next){return next.enter?roomStrings().enter+' · '+name(next.area):roomStrings().exit;}
 function portalNotice(reason){const text=roomStrings()[reason];if(text)showToast(text);}
 function localTransfer(actor,requested){
  const gate=actionable(actor);
  if(!gate||gate.area.id!==requested||actor===hero&&(action||channel||mechDash)||actor.forge?.job||actor.atk||actor.dash||actor.skillMotion)return false;
  const preview=EmberNet.zoneAt(EmberNet.ECLIPSE_STAGES,(matchTime+I.settings.entryBuffer)*EmberNet.HZ,eclipsePlan?.center||[0,0]);
  const reason=I.permission(actor,gate,t,preview,zone);
  if(reason){if(actor===hero)portalNotice(reason);return false;}
  const point=I.arrival(gate,shared(),[hero,...enemiesLive]);
  if(!point)return false;
  actor.x=point.x;actor.y=point.y;actor.vx=actor.vy=actor.hop=0;
  actor.portalReady=t+I.settings.cooldown;actor.portalEntered=t;
  actor.a=gate.enter?Math.PI:0;
  for(let j=arenaAttacks.length-1;j>=0;j--)if(arenaAttacks[j].owner===actor)arenaAttacks.splice(j,1);
  if(actor===hero){
   resetControls();damageTexts=[];syncView(hero,true);updateLootPrompt();
   audioFX('dash');
  }
  return true;
 }
 const labels={
  pt:['Câmera','Inclinação','Zoom','Restaurar câmera','Mapa da partida','Ruínas, vale, pântano e cratera','Linha contínua: zona atual. Tracejada: próxima zona.'],
  es:['Cámara','Inclinación','Zoom','Restaurar cámara','Mapa de la partida','Ruinas, valle, pantano y cráter','Línea continua: zona actual. Discontinua: próxima zona.'],
  en:['Camera','Tilt','Zoom','Reset camera','Match map','Ruins, valley, swamp and crater','Solid line: current zone. Dashed: next zone.']
 };
 const localized=()=>labels[document.documentElement.lang.slice(0,2)]||labels.en;
 const phrases={
  pt:{outdoor:'Mundo principal',enter:'Entrar',exit:'Sair para o Vale',combat:'Saia do combate antes de usar a passagem.',wait:'A passagem já pode ser usada em instantes.',eclipse:'O Eclipse está próximo. A entrada está fechada.',unavailable:'Passagem indisponível.',warning:'Eclipse se aproximando · procure a saída',danger:'O Eclipse alcançou a entrada · saia agora'},
  en:{outdoor:'Overworld',enter:'Enter',exit:'Exit to the valley',combat:'Leave combat before using the passage.',wait:'The passage will be ready shortly.',eclipse:'The Eclipse is near. Entry is closed.',unavailable:'Passage unavailable.',warning:'Eclipse approaching · find the exit',danger:'The Eclipse reached the entrance · exit now'},
  es:{outdoor:'Mundo principal',enter:'Entrar',exit:'Salir al valle',combat:'Sal del combate antes de usar el paso.',wait:'El paso estará disponible en unos instantes.',eclipse:'El Eclipse se acerca. La entrada está cerrada.',unavailable:'Paso no disponible.',warning:'El Eclipse se acerca · busca la salida',danger:'El Eclipse llegó a la entrada · sal ahora'}
 };
 const lang=()=>document.documentElement.lang.slice(0,2);
 const roomStrings=()=>phrases[lang()]||phrases.en;
 const name=area=>lang()==='pt'?area.name:lang()==='es'?area.spanish:area.english;
 const transition=document.createElement('div');
 transition.id='roomTransition';transition.setAttribute('aria-live','polite');document.body.append(transition);
 function roomWarning(){
  const a=area();
  if(!a.gate)return '';
  if(!I.inZone(a.gate,zone))return roomStrings().danger;
  const forecast=S.zoneAt(S.ECLIPSE_STAGES,(matchTime+I.settings.entryBuffer)*S.HZ,eclipsePlan?.center||[0,0]);
  return !I.inZone(a.gate,forecast,3)?roomStrings().warning:'';
 }
 function miniInterior(canvas){
  const a=area();
  if(canvas.id!=='mini'||!a.gate)return false;
  const p=arenaViewer(),g=canvas.getContext('2d'),w=canvas.width,h=canvas.height,scale=w/68;
  const [l,top,r,b]=a.bounds,x=v=>w/2+(v-a.origin)*scale,y=v=>h/2+v*scale;
  g.clearRect(0,0,w,h);g.save();g.beginPath();g.arc(w/2,h/2,w/2-3,0,TAU);g.clip();
  g.fillStyle='#23232b';g.fillRect(0,0,w,h);g.fillStyle=a.id==='cavern'?'#544963':'#61545b';
  g.fillRect(x(l),y(top),(r-l)*scale,(b-top)*scale);
  g.fillStyle='#2e2a35';
  for(const row of walls()){
   const [px,py,hx,hy]=row;
   if(I.areaAt(px,py)!==a)continue;
   g.fillRect(x(px-hx),y(py-hy),hx*scale*2,hy*scale*2);
  }
  g.fillStyle='#e8ad64';g.fillRect(x(a.door.x)-3,y(a.door.y)-2,6,4);
  const heading=[Math.sin(p.a),Math.cos(p.a)];g.fillStyle='#f0ede5';
  g.beginPath();g.moveTo(x(p.x)+heading[0]*6,y(p.y)+heading[1]*6);
  g.lineTo(x(p.x)-heading[1]*3-heading[0]*3,y(p.y)+heading[0]*3-heading[1]*3);
  g.lineTo(x(p.x)+heading[1]*3-heading[0]*3,y(p.y)-heading[0]*3-heading[1]*3);g.closePath();g.fill();
  g.restore();g.strokeStyle=roomWarning()?'#f28c69':'#b5aa85';g.lineWidth=2;
  g.beginPath();g.arc(w/2,h/2,w/2-3,0,TAU);g.stroke();
  return true;
 }

 function printLegend(){
  const div=$('legend'),q=localized(),title=document.createElement('b');
  const env=area();title.textContent=(env.gate?name(env)+' · ':'')+q[4]+' · '+X.size+' × '+X.size;
  div.replaceChildren(title,document.createElement('br'),q[5],document.createElement('br'),q[6]);
 }
 function atlas(){
  if(mapAtlas)return mapAtlas;
  const image=document.createElement('canvas');image.width=image.height=X.size;
  const ctx=image.getContext('2d'),data=ctx.createImageData(X.size,X.size);
  for(let i=0;i<X.size*X.size;i++){
   const x=i%X.size-X.half+.5,y=Math.floor(i/X.size)-X.half+.5,m=tiles[i][0];
   const k=X.region(x,y),n=i*4;
   const c=m===1?color('#c0ad8c'):m===6?color('#ee8649'):m===5?mapWater[k]:m===2?mapStone[k]:mapBase[k];
   for(let j=0;j<3;j++)data.data[n+j]=c[j]*255;
   data.data[n+3]=255;
  }
  ctx.putImageData(data,0,0);mapAtlas=image;return image;
 }
 const placesByPriority=[...X.places].sort((a,b)=>Number(b.kind==='entrance')-Number(a.kind==='entrance'));
 const labelWidths=new Map();
 function drawMap(g,canvas,xy,mini){
  const viewer=mini?arenaViewer():null,labels=mini?null:[];
  if(labels){g.font='600 10px system-ui';g.textAlign='center';g.strokeStyle='#262122';g.lineWidth=2.5;}
  for(const p of placesByPriority){
   if(mini&&Math.hypot(p.x-viewer.x,p.y-viewer.y)>54)continue;
   const [x,y]=xy(p.x,p.y);
   g.fillStyle=p.kind==='entrance'?'#d3b4ee':p.kind==='bridge'?'#f5c87b':'#f3e5c5';
   g.fillRect(x-1.7,y-1.7,3.4,3.4);
   if(mini||canvas.width<340)continue;
   const text=I.byId.has(p.id)?name(I.byId.get(p.id)):p.name;
   let half=labelWidths.get(text);
   if(half===undefined){half=g.measureText(text).width/2+3;labelWidths.set(text,half);}
   const center=cl(x,half,canvas.width-half);
   for(const baseline of [y-5,y+13]){
    const left=center-half,right=center+half,top=baseline-10,bottom=baseline+3;
    if(top<4||bottom>canvas.height-4||labels.some(row=>left<row.right&&right>row.left&&top<row.bottom&&bottom>row.top))continue;
    labels.push({left,right,top,bottom});
    g.strokeText(text,center,baseline);g.fillText(text,center,baseline);break;
   }
  }
 }
 const field=document.createElement('fieldset');
 field.className='expanseCamera';
 field.innerHTML='<legend></legend><label><span></span> <output></output><input type="range" min="45" max="65" step="1"></label>'+
  '<div class="cameraPresets"></div><label><span></span> <output></output><input type="range" min="80" max="132" step="1"></label><button type="button"></button>';
 const [tiltControl,zoomControl]=field.querySelectorAll('input'),[tiltLabel,zoomLabel]=field.querySelectorAll('label span');
 const [tiltValue,zoomValue]=field.querySelectorAll('output'),reset=field.querySelector('button');
 function syncOptions(){
  const q=localized();
  field.querySelector('legend').textContent=q[0];tiltLabel.textContent=q[1];zoomLabel.textContent=q[2];reset.textContent=q[3];
  tiltControl.value=angle;zoomControl.value=zoom;tiltValue.value=angle+'°';zoomValue.value=zoom+'%';
  for(const b of presetButtons)b.setAttribute('aria-pressed',String(Number(b.dataset.angle)===angle));
 }
 function save(a,z){
  angle=limits(a,45,65,defaultAngle);zoom=limits(z,80,132,defaultZoom);syncOptions();
  try{localStorage.setItem(optionKey,JSON.stringify({angle,zoom}));}catch{}
  dirty=true;
 }
 const presetButtons=presets.map(a=>{
  const b=document.createElement('button');
  b.type='button';b.textContent=a+'°';b.dataset.angle=a;
  b.addEventListener('click',()=>save(a,zoom));field.querySelector('.cameraPresets').append(b);
  return b;
 });
 tiltControl.addEventListener('input',()=>save(tiltControl.value,zoom));
 zoomControl.addEventListener('input',()=>save(angle,zoomControl.value));
 reset.addEventListener('click',()=>{save(defaultAngle,defaultZoom);camReset();});
 document.querySelector('#deviceSettings article').insertBefore(field,$('dropHelmet'));
 new MutationObserver(syncOptions).observe(document.documentElement,{attributeFilter:['lang']});
 syncOptions();
 const css=document.createElement('style');
 css.textContent='.expanseCamera{border:1px solid #67717a66;margin:10px 0;padding:8px 10px;text-align:left;color:#f0ede5}.expanseCamera legend,.expanseCamera output{color:#e8ad64}.expanseCamera output{float:right;font-variant-numeric:tabular-nums}.expanseCamera input{display:block;width:100%;margin:3px 0 7px}.cameraPresets{display:flex;gap:6px}.expanseCamera .cameraPresets button{flex:1;min-height:32px;margin:0 0 6px}.expanseCamera button[aria-pressed=true]{border-color:#e8ad64;color:#ffe0a8}';
 css.textContent+='#roomTransition{position:fixed;inset:0;display:grid;place-items:center;z-index:250;pointer-events:none;opacity:0;background:#18141e;color:#f0ede5;font:700 24px Barlow Condensed,system-ui}#roomTransition.crossing{animation:room-crossing .46s both}@keyframes room-crossing{0%{opacity:.91}40%{opacity:.68}100%{opacity:0}}@media(prefers-reduced-motion:reduce){#roomTransition.crossing{animation-duration:.12s}}';
 document.head.append(css);
 globalThis.EmberExpanseClient=Object.freeze({get geometry(){return shared();},active,viewActive,can,line,targetVisible,actorVisible,landing,create,paint,mesh,occludes,resetCamera,updateCamera,area,syncView,portalHint,portalLabel,portalNotice,localTransfer,actionable,roomWarning,miniInterior,name,printLegend,drawMap,atlas});
})();
