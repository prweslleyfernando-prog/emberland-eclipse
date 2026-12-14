(function presentation(){
  'use strict';

  const storageKey='emberland-graphics-v1';
  const profiles=[
    {resolution:.62,shadows:.36,particles:.34,effects:.48,vegetation:.42,lighting:.48,eclipse:.45},
    {resolution:.80,shadows:.65,particles:.63,effects:.72,vegetation:.72,lighting:.72,eclipse:.68},
    {resolution:1,shadows:.86,particles:.86,effects:1,vegetation:1,lighting:1,eclipse:1},
    {resolution:1.20,shadows:1,particles:1,effects:1,vegetation:1,lighting:1,eclipse:1}
  ];
  const fields={
    resolution:['Resolução interna',[[.48,'48%'],[.55,'55%'],[.62,'62%'],[.80,'80%'],[1,'100%'],[1.20,'120%']]],
    shadows:['Sombras',[[0,'Desligadas'],[.36,'Baixas'],[.65,'Médias'],[.86,'Altas'],[1,'Ultra']]],
    particles:['Partículas',[[.34,'Baixas'],[.63,'Médias'],[.86,'Altas'],[1,'Ultra']]],
    effects:['Efeitos',[[.48,'Baixos'],[.72,'Médios'],[1,'Altos']]],
    vegetation:['Vegetação decorativa',[[.42,'Baixa'],[.72,'Média'],[1,'Alta']]],
    lighting:['Iluminação',[[.48,'Baixa'],[.72,'Média'],[1,'Alta']]],
    eclipse:['Detalhes do Eclipse',[[.45,'Baixos'],[.68,'Médios'],[1,'Altos']]],
    cosmetics:['Efeitos cosméticos',[[0,'Desligados'],[.55,'Reduzidos'],[1,'Completos']]],
    antialias:['Antialiasing',['off','on'].map(v=>[v,v==='on'?'Ligado (ao reabrir)':'Desligado (ao reabrir)'])],
    fps:['Limite de FPS',[[30,'30'],[60,'60'],[0,'Ilimitado']]]
  };
  const names=['low','medium','high','ultra'];
  const labelNames=['Automático','Baixo','Médio','Alto','Ultra'];
  let prefs={preset:'auto',options:{}},raw;
  try{raw=JSON.parse(localStorage.getItem(storageKey)||'null');}catch{}
  if(raw){
    if(['auto',...names].includes(raw.preset))prefs.preset=raw.preset;
    for(const [key,[,choices]] of Object.entries(fields)){
      if(choices.some(([value])=>value===raw.options?.[key]))prefs.options[key]=raw.options[key];
    }
  }
  const renderer=gl?webglAdapter:'Canvas 2D';
  const antialias=gl?.getContextAttributes()?.antialias??false;
  const knownSoftware=softwareAdapter;
  let autoLevel=1,lowerScale=0;
  let quality,nextDraw=0,lastLabel=0,localFrame=0,qualityChangedAt=performance.now();
  let autoWindowAt=0,autoCount=0,autoSlow=0,autoWork=0,autoSimulation=0,lastDrawAt=0;
  const chunkSize=12,maxChunks=56,visible=[],chunkCache=new Map(),transparent=[];
  const sectorBudget={ms:2.2,sectors:3,grounds:2,uploads:2,meshes:10};
  const candidates=[],sectorJobs=[],terrainScratch=[],fallbackGround=[],meshScratch=[],gpuPool=[];
  const ahead={center:[0,0,0],right:null,up:null,w:0,h:0};
  let lastSectorX=NaN,lastSectorY=NaN,prefetchX=0,prefetchY=0,sectorArea=null;
  let fallbackBuffer=null,poolBytes=0,sectorMs=0,sectorPending=0,fallbackCount=0,bufferReuses=0,staticUploads=0;
  let chunkWorld=null,chunkBuckets=null,chunkStyle='',terrainWork=0,visibleObjects=0;
  const staticObjectKinds=new Set(['spawn','mob']);
  const lowDecor=new Set(['wildflowers','grass','flower','flowers','mushrooms']);
  const scratchArrays=new Map(),gpuCapacity=new Map();
  const dynamic=[];
  let projection=null;
  let diagnosticsOpen=false,frameDraws=0,frameTriangles=0,frameParticles=0;
  let frameUpdate=0,frameHud=0,frameCull=0,frameActors=0,frameRendered=0,tickActors=0;
  let frameWorldSubmit=0,frameDynamic=0,frameEffects=0;
  let lastSections={},sections={};
  const sum=values=>values.reduce((total,value)=>total+value,0);
  const mean=values=>values.length?sum(values)/values.length:null;
  function beginSection(){return diagnosticsOpen?performance.now():null;}
  function endSection(name,start){
    if(start!==null&&start!==undefined)sections[name]=(sections[name]||0)+performance.now()-start;
  }
  const particlePool=Array.from({length:96},()=>({p:null,r:0,col:'',a:0}));
  let particleUsed=0;
  const detail={gl:!!gl,renderer,knownSoftware,webglAdapter,rejectedWebGL,antialias,frames:[],renderTimes:[],updates:[],hudTimes:[],cullTimes:[],started:0,frameCount:0,over50:0,
    now:0,last:0,cpuDraw:0,cpuUpdate:0,draws:0,triangles:0,objects:0,particles:0,chunkBuilds:0,width:0,height:0,
  };
  function currentQuality(){
    const level=prefs.preset==='auto'?autoLevel:names.indexOf(prefs.preset);
    const resolution=prefs.preset==='auto'&&level===0?Math.round((profiles[level].resolution-lowerScale)*100)/100:profiles[level].resolution;
    return {...profiles[level],resolution,fps:(!gl||level===0)?30:60,antialias:'off',cosmetics:level<2?.55:1,...prefs.options};
  }

  const settings=document.createElement('details');
  settings.id='graphicsSettings';
  const heading=document.createElement('summary');
  heading.textContent='Gráficos';settings.append(heading);
  const selects={};
  function selector(key,label,options){
    const id='graphics-'+key,lab=document.createElement('label'),select=document.createElement('select');
    lab.htmlFor=id;lab.textContent=label;select.id=id;
    for(const [value,text] of options)select.add(new Option(text,value));
    settings.append(lab,select);
    selects[key]=select;return select;
  }
  const preset=selector('preset','Qualidade',['auto',...names].map((value,i)=>[value,labelNames[i]]));
  for(const [key,[label,options]] of Object.entries(fields))selector(key,label,options).addEventListener('change',()=>{
    prefs.options[key]=options.find(([value])=>String(value)===selects[key].value)[0];apply(true);
  });
  const rendererNote=document.createElement('p');
  settings.append(rendererNote);
  ds.querySelector('article').append(settings);
  preset.addEventListener('change',()=>{prefs={preset:preset.value,options:{}};lowerScale=0;apply(true);});

  function apply(save=false){
    quality=currentQuality();qualityChangedAt=performance.now();nextDraw=0;
    autoWindowAt=autoCount=autoSlow=autoWork=autoSimulation=0;
    preset.value=prefs.preset;
    for(const key of Object.keys(fields))selects[key].value=String(quality[key]);
    const active=prefs.preset==='auto'?' · nível '+labelNames[autoLevel+1]:'';
    const backend=gl?'WebGL · '+renderer:'Canvas 2D'+(rejectedWebGL?' · WebGL com ressalva de desempenho':'');
    rendererNote.textContent=backend+active+(gl&&antialias?' · AA ativo':'');
    if(save){try{localStorage.setItem(storageKey,JSON.stringify(prefs));}catch{}}
    resize();dirty=true;
  }

  let pendingCanvasSize=null;
  function resizeCanvas(){
    const rect=cv.getBoundingClientRect();
    const pixelRatio=Math.min(devicePixelRatio||1,quality.resolution>=1.2?1.5:1.15);
    const factor=Math.min(pixelRatio*quality.resolution,(gl?1440:660)/Math.max(1,rect.width),(gl?900:405)/Math.max(1,rect.height));
    const width=Math.max(1,Math.round(rect.width*factor)),height=Math.max(1,Math.round(rect.height*factor));
    pendingCanvasSize=cv.width!==width||cv.height!==height?[width,height]:null;
    if(pendingCanvasSize)dirty=true;
  }

  function adapt(frameMs,renderMs,simulationMs,now){
    if(prefs.preset!=='auto'||document.hidden||phaseBR!=='match'||paused||
      now-qualityChangedAt<2300||now-(metricsBlockedAt||0)<2300||frameMs<=0)return;
    if(!autoWindowAt)autoWindowAt=now;
    autoCount++;
    if(frameMs>(quality.fps===30?43:25))autoSlow++;
    autoWork+=renderMs;autoSimulation+=simulationMs;
    if(now-autoWindowAt<3000)return;
    const slow=autoSlow/autoCount,render=autoWork/autoCount,simulation=autoSimulation/autoCount;
    const renderLimited=render>=8||simulation<render+3;
    if(slow>.24&&autoLevel>0&&renderLimited){
      autoLevel--;apply();
    }else if(slow>.34&&autoLevel===0&&renderLimited&&lowerScale<.13&&!('resolution' in prefs.options)){
      lowerScale=lowerScale===0?.07:.14;apply();
    }else if(slow<.04&&render+simulation<(quality.fps===30?13:8)&&autoCount>65&&now-qualityChangedAt>14000){
      if(lowerScale){lowerScale=lowerScale>.07?.07:0;apply();}
      else if(gl&&autoLevel<(!renderer||renderer==='WebKit WebGL'?2:3)){autoLevel++;apply();}
    }
    autoWindowAt=autoCount=autoSlow=autoWork=autoSimulation=0;
  }

  const recent=Array.from({length:5},()=>({networkSample:{}})), incidents=[], pendingIncidents=[], milestones=[], tasks=[];
  const incidentContexts=['match','lobby','other','hidden'];
  const worst=Object.fromEntries(incidentContexts.map(key=>[key,[]]));
  const counts=Object.fromEntries(incidentContexts.map(key=>[key,{frames:0,over50:0,over100:0,over250:0,worstMs:0}]));
  const thresholds={over50:0,over100:0,over250:0},worstTasks=[];
  let serial=0,samples=0,lastFinished=0,heap=null,heapDelta=null,heapAt=-Infinity,lastPhase=null,hiddenAt=null;
  let rebuildMs=0,meshBuilds=0,newChunks=0,evictions=0,bufferCreates=0,uploadBytes=0,arrayBytes=0;
  function resetFrameHistory(){
    samples=lastFinished=0;pendingIncidents.length=0;
  }
  function noteFrameEvent(type,value){
    if(type==='map'){lastDrawAt=0;resetFrameHistory();}
    remember(milestones,{at:performance.now(),type,value},48);
  }
  if(typeof PerformanceObserver!=='undefined'&&PerformanceObserver.supportedEntryTypes?.includes('longtask')){
    const observer=new PerformanceObserver(list=>{
      for(const entry of list.getEntries()){
        const task={at:entry.startTime,duration:entry.duration};
        remember(tasks,task,32);
        if(worstTasks.length<24||task.duration>worstTasks.at(-1).duration){
          worstTasks.push(task);worstTasks.sort((a,b)=>b.duration-a.duration);
          if(worstTasks.length>24)worstTasks.pop();
        }
      }
    });
    observer.observe({entryTypes:['longtask']});
  }
  window.addEventListener('focus',()=>noteFrameEvent('focus',true));
  window.addEventListener('blur',()=>noteFrameEvent('focus',false));
  function copySample({networkSample,...sample}){
    if(sample.network)sample.network={...sample.network};
    return sample;
  }
  function captureFrame(now,frame,update,draw){
    if(document.hidden){
      resetFrameHistory();
      return;
    }
    if(lastPhase!==phaseBR){resetFrameHistory();lastPhase=phaseBR;}
    const interval=lastFinished?frame:0,finishInterval=lastFinished?now-lastFinished:0;
    lastFinished=now;
    const context=phaseBR==='lobby'?'lobby':phaseBR==='match'||phaseBR==='spectate'?'match':'other';
    const totals=counts[context];
    if(interval>0){totals.frames++;totals.worstMs=Math.max(totals.worstMs,interval);}
    if(interval>50){totals.over50++;if(interval>100)totals.over100++;if(interval>250)totals.over250++;}
    if(now-heapAt>=1000){
      const next=performance.memory?.usedJSHeapSize??null;
      heapDelta=heap!==null&&next!==null?next-heap:null;
      heap=next;heapAt=now;
    }
    let archived;
    if(interval>50&&context==='match'){
      thresholds.over50++;
      if(interval>100)thresholds.over100++;
      if(interval>250)thresholds.over250++;
    }
    const beforeSlot=recent[serial%recent.length];
    if(interval>50){
      const before=[];
      for(let i=serial-samples;i<serial;i++)before.push(copySample(recent[i%recent.length]));
      const level=interval>250?250:interval>100?100:50;
      archived={serial,level,context,iso:new Date(performance.timeOrigin+now).toISOString(),
        sample:null,before,after:[],events:milestones.filter(e=>e.at>=now-interval-1000)};
    }
    Object.assign(beforeSlot,{
      at:now,elapsed:interval,rafInterval:interval,finishInterval,fps:interval>0?1000/interval:null,phase:phaseBR,
      update,draw,hud:frameHud,cull:frameCull,worldSubmit:frameWorldSubmit,dynamic:frameDynamic,effectSubmit:frameEffects,
      focused:document.hasFocus(),hidden:false,
      terrainWork,rebuildMs,meshBuilds,newChunks,evictions,bufferCreates,bufferReuses,uploadBytes,arrayBytes,
      sectorMs,sectorPending,fallbackCount,staticUploads,
      nearby:visualActors.length,visualEntered,visualLeft,environment:context==='lobby'?null:visualArea?.id??null,
      heap,heapDelta,heapSampleAt:heapAt,network:globalThis.EmberOnline?.frameTelemetry?.(beforeSlot.networkSample)??null
    });
    if(pendingIncidents.length||archived){
      const sample=copySample(beforeSlot);
      for(const entry of pendingIncidents)entry.after.push(sample);
      if(pendingIncidents[0]?.after.length===5)pendingIncidents.shift();
      if(archived){
        archived.sample=sample;
        remember(incidents,archived,32);pendingIncidents.push(archived);
        const pool=worst[context],min=pool[pool.length-1];
        if(pool.length<12||interval>min.sample.elapsed){
          pool.push(archived);pool.sort((a,b)=>b.sample.elapsed-a.sample.elapsed);if(pool.length>12)pool.pop();
        }
      }
    }
    serial++;samples=Math.min(samples+1,recent.length);
  }
  function stallHistory(){
    return {version:2,timeOrigin:performance.timeOrigin,thresholds:{...thresholds},incidents:[...incidents],
      worstByContext:Object.fromEntries(incidentContexts.map(key=>[key,[...worst[key]]])),
      contexts:Object.fromEntries(incidentContexts.map(key=>[key,{...counts[key]}])),
      events:[...milestones],longTasks:[...tasks],worstLongTasks:[...worstTasks],
      intervalNote:'Frame stall thresholds use rAF intervals. The preceding sample reports CPU work before the gap. Background time is tracked separately.',
      heapNote:'Sampled JS heap and known buffer allocations; GC is not inferred.'};
  }

  let metricsBlockedAt=0;
  document.addEventListener('visibilitychange',()=>{
    lastDrawAt=0;resetFrameHistory();metricsBlockedAt=performance.now();
    if(document.hidden)hiddenAt=metricsBlockedAt;
    else if(hiddenAt!==null){
      const duration=metricsBlockedAt-hiddenAt;
      counts.hidden.intervals=(counts.hidden.intervals??0)+1;
      counts.hidden.duration=(counts.hidden.duration??0)+duration;
      const background=worst.hidden;
      background.push({start:hiddenAt,duration});background.sort((a,b)=>b.duration-a.duration);
      if(background.length>12)background.pop();
      hiddenAt=null;
    }
    noteFrameEvent('visibility',document.visibilityState);
  });

  function freeChunk(chunk){
    evictions++;
    if(chunk.ground?.gpu)releaseBuffer(chunk.ground.gpu);
    if(chunk.gpu)releaseBuffer(chunk.gpu);
  }
  function resetChunks(){
    for(const chunk of chunkCache.values())freeChunk(chunk);
    chunkCache.clear();visible.length=0;
    sectorArea=null;
  }

  function objectsAround(x0,y0,x1,y1,margin){
    const result=[];
    for(let col=Math.floor((x0-margin)/8);col<=Math.floor((x1+margin)/8);col++){
      for(let row=Math.floor((y0-margin)/8);row<=Math.floor((y1+margin)/8);row++){
        for(const o of buckets.get(col+','+row)||[]){
          if(o.x>=x0-margin&&o.y>=y0-margin&&o.x<x1+margin&&o.y<y1+margin)result.push(o);
        }
      }
    }
    return result;
  }

  function releaseBuffer(slot){
    if(gpuPool.length>=24||poolBytes+slot.capacity>2*1024*1024){gl.deleteBuffer(slot.buffer);return;}
    gpuPool.push(slot);poolBytes+=slot.capacity;
  }

  function sectorBuffer(byteLength){
    let best=-1;
    for(let i=0;i<gpuPool.length;i++){
      const size=gpuPool[i].capacity;
      if(size>=byteLength&&size<=byteLength*2&&(best<0||size<gpuPool[best].capacity))best=i;
    }
    if(best>=0){
      const [slot]=gpuPool.splice(best,1);
      poolBytes-=slot.capacity;bufferReuses++;return slot;
    }
    const capacity=2**Math.ceil(Math.log2(Math.max(256,byteLength)));
    const buffer=gl.createBuffer();bufferCreates++;
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,capacity,gl.STATIC_DRAW);
    return {buffer,capacity};
  }

  function uploadSector(slot,data,first=0){
    gl.bindBuffer(gl.ARRAY_BUFFER,slot.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER,first*4,data);
    uploadBytes+=data.byteLength;staticUploads++;
  }

  function createChunk({ix,iy,key}){
    const started=performance.now();
    newChunks++;
    const x=ix*chunkSize,y=iy*chunkSize,endX=x+chunkSize,endY=y+chunkSize;
    const nearby=objectsAround(x,y,endX,endY,0);
    const meshes=[],bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
    for(const o of nearby){
      if(o.x<x||o.y<y||o.x>=endX||o.y>=endY||staticObjectKinds.has(o.asset))continue;
      if(lowDecor.has(o.asset)&&(o.id%11)/11>quality.vegetation)continue;
      const asset=lookup(o.asset);
      if(!asset)continue;
      const box=objectBounds(o,asset);
      for(let axis=0;axis<3;axis++){
        bounds[axis]=Math.min(bounds[axis],box[axis]);
        bounds[axis+3]=Math.max(bounds[axis+3],box[axis+3]);
      }
      meshes.push({o,asset,bounds:box,visible:false,built:false,first:0,count:0,data:null,chunk:null});
    }
    const chunk={ix,iy,ground:null,meshes,unbuilt:meshes.length,packed:[],ranges:[],bounds,data:null,gpu:null,length:0,used:localFrame};
    chunkCache.set(key,chunk);
    rebuildMs+=performance.now()-started;
    return chunk;
  }

  const localBounds=new WeakMap();
  function objectBounds(o,asset){
    let x,y,low,high;
    if(o.piece){
      const {w,d,h,shape,base}=o.piece;
      x=w*(shape==='rock'?.68:.5);y=d*(shape==='rock'?.68:.5);
      low=shape==='rock'?0:base;high=shape==='rock'?h*1.06:base+h;
    }else{
      let model=localBounds.get(asset);
      if(!model){
        model=[0,0,0,0];
        for(const part of asset.parts){
          const [px,py,pz]=part.p,[w,d,h]=part.s;
          const diagonal=Math.hypot(w,d,h)*.5;
          model[0]=Math.max(model[0],Math.abs(px)+diagonal);
          model[1]=Math.max(model[1],Math.abs(py)+diagonal);
          model[2]=Math.min(model[2],pz-diagonal);
          model[3]=Math.max(model[3],pz+Math.max(diagonal,h));
        }
        localBounds.set(asset,model);
      }
      const [u,v,lo,hi]=model,s=o.s,z=o.preview?0:globalThis.EmberExpanseClient?.active()?0:o.asset==='bridge'?(o.z??heightAt(o.x,o.y)):tileAt(o.x,o.y)[1]*STEP;
      const a=o.r*Math.PI/2,c=Math.abs(Math.cos(a)),q=Math.abs(Math.sin(a));
      x=(u*c+v*q)*s;y=(u*q+v*c)*s;low=z+lo*s;high=z+hi*s;
    }
    return [o.x-x,o.y-y,low,o.x+x,o.y+y,high];
  }

  function buildGround(chunk,{x0,y0,x1,y1},area){
    const started=performance.now();
    let data;
    if(area)data=EmberExpanseClient.paint(x0,y0,x1,y1,area);
    else{
      const prior=verts;
      verts=terrainScratch;verts.length=0;
      buildTerrainBox(x0,y0,x1,y1,objectsAround(x0,y0,x1,y1,7),quality);
      data=new Float32Array(verts);verts=prior;
    }
    const gpu=gl?sectorBuffer(data.byteLength):null;
    if(gpu)uploadSector(gpu,data);
    chunk.ground={data:gpu?null:data,gpu,count:data.length};
    terrainWork++;arrayBytes+=data.byteLength;rebuildMs+=performance.now()-started;
  }

  function intersects(bounds,frustum,padding=.15){
    const [x0,y0,z0,x1,y1,z1]=bounds,{center,right,up,w,h}=frustum;
    const x=(x0+x1)*.5-center[0],y=(y0+y1)*.5-center[1],z=(z0+z1)*.5-center[2];
    const a=(x1-x0)*.5,b=(y1-y0)*.5,c=(z1-z0)*.5;
    return Math.abs(x*right[0]+y*right[1]+z*right[2])<=w+padding+a*Math.abs(right[0])+b*Math.abs(right[1])+c*Math.abs(right[2])&&
      Math.abs(x*up[0]+y*up[1]+z*up[2])<=h+padding+a*Math.abs(up[0])+b*Math.abs(up[1])+c*Math.abs(up[2]);
  }

  function buildMeshes(chunk,frustum,deadline,remaining){
    const started=performance.now(),first=chunk.length;
    const prior=verts;
    verts=meshScratch;verts.length=0;
    for(const entry of chunk.meshes){
      if(!remaining||performance.now()>=deadline)break;
      if(entry.built||!intersects(entry.bounds,frustum,4))continue;
      const offset=verts.length;
      objParts(entry.asset,entry.o);
      entry.count=verts.length-offset;entry.built=true;entry.chunk=chunk;
      meshBuilds++;remaining--;chunk.unbuilt--;
      if(!entry.count)continue;
      entry.first=chunk.length;chunk.length+=entry.count;
      chunk.packed.push(entry);
    }
    if(verts.length){
      const resized=chunk.length>(chunk.data?.length??0);
      if(resized){
        const data=new Float32Array(2**Math.ceil(Math.log2(chunk.length)));
        if(chunk.data)data.set(chunk.data.subarray(0,first));
        chunk.data=data;arrayBytes+=data.byteLength;
      }
      chunk.data.set(verts,first);
      if(gl){
        if(resized){
          const old=chunk.gpu;
          chunk.gpu=sectorBuffer(chunk.data.byteLength);
          uploadSector(chunk.gpu,chunk.data.subarray(0,chunk.length));
          if(old)releaseBuffer(old);
        }else uploadSector(chunk.gpu,chunk.data.subarray(first,chunk.length),first);
      }
    }
    verts=prior;
    rebuildMs+=performance.now()-started;
    return remaining;
  }

  const coverPoints=[],actorVisibility=new Set();
  function actorCover(bounds,eye){
    const [x0,y0,z0,x1,y1,z1]=bounds;
    for(const point of coverPoints){
      if(point[2]>=z1||point[0]<x0-13||point[0]>x1+13||point[1]<y0-13||point[1]>y1+13)continue;
      let near=.10,far=13;
      for(let axis=0;axis<3;axis++){
        const v=eye[axis],lo=bounds[axis]-point[axis],hi=bounds[axis+3]-point[axis];
        if(Math.abs(v)<1e-5){
          if(lo>0||hi<0){far=-1;break;}
        }else{
          const a=lo/v,b=hi/v;
          near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
          if(near>far)break;
        }
      }
      if(near<=far)return true;
    }
    return false;
  }

  function objectRanges(chunk,frustum){
    const ranges=chunk.ranges;
    ranges.length=0;
    let end=-1;
    for(const entry of chunk.packed){
      entry.visible=intersects(entry.bounds,frustum,entry.visible?2.5:1.25);
      if(!entry.visible)continue;
      visibleObjects++;staticCount+=entry.count/6;
      if(occluded.has(entry.o.id)||coverPoints.length&&entry.asset.solid!==false&&actorCover(entry.bounds,frustum.eye)){
        if(!gl&&entry.data?.buffer!==chunk.data.buffer)entry.data=chunk.data.subarray(entry.first,entry.first+entry.count);
        transparent.push(entry);continue;
      }
      if(end===entry.first)ranges[ranges.length-1]+=entry.count;
      else ranges.push(entry.first,entry.count);
      end=entry.first+entry.count;
    }
  }

  const byPriority=(a,b)=>a.score-b.score;
  function buildWorld(frustum){
    const area=globalThis.EmberExpanseClient?.active()?EmberExpanseClient.area():null;
    const style=area?quality.vegetation:
      [quality.shadows,quality.lighting,quality.vegetation,quality.effects].join('/');
    if(chunkWorld!==world||chunkBuckets!==buckets||style!==chunkStyle){
      resetChunks();chunkWorld=world;chunkBuckets=buckets;chunkStyle=style;
    }
    visible.length=transparent.length=fallbackGround.length=sectorJobs.length=0;
    const {center,right,up,w,h}=frustum,n=chunkSize*.5;
    const movedX=center[0]-lastSectorX,movedY=center[1]-lastSectorY;
    if(area!==sectorArea||!Number.isFinite(movedX+movedY)||Math.abs(movedX)+Math.abs(movedY)>3){
      prefetchX=prefetchY=0;
    }else{
      prefetchX+=.25*(cl(movedX*12,-4,4)-prefetchX);
      prefetchY+=.25*(cl(movedY*12,-4,4)-prefetchY);
    }
    lastSectorX=center[0];lastSectorY=center[1];sectorArea=area;
    ahead.center[0]=center[0]+prefetchX;ahead.center[1]=center[1]+prefetchY;ahead.center[2]=center[2];
    ahead.right=right;ahead.up=up;ahead.w=w;ahead.h=h;
    const lookupMargin=10,retainFrames=45,depth=area?16:5;
    const groundUp=(h+depth)/Math.max(.2,up[0]*up[0]+up[1]*up[1]);
    const rangeX=Math.abs(right[0])*w+Math.abs(up[0])*groundUp+n+lookupMargin;
    const rangeY=Math.abs(right[1])*w+Math.abs(up[1])*groundUp+n+lookupMargin;
    const overheadX=n*(Math.abs(right[0])+Math.abs(right[1]))+4;
    const overheadY=n*(Math.abs(up[0])+Math.abs(up[1]))+5;
    const [left,top,endX,endY]=area?.bounds||[-HALF,-HALF,HALF,HALF];
    const loX=Math.floor(left/chunkSize),loY=Math.floor(top/chunkSize);
    const hiX=Math.ceil(endX/chunkSize)-1,hiY=Math.ceil(endY/chunkSize)-1;
    staticCount=visibleObjects=0;
    let seen=0;
    for(let ix=Math.max(loX,Math.floor((center[0]-rangeX)/chunkSize));ix<=Math.min(hiX,Math.floor((center[0]+rangeX)/chunkSize));ix++){
      for(let iy=Math.max(loY,Math.floor((center[1]-rangeY)/chunkSize));iy<=Math.min(hiY,Math.floor((center[1]+rangeY)/chunkSize));iy++){
        const x=ix*chunkSize+n,y=iy*chunkSize+n;
        const dx=x-center[0],dy=y-center[1],dz=(area?0:2)-center[2];
        const withinProps=Math.abs(dx*right[0]+dy*right[1])<=w+overheadX&&
          Math.abs(dx*up[0]+dy*up[1]+dz*up[2])<=h+overheadY+(area?9:0);
        const x0=Math.max(left,ix*chunkSize),y0=Math.max(top,iy*chunkSize);
        const x1=Math.min(endX,(ix+1)*chunkSize),y1=Math.min(endY,(iy+1)*chunkSize);
        const job=candidates[seen]??={bounds:[]};
        const bounds=job.bounds;
        bounds[0]=x0;bounds[1]=y0;bounds[2]=0;bounds[3]=x1;bounds[4]=y1;bounds[5]=0;
        const drawGround=area?intersects(bounds,frustum):withinProps;
        const prefetch=!!area&&(intersects(bounds,frustum,5)||intersects(bounds,ahead,4));
        if(!withinProps&&!prefetch)continue;
        const key=ix*65536+iy,chunk=chunkCache.get(key);
        const wantProps=!chunk?withinProps:chunk.meshes.length>0&&intersects(chunk.bounds,frustum,4);
        if(chunk&&(drawGround||prefetch||wantProps))chunk.used=localFrame;
        Object.assign(job,{ix,iy,key,chunk,x0,y0,x1,y1,drawGround});
        seen++;
        job.wantGround=drawGround||prefetch;
        job.wantProps=wantProps;
        const missingProps=wantProps&&(!chunk||chunk.unbuilt&&chunk.meshes.some(entry=>!entry.built&&intersects(entry.bounds,frustum,4)));
        if((job.wantGround&&!chunk?.ground)||missingProps){
          job.score=dx*dx+dy*dy+(drawGround&&!chunk?.ground?0:withinProps?10000:20000);
          sectorJobs.push(job);
        }
      }
    }

    const start=performance.now(),deadline=start+sectorBudget.ms;
    let remaining=sectorBudget.meshes;
    sectorJobs.sort(byPriority);
    for(const job of sectorJobs){
      if(performance.now()>=deadline)break;
      if(!job.chunk){
        if(newChunks>=sectorBudget.sectors)continue;
        if(chunkCache.size>=maxChunks){
          let oldest=null,oldestKey;
          for(const [key,chunk] of chunkCache){
            if(chunk.used>=localFrame-1||oldest&&chunk.used>=oldest.used)continue;
            oldest=chunk;oldestKey=key;
          }
          if(!oldest)continue;
          freeChunk(oldest);chunkCache.delete(oldestKey);
        }
        job.chunk=createChunk(job);
      }
      const chunk=job.chunk;
      if(job.wantGround&&!chunk.ground&&terrainWork<sectorBudget.grounds&&staticUploads<sectorBudget.uploads&&performance.now()<deadline)
        buildGround(chunk,job,area);
      if(job.wantProps&&chunk.unbuilt&&remaining&&staticUploads<sectorBudget.uploads)
        remaining=buildMeshes(chunk,frustum,deadline,remaining);
    }
    sectorMs=performance.now()-start;
    sectorPending=0;fallbackCount=0;
    for(let i=0;i<seen;i++){
      const {chunk,drawGround,wantProps,wantGround,x0,y0,x1,y1}=candidates[i];
      const missing=wantGround&&!chunk?.ground;
      if(missing||wantProps&&(!chunk||chunk.unbuilt&&chunk.meshes.some(entry=>!entry.built&&intersects(entry.bounds,frustum,4))))sectorPending++;
      if(drawGround&&chunk?.ground)staticCount+=chunk.ground.count/6;
      if(drawGround&&missing&&area){
        EmberExpanseClient.paint(x0,y0,x1,y1,area,fallbackGround,6);
        fallbackCount++;
      }
      if(!chunk)continue;
      chunk.drawGround=drawGround&&!!chunk.ground;
      chunk.drawObjects=wantProps&&chunk.packed.length>0&&intersects(chunk.bounds,frustum,2.5);
      if(chunk.drawObjects)objectRanges(chunk,frustum);
      if(chunk.drawGround||chunk.drawObjects)visible.push(chunk);
    }
    // Evict at most one cold sector per frame to keep disposal out of the critical path.
    for(const [key,chunk] of chunkCache){
      if(chunk.used>localFrame-retainFrames)continue;
      freeChunk(chunk);chunkCache.delete(key);break;
    }
    camTransObjects=transparent;
  }

  let visualIndexAt=-Infinity,visualWorld,visualPhase,visualArea,actorCount=-1,lootCount=-1;
  let actorIndex,lootIndex;
  const visualActors=[],visualLoot=[];
  let previousActors=new Set(),nextActors=new Set(),visualEntered=0,visualLeft=0;
  function selectVisuals(frustum,area){
    const {center,right,up,w,h}=frustum;
    const now=performance.now();
    if(visualWorld!==world||visualPhase!==phaseBR||visualArea!==area||
      actorCount!==enemiesLive.length||lootCount!==caches.length||now-visualIndexAt>=100){
      actorIndex=EmberNet.spatialIndex(enemiesLive);
      lootIndex=EmberNet.spatialIndex(caches);
      visualWorld=world;visualPhase=phaseBR;visualArea=area;
      actorCount=enemiesLive.length;lootCount=caches.length;visualIndexAt=now;
    }
    const groundUp=(h+13)/Math.max(.20,up[0]**2+up[1]**2);
    const x=Math.abs(right[0])*(w+7)+Math.abs(up[0])*groundUp+6;
    const y=Math.abs(right[1])*(w+7)+Math.abs(up[1])*groundUp+6;
    visualActors.length=visualLoot.length=0;
    actorIndex(center[0]-x,center[1]-y,center[0]+x,center[1]+y,a=>{
      if((!area||EmberInteriors.areaOf(a)===area)&&inRenderView(a.x,a.y,heightAt(a.x,a.y)+2,a.giant?5.5:3.5))visualActors.push(a);
    });
    nextActors.clear();visualEntered=visualLeft=0;
    for(const actor of visualActors){
      nextActors.add(actor);
      if(!previousActors.has(actor))visualEntered++;
    }
    for(const actor of previousActors)if(!nextActors.has(actor))visualLeft++;
    const old=previousActors;previousActors=nextActors;nextActors=old;
    lootIndex(center[0]-x,center[1]-y,center[0]+x,center[1]+y,a=>{
      if((!area||EmberInteriors.areaOf(a)===area)&&inRenderView(a.x,a.y,heightAt(a.x,a.y)+1.7,5.5))visualLoot.push(a);
    });
  }

  function stream(buffer,data,stagingKey=buffer){
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    let scratch=scratchArrays.get(stagingKey);
    if(!scratch||scratch.staging.length<data.length){
      const staging=new Float32Array(2**Math.ceil(Math.log2(Math.max(1024,data.length))));
      scratch={staging,view:null};
      scratchArrays.set(stagingKey,scratch);arrayBytes+=staging.byteLength;
    }
    const {staging}=scratch;
    staging.set(data);
    if(gpuCapacity.get(buffer)!==staging.byteLength){
      gl.bufferData(gl.ARRAY_BUFFER,staging.byteLength,gl.DYNAMIC_DRAW);
      gpuCapacity.set(buffer,staging.byteLength);
    }
    if(scratch.view?.length!==data.length)scratch.view=staging.subarray(0,data.length);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,scratch.view);
    uploadBytes+=data.length*Float32Array.BYTES_PER_ELEMENT;
  }

  const actorBuffers=[buf];
  let actorBufferIndex=0;
  function drawActorsGL(){
    let buffer=actorBuffers[actorBufferIndex];
    if(!buffer){buffer=gl.createBuffer();bufferCreates++;actorBuffers[actorBufferIndex]=buffer;}
    actorBufferIndex=(actorBufferIndex+1)%3;
    stream(buffer,verts,buf);drawBuffer(buffer,verts.length/6);
  }

  function drawTransparent(eye){
    if(!transparent.length)return;
    transparent.sort((a,b)=>(a.o.x-b.o.x)*eye[0]+(a.o.y-b.o.y)*eye[1]);
    gl.uniform1f(U('objectAlpha'),CAM_ALPHA);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.enable(gl.CULL_FACE);
    for(const item of transparent){
      drawBuffer(item.chunk.gpu.buffer,item.count/6,item.first/6);
    }
    gl.disable(gl.CULL_FACE);gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1f(U('objectAlpha'),1);
  }

  const lobbyImage=new Image();
  lobbyImage.onerror=()=>{lobbyImage.onerror=null;lobbyImage.src='assets/eclipse-courtyard.jpg';};
  lobbyImage.src='assets/eclipse-audience-hall.webp';
  let lobbyBackground,lobbyOverlay;

  function coverLobby(width,height){
    const scale=Math.max(width/lobbyImage.naturalWidth,height/lobbyImage.naturalHeight);
    return [lobbyImage.naturalWidth*scale,lobbyImage.naturalHeight*scale];
  }

  function paintLobbyCanvas(width,height){
    if(!lobbyOverlay)lobbyOverlay=document.createElement('canvas').getContext('2d');
    if(lobbyOverlay.canvas.width!==width||lobbyOverlay.canvas.height!==height){
      lobbyOverlay.canvas.width=width;lobbyOverlay.canvas.height=height;
    }
    const [w,h]=coverLobby(width,height);
    c2.drawImage(lobbyImage,(width-w)/2,(height-h)*.46,w,h);
    lobbyOverlay.putImageData(frameImage,0,0);
    c2.drawImage(lobbyOverlay.canvas,0,0);
  }

  function paintLobbyGL(){
    if(fileBackdrop||!lobbyImage.complete||!lobbyImage.naturalWidth)return;
    if(!lobbyBackground){
      const vertex=gl.createShader(gl.VERTEX_SHADER),fragment=gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(vertex,'attribute vec2 point; varying vec2 uv; uniform vec2 crop; void main(){gl_Position=vec4(point,0.,1.);uv=vec2(.5,.46)+(vec2(point.x,-point.y)*.5+vec2(0.,.04))*crop;}');
      gl.shaderSource(fragment,'precision mediump float; varying vec2 uv; uniform sampler2D art; void main(){gl_FragColor=texture2D(art,uv);}');
      gl.compileShader(vertex);gl.compileShader(fragment);
      const program=gl.createProgram();gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
      gl.deleteShader(vertex);gl.deleteShader(fragment);
      const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
      const texture=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,lobbyImage);
      lobbyBackground={program,buffer,texture,point:gl.getAttribLocation(program,'point'),crop:gl.getUniformLocation(program,'crop')};
    }
    const {program,buffer,texture,point,crop}=lobbyBackground,[w,h]=coverLobby(cv.width,cv.height);
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
    gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.enableVertexAttribArray(point);gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);
    gl.uniform2f(crop,cv.width/w,cv.height/h);gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);
  }

  let canvasPixels;
  function drawCanvasScene(center,eye,right,up,lobbyStage,studyStage){
    const width=cv.width,height=cv.height,pixelCount=width*height;
    if(!depthPix||depthPix.length!==pixelCount||frameImage.width!==width){
      depthPix=new Float32Array(pixelCount);frameImage=c2.createImageData(width,height);
    }
    if(!canvasPixels||canvasPixels.buffer!==frameImage.data.buffer)canvasPixels=new Uint32Array(frameImage.data.buffer);
    const pixels=canvasPixels;
    const pack=(r,g,b)=>(255<<24)|(Math.round(cl(b,0,1)*255)<<16)|(Math.round(cl(g,0,1)*255)<<8)|Math.round(cl(r,0,1)*255);
    const [bgR,bgG,bgB]=color(renderAtm.bg);
    const withBackdrop=lobbyStage&&lobbyImage.naturalWidth;
    pixels.fill(withBackdrop?0:pack(bgR,bgG,bgB));depthPix.fill(-1e10);
    const scale=height/span,halfWidth=width/2,halfHeight=height/2,far=span*.9;
    const [rx,ry,rz]=right,[ux,uy,uz]=up,[ex,ey,ez]=eye;
    const [cx,cy,cz]=center,[gr,gg,gb]=renderAtm.grade,[fr,fg,fb]=renderAtm.fog;
    const flat=globalThis.EmberExpanseClient?.active()&&!lobbyStage&&!studyStage;
    const enclosed=globalThis.EmberExpanseClient?.area().gate;
    const eclipsed=eclipseActive()&&(!enclosed||!EmberInteriors.inZone(arenaViewer(),zone)),near=eclipsed?eclipseNear():0;
    let painted=0;
    function raster(data,ground=false,count=data.length,first=0){
      const end=first+count;
      for(let i=first;i<end;i+=18){

        const x0=data[i]-cx,y0=data[i+1]-cy,z0=data[i+2]-cz;
        const x1=data[i+6]-cx,y1=data[i+7]-cy,z1=data[i+8]-cz;
        const x2=data[i+12]-cx,y2=data[i+13]-cy,z2=data[i+14]-cz;
        const ax=halfWidth+(x0*rx+y0*ry+z0*rz)*scale,ay=halfHeight-(x0*ux+y0*uy+z0*uz)*scale;
        const bx=halfWidth+(x1*rx+y1*ry+z1*rz)*scale,by=halfHeight-(x1*ux+y1*uy+z1*uz)*scale;
        const tx=halfWidth+(x2*rx+y2*ry+z2*rz)*scale,ty=halfHeight-(x2*ux+y2*uy+z2*uz)*scale;
        const determinant=(by-ty)*(ax-tx)+(tx-bx)*(ay-ty);
        if(determinant>=-1e-5)continue;
        const left=Math.max(0,Math.floor(Math.min(ax,bx,tx))),rightEdge=Math.min(width-1,Math.ceil(Math.max(ax,bx,tx)));
        const top=Math.max(0,Math.floor(Math.min(ay,by,ty))),bottom=Math.min(height-1,Math.ceil(Math.max(ay,by,ty)));
        if(left>rightEdge||top>bottom)continue;
        let packed=0xffffffff;
        if(data[i+3]<=1.5){
          const mx=(x0+x1+x2)/3,my=(y0+y1+y2)/3;
          const fade=smooth((Math.hypot(mx+cx-cam[0],my+cy-cam[1])-far*.38)/(far*.62))*renderAtm.haze;
          let r=cl(data[i+3]*gr,0,1)*(1-fade)+fr*fade;
          let g=cl(data[i+4]*gg,0,1)*(1-fade)+fg*fade;
          let b=cl(data[i+5]*gb,0,1)*(1-fade)+fb*fade;
          if(eclipsed){
            const d=Math.hypot(mx+cx-zone.x,my+cy-zone.y)-zone.r;
            const dim=Math.max(smooth((d+8)/10)*.75,near*.28);
            r+=(r*.38+.025-r)*dim;g+=(g*.24+.012-g)*dim;b+=(b*.48+.04-b)*dim;
            if(ground&&d>0){r=r*.55+.105*.45;g=g*.55+.044*.45;b=b*.55+.086*.45;}
          }
          packed=pack(r,g,b);
        }
        const az=x0*ex+y0*ey+z0*ez,bz=x1*ex+y1*ey+z1*ez,tz=x2*ex+y2*ey+z2*ez;
        const inv=1/determinant,du=(by-ty)*inv,dv=(ty-ay)*inv,dz=du*(az-tz)+dv*(bz-tz);
        const horizontal=left+.5-tx;
        for(let y=top;y<=bottom;y++){
          const vertical=y+.5-ty;
          let u=((by-ty)*horizontal+(tx-bx)*vertical)*inv;
          let v=((ty-ay)*horizontal+(ax-tx)*vertical)*inv;
          let depth=tz+u*(az-tz)+v*(bz-tz),pixel=y*width+left;
          if(ground&&flat){
            // Fill the valid span directly. Ground is a single plane and is painted before props.
            const epsilon=1e-5,ds=-du-dv,remaining=1-u-v;
            let from=0,to=rightEdge-left;
            if(du>0)from=Math.max(from,Math.ceil((-epsilon-u)/du));
            else if(du<0)to=Math.min(to,Math.floor((-epsilon-u)/du));
            else if(u< -epsilon)continue;
            if(dv>0)from=Math.max(from,Math.ceil((-epsilon-v)/dv));
            else if(dv<0)to=Math.min(to,Math.floor((-epsilon-v)/dv));
            else if(v< -epsilon)continue;
            if(ds>0)from=Math.max(from,Math.ceil((-epsilon-remaining)/ds));
            else if(ds<0)to=Math.min(to,Math.floor((-epsilon-remaining)/ds));
            else if(remaining< -epsilon)continue;
            depth+=from*dz;pixel+=from;
            for(let x=from;x<=to;x++,pixel++,depth+=dz){depthPix[pixel]=depth;pixels[pixel]=packed;}
            continue;
          }
          for(let x=left;x<=rightEdge;x++,pixel++,u+=du,v+=dv,depth+=dz){
            if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001&&depth>depthPix[pixel]){
              depthPix[pixel]=depth;pixels[pixel]=packed;
            }
          }
        }
        painted++;
      }
    }
    if(!lobbyStage&&!studyStage){
      if(fallbackGround.length)raster(fallbackGround,true);
      for(const chunk of visible)if(chunk.drawGround)raster(chunk.ground.data,true);
      for(const chunk of visible)if(chunk.drawObjects){
        for(let i=0;i<chunk.ranges.length;i+=2)raster(chunk.data,false,chunk.ranges[i+1],chunk.ranges[i]);
      }
    }
    raster(verts);
    if(withBackdrop)paintLobbyCanvas(width,height);
    else if(!transparent.length)c2.putImageData(frameImage,0,0);
    if(diagnosticsOpen){frameTriangles=painted;frameDraws=1;}
    if(transparent.length)camDrawTransparentCanvas((x,y,z)=>{
      const dx=x-cx,dy=y-cy,dz=z-cz;
      return [halfWidth+(dx*rx+dy*ry+dz*rz)*scale,halfHeight-(dx*ux+dy*uy+dz*uz)*scale,dx*ex+dy*ey+dz*ez];
    });
    drawEclipseCanvas();
  }

  let lobbyPedestal;
  function drawLobbyPedestal(){
    if(!lobbyPedestal){
      const offset=verts.length,base=heightAt(0,0)+.207;
      for(let i=0;i<16;i++){
        const a=(i+.5)*TAU/16,b=(i+1.5)*TAU/16;
        const p=(angle,r,z)=>[Math.cos(angle)*r,Math.sin(angle)*r,base+z];
        const top=p(a,1.23,0),next=p(b,1.23,0);
        tri([0,0,base],top,next,i%4===0?'#4a4657':'#393844');
        quad(p(a,1.30,-.24),p(b,1.30,-.24),next,top,i%2===0?'#3a3545':'#302e3c');
        quad(p(a,1.11,.003),p(b,1.11,.003),p(b,1.062,.003),p(a,1.062,.003),'#de9c54');
      }
      const z=heightAt(0,0),r=1.05,sides=24;
      for(let i=0;i<sides;i++){
        const a=i*TAU/sides,b=(i+1)*TAU/sides;
        const p=(angle,radius,h)=>[Math.cos(angle)*radius,Math.sin(angle)*radius,z+h];
        quad(p(a,r,.02),p(b,r,.02),p(b,r,.22),p(a,r,.22),i%2?'#3e4051':'#4c475c');
        tri([0,0,z+.22],p(a,r,.22),p(b,r,.22),'#595466');
        if(i%3===0)tri(p(a,.85,.235),p(a+.06,.68,.235),p(a-.06,.68,.235),'#e29a55');
      }
      ring(0,0,.98,'#bc7745',.045,.235);ring(0,0,.72,'#7865bc',.025,.238);
      lobbyPedestal=verts.slice(offset);verts.length=offset;
    }
    for(const value of lobbyPedestal)verts.push(value);
  }

  let studyFloor;
  function drawStudyFloor(){
    if(!studyFloor){
      const offset=verts.length;
      for(let y=-6;y<8;y++)for(let x=-7;x<7;x++){
        const p=(u,v)=>[u,v,heightAt(u,v)-.008];
        const color=(x+y)%2===0?'#3c3d4a':'#343744';
        quad(p(x,y),p(x+1,y),p(x+1,y+1),p(x,y+1),color);
      }
      studyFloor=verts.slice(offset);verts.length=offset;
    }
    for(const value of studyFloor)verts.push(value);
  }

  function drawScene(){
    // Updating the backing store clears it. Do it in the same task as drawing the replacement frame.
    if(pendingCanvasSize){
      const [width,height]=pendingCanvasSize;
      pendingCanvasSize=null;
      cv.width=width;cv.height=height;
      if(gl)gl.viewport(0,0,width,height);
    }
    const lobbyStage=phaseBR==='lobby',studyStage=phaseBR==='greatsword-stage';
    if(!lobbyStage&&!studyStage)globalThis.EmberExpanseClient?.syncView(arenaViewer());
    renderAtm=atmosphere();
    if(studyStage)renderAtm={...renderAtm,bg:'#171c23',fog:[.09,.11,.15],grade:[1.04,1.02,1.08],haze:.06};
    const {eye,right,up}=camera(),center=meteorCameraCenter(),ratio=cv.width/Math.max(1,cv.height);
    viewFrustum={center,right,up,eye,w:span*ratio/2,h:span/2};
    const pixelScale=cv.height/span,halfWidth=cv.width/2,halfHeight=cv.height/2;
    projection=(x,y,z)=>{
      const dx=x-center[0],dy=y-center[1],dz=z-center[2];
      return [halfWidth+(dx*right[0]+dy*right[1]+dz*right[2])*pixelScale,
        halfHeight-(dx*up[0]+dy*up[1]+dz*up[2])*pixelScale,dx*eye[0]+dy*eye[1]+dz*eye[2]];
    };
    const cullStart=performance.now();
    if(!lobbyStage)selectVisuals(viewFrustum,globalThis.EmberExpanseClient?.active()?EmberExpanseClient.area():null);
    else{visualActors.length=visualLoot.length=0;previousActors.clear();nextActors.clear();}
    coverPoints.length=0;
    actorVisibility.clear();
    for(const actor of visualActors){
      if(actor.dead||!globalThis.EmberExpanseClient?.actorVisible(actor))continue;
      actorVisibility.add(actor);
      if(hideBlockers&&!lobbyStage&&!studyStage){
        const z=heightAt(actor.x,actor.y)+(actor.netDown?.46:actor.giant||actor.regionBoss?1.55:.95);
        const hidden=actor.bless?.active==='veil'&&actor.bless.until>(actor.blessTime??t);
        if(!hidden&&inRenderView(actor.x,actor.y,z,.8))coverPoints.push([actor.x,actor.y,z]);
      }
    }
    if(!lobbyStage&&!studyStage){
      buildWorld(viewFrustum);
    }
    if(lobbyStage||studyStage)transparent.length=fallbackGround.length=0;
    frameCull=performance.now()-cullStart;
    const worldAt=performance.now();
    if(gl){
      gl.clearColor(...renderAtm.fog,lobbyStage&&fileBackdrop?0:1);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      if(lobbyStage)paintLobbyGL();
      gl.useProgram(prog);gl.uniform1f(U('objectAlpha'),1);
      gl.uniform3fv(U('fog'),renderAtm.fog);gl.uniform3fv(U('grade'),renderAtm.grade);
      gl.uniform1f(U('haze'),renderAtm.haze);gl.uniform1f(U('farDist'),span*.9);
      gl.uniform3fv(U('center'),center);gl.uniform3fv(U('right'),right);gl.uniform3fv(U('up'),up);gl.uniform3fv(U('eye'),eye);
      gl.uniform2f(U('span'),span*ratio/2,span/2);eclipseSceneUniforms();
      gl.uniform1f(U('ecDetail'),quality.eclipse>=.8?1:0);
      gl.uniform1f(U('ecGround'),1);
      if(!lobbyStage&&!studyStage){
        if(fallbackGround.length){
          if(!fallbackBuffer){fallbackBuffer=gl.createBuffer();bufferCreates++;}
          stream(fallbackBuffer,fallbackGround);drawBuffer(fallbackBuffer,fallbackGround.length/6);
        }
        for(const chunk of visible)if(chunk.drawGround&&chunk.ground.count)drawBuffer(chunk.ground.gpu.buffer,chunk.ground.count/6);
      }
      gl.uniform1f(U('ecGround'),0);
      if(!lobbyStage&&!studyStage)for(const chunk of visible)if(chunk.drawObjects){
        for(let i=0;i<chunk.ranges.length;i+=2)drawBuffer(chunk.gpu.buffer,chunk.ranges[i+1]/6,chunk.ranges[i]/6);
      }
    }
    frameWorldSubmit=performance.now()-worldAt;
    const dynamicAt=performance.now();
    verts=dynamic;verts.length=0;gfBeginFrame();
    if(lobbyStage){drawLobbyPedestal();globalThis.EmberSocial?.drawStage();}
    if(studyStage)drawStudyFloor();
    if(!heroOut){drawCharacter(hero.x,hero.y,hero.a);frameRendered++;}
    if(!lobbyStage)drawEncounters();
    drawCombat();
    frameDynamic=performance.now()-dynamicAt;
    const effectsAt=performance.now();
    if(gl){
      if(verts.length)drawActorsGL();
      drawTransparent(eye);drawMeteorGL(center,eye,right,up);drawFeelGL(center,eye,right,up);drawEclipseGL(center,eye,right,up);
    }else drawCanvasScene(center,eye,right,up,lobbyStage,studyStage);
    frameEffects=performance.now()-effectsAt;
    dirty=!lobbyStage&&!studyStage&&sectorPending>0;
  }

  function shouldDraw(now){
    localFrame++;
    const period=quality.fps?1000/quality.fps:0;
    if(period&&now+1<nextDraw)return false;
    if(!period||!nextDraw||now-nextDraw>=period)nextDraw=now;
    nextDraw+=period;
    return true;
  }

  function shouldUpdateLabels(now){
    if(now-lastLabel<(quality.fps===30?62:43))return false;
    lastLabel=now;return true;
  }

  function beginFrame(now){
    frameDraws=frameTriangles=frameParticles=frameHud=frameCull=frameRendered=0;
    frameWorldSubmit=frameDynamic=frameEffects=0;
    particleUsed=0;terrainWork=0;
    rebuildMs=meshBuilds=newChunks=evictions=bufferCreates=uploadBytes=arrayBytes=0;
    sectorMs=sectorPending=fallbackCount=bufferReuses=staticUploads=0;
    detail.now=now;
    return performance.now();
  }
  function remember(values,value,max=240){
    values.push(value);
    if(values.length>max)values.shift();
  }
  function endFrame(start){
    projection=null;
    const now=performance.now(),frame=lastDrawAt?detail.now-lastDrawAt:0;
    const cost=now-start-frameHud,update=frameUpdate;
    lastDrawAt=detail.now;frameUpdate=0;
    captureFrame(now,frame,update,cost);
    if(prefs.preset==='auto')adapt(frame,cost,update,now);
    if(!diagnosticsOpen){frameActors=0;return;}
    if(frame>0){
      remember(detail.frames,frame);detail.frameCount++;
      if(frame>50)detail.over50++;
    }
    remember(detail.updates,update);remember(detail.renderTimes,cost);
    remember(detail.hudTimes,frameHud);remember(detail.cullTimes,frameCull);
    const online=globalThis.EmberOnline?.entityMetrics;
    Object.assign(detail,{draws:frameDraws,triangles:frameTriangles,particles:frameParticles,objects:visibleObjects,
      chunkBuilds:detail.chunkBuilds+terrainWork,width:cv.width,height:cv.height,last:frame,
      cpuDraw:cost,cpuUpdate:update,cpuHud:frameHud,cpuCull:frameCull,
      entities:{
        total:online?.total??(enemiesLive.length+1),simulated:frameActors,
        nearby:visualActors.length+Number(!heroOut),rendered:frameRendered,
        received:online?.received??null,deltaRows:online?.deltaRows??null,network:online?.groups??null
      }});
    frameActors=0;lastSections=sections;sections={};
  }

  let originalDraw=null;
  function setDiagnostics(enabled){
    if(diagnosticsOpen===enabled)return;
    diagnosticsOpen=enabled;
    if(enabled){
      detail.frames.length=detail.renderTimes.length=detail.updates.length=detail.hudTimes.length=detail.cullTimes.length=0;
      lastDrawAt=frameUpdate=frameActors=0;sections={};
      detail.frameCount=detail.over50=detail.chunkBuilds=0;
      detail.started=performance.now();
      if(gl){
        originalDraw=gl.drawArrays;
        gl.drawArrays=function(mode,first,count){
          frameDraws++;
          if(mode===gl.TRIANGLES)frameTriangles+=count/3;
          return originalDraw.call(this,mode,first,count);
        };
      }
    }else if(gl&&originalDraw){
      gl.drawArrays=originalDraw;originalDraw=null;
    }
  }
  function snapshot(){
    const sorted=detail.frames.slice().sort((a,b)=>a-b),n=sorted.length;
    const p=q=>n?sorted[Math.max(0,Math.ceil(n*q)-1)]:null;
    const elapsed=sum(detail.frames);
    return {...detail,frames:undefined,renderTimes:undefined,updates:undefined,hudTimes:undefined,cullTimes:undefined,
      averageCpuUpdate:mean(detail.updates),averageCpuDraw:mean(detail.renderTimes),averageCpuHud:mean(detail.hudTimes),
      averageCpuCull:mean(detail.cullTimes),sections:lastSections,
      fps:detail.last?1000/detail.last:null,averageFps:elapsed?n*1000/elapsed:null,p95:p(.95),p99:p(.99),
      memory:performance.memory?.usedJSHeapSize??null,profile:prefs.preset,activeLevel:autoLevel,
      caches:chunkCache.size,faces:staticCount/3,stalls:{...thresholds},
      sectors:{pending:sectorPending,fallback:fallbackCount,built:newChunks,ground:terrainWork,meshes:meshBuilds,
        cpuMs:sectorMs,staticUploads,bufferCreates,bufferReuses,cached:chunkCache.size,pooled:gpuPool.length}};
  }

  function lightParticle(p,r,col,a){
    if(gfLights.length>=Math.round(96*quality.particles)||frameParticles>=Math.round(170*quality.particles)||a<=0||
      !Number.isFinite(p[0]+p[1]+p[2])||!inRenderView(p[0],p[1],p[2],r+1))return;
    const particle=particlePool[particleUsed++];
    if(!particle||!addParticle())return;
    particle.p=p;particle.r=r;particle.col=col;particle.a=cl(a*quality.lighting,.01,1);
    gfLights.push(particle);
  }
  function addParticle(){
    if(frameParticles>=Math.round(170*quality.particles))return false;
    frameParticles++;
    return true;
  }
  function takeParticles(requested,distance=0){
    const perEffect=Math.max(1,Math.round(requested*quality.particles*(distance>14?.55:1)));
    return Math.min(Math.max(0,Math.round(170*quality.particles)-frameParticles),perEffect);
  }

  const oldMap=drawMapTo;
  let miniAt=-Infinity;
  drawMapTo=function(canvas){
    const now=performance.now();
    if(canvas.id==='mini'&&now-miniAt<75)return;
    if(canvas.id==='mini')miniAt=now;
    oldMap(canvas);
  };

  globalThis.EmberPresentation={
    get quality(){return quality;},
    get projection(){return projection;},
    get visualActors(){return visualActors;},
    canDrawActor(actor){return actorVisibility.has(actor);},
    get visualLoot(){return visualLoot;},
    get software(){return soft||knownSoftware;},
    shouldDraw,shouldUpdateLabels,beginFrame,endFrame,drawScene,resizeCanvas,stream,takeParticles,addParticle,
    beginUpdate(){tickActors=0;return diagnosticsOpen||prefs.preset==='auto'||phaseBR==='match'||phaseBR==='warmup'||phaseBR==='spectate'?performance.now():null;},
    endUpdate(start){if(start!=null)frameUpdate+=performance.now()-start;frameActors=tickActors;},
    beginSection,endSection,noteFrameEvent,stallHistory,
    markLabels(start){frameHud=performance.now()-start;},
    markVisibleActor(){frameRendered++;},
    markSimulatedActor(count=1){if(diagnosticsOpen)tickActors+=count;},
    previewPreset(name){if(phaseBR==='greatsword-stage'&&(name==='auto'||names.includes(name))){prefs={preset:name,options:{}};lowerScale=0;apply();}},
    setDiagnostics,snapshot
  };

  gfLight=lightParticle;
  apply();
  if(gl){
    // Compile the optional materials while the lobby is idle.
    function traceProgram(name,loaded,init){
      return function(){
        if(loaded())return init();
        const start=performance.now();
        try{return init();}
        finally{noteFrameEvent('shader',{name,phase:phaseBR,duration:performance.now()-start,ready:!!loaded()});}
      };
    }
    initMeteorGL=traceProgram('meteor',()=>mvGL,initMeteorGL);
    gfInit=traceProgram('combat',()=>gfGL,gfInit);
    initEclipseGL=traceProgram('eclipse',()=>ecGL,initEclipseGL);
    const queue=[initMeteorGL,gfInit,initEclipseGL];
    const idle=window.requestIdleCallback||((cb)=>setTimeout(cb,100));
    const warmNext=()=>{
      if(phaseBR!=='lobby'){
        window.addEventListener('emberland-lobby',()=>idle(warmNext),{once:true});return;
      }
      const next=queue.shift();
      try{next?.();}catch(error){console.warn('Material visual indisponível',error.message);}
      if(queue.length)idle(warmNext,{timeout:900});
    };
    const previous=lobby;
    lobby=function(){previous();window.dispatchEvent(new Event('emberland-lobby'));};
    idle(warmNext,{timeout:900});
  }
})();

