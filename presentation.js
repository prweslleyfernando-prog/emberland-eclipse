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
  let autoLevel=!gl?0:touchDetected?1:2,lowerScale=0;
  let quality,nextDraw=0,lastLabel=0,localFrame=0,qualityChangedAt=performance.now();
  let autoWindowAt=0,autoCount=0,autoSlow=0,autoWork=0,autoWorkCount=0,lastDrawAt=0;
  const chunkSize=12,maxChunks=56,visible=[],chunkCache=new Map(),transparent=[];
  let chunkWorld=null,chunkBuckets=null,chunkStyle='',terrainWork=0,visibleObjects=0;
  const staticObjectKinds=new Set(['spawn','npc','mob']);
  const lowDecor=new Set(['wildflowers','grass','flower','flowers','mushrooms']);
  const scratchArrays=new Map(),gpuCapacity=new Map();
  const dynamic=[];
  let projection=null;
  let diagnosticsOpen=false,frameDraws=0,frameTriangles=0,frameParticles=0,frameUpdate=0;
  const particlePool=Array.from({length:96},()=>({p:null,r:0,col:'',a:0}));
  let particleUsed=0;
  const detail={gl:!!gl,renderer,knownSoftware,webglAdapter,rejectedWebGL,antialias,frames:[],renderTimes:[],updates:[],started:0,frameCount:0,over50:0,
    now:0,last:0,cpuDraw:0,cpuUpdate:0,draws:0,triangles:0,objects:0,particles:0,chunkBuilds:0,width:0,height:0,
  };
  function currentQuality(){
    const level=prefs.preset==='auto'?autoLevel:names.indexOf(prefs.preset);
    const resolution=prefs.preset==='auto'&&level===0?Math.round((profiles[level].resolution-lowerScale)*100)/100:profiles[level].resolution;
    return {...profiles[level],resolution,fps:(!gl||level===0)?30:60,antialias:'off',...prefs.options};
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
    autoWindowAt=autoCount=autoSlow=autoWork=autoWorkCount=0;
    preset.value=prefs.preset;
    for(const key of Object.keys(fields))selects[key].value=String(quality[key]);
    const active=prefs.preset==='auto'?' · nível '+labelNames[autoLevel+1]:'';
    const backend=gl?'WebGL · '+renderer:'Canvas 2D'+(rejectedWebGL?' · WebGL com ressalva de desempenho':'');
    rendererNote.textContent=backend+active+(gl&&antialias?' · AA ativo':'');
    if(save){try{localStorage.setItem(storageKey,JSON.stringify(prefs));}catch{}}
    resize();dirty=true;
  }

  function resizeCanvas(){
    const rect=cv.getBoundingClientRect();
    const pixelRatio=Math.min(devicePixelRatio||1,quality.resolution>=1.2?1.5:1.15);
    const factor=Math.min(pixelRatio*quality.resolution,(gl?1440:660)/Math.max(1,rect.width),(gl?900:405)/Math.max(1,rect.height));
    const width=Math.max(1,Math.round(rect.width*factor)),height=Math.max(1,Math.round(rect.height*factor));
    if(cv.width!==width||cv.height!==height){
      cv.width=width;cv.height=height;if(gl)gl.viewport(0,0,width,height);
      dirty=true;
    }
  }

  function adapt(frameMs,workMs,now){
    if(prefs.preset!=='auto'||document.hidden||phaseBR!=='match'||paused||now-qualityChangedAt<4500||now-(metricsBlockedAt||0)<2300)return;
    if(!autoWindowAt)autoWindowAt=now;
    if(frameMs<350&&frameMs>0){autoCount++;if(frameMs>(quality.fps===30?42:23))autoSlow++;}
    autoWork+=workMs;autoWorkCount++;
    if(now-autoWindowAt<3600)return;
    const slow=autoCount?autoSlow/autoCount:1,avg=autoWork/Math.max(1,autoWorkCount);
    if(slow>.23&&autoLevel>0){
      autoLevel--;apply();
    }else if(slow>.32&&autoLevel===0&&lowerScale<.13&&!('resolution' in prefs.options)){
      lowerScale=lowerScale===0?.07:.14;apply();
    }else if(slow<.035&&avg<9&&autoCount>90&&now-qualityChangedAt>13000){
      if(lowerScale){lowerScale=lowerScale>.07?.07:0;apply();}
      else if(gl&&autoLevel<3){autoLevel++;apply();}
    }
    autoWindowAt=autoCount=autoSlow=autoWork=autoWorkCount=0;
  }
  let metricsBlockedAt=0;
  document.addEventListener('visibilitychange',()=>{lastDrawAt=0;metricsBlockedAt=performance.now();});

  function freeChunk(chunk){
    if(gl){
      if(chunk.ground.buffer)gl.deleteBuffer(chunk.ground.buffer);
      if(chunk.objectBuffer)gl.deleteBuffer(chunk.objectBuffer);
      for(const entry of chunk.meshes)if(entry.transBuffer)gl.deleteBuffer(entry.transBuffer);
    }
  }
  function resetChunks(){
    for(const chunk of chunkCache.values())freeChunk(chunk);
    chunkCache.clear();visible.length=0;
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

  function geometryBuffer(geometry){
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,geometry,gl.STATIC_DRAW);
    return buffer;
  }

  function getChunk(ix,iy){
    const key=ix+','+iy;
    let chunk=chunkCache.get(key);
    if(chunk){chunk.used=localFrame;return chunk;}
    const x=ix*chunkSize,y=iy*chunkSize,endX=x+chunkSize,endY=y+chunkSize;
    const nearby=objectsAround(x,y,endX,endY,7);
    const prior=verts;
    verts=[];
    buildTerrainBox(Math.max(-HALF,x),Math.max(-HALF,y),Math.min(HALF,endX),Math.min(HALF,endY),nearby,quality);
    const groundData=new Float32Array(verts),ground={data:gl?null:groundData,
      buffer:gl?geometryBuffer(groundData):null,count:groundData.length};
    const meshes=[];
    for(const o of nearby){
      if(o.x<x||o.y<y||o.x>=endX||o.y>=endY||staticObjectKinds.has(o.asset))continue;
      if(lowDecor.has(o.asset)&&(o.id%11)/11>quality.vegetation)continue;
      const asset=lookup(o.asset);
      if(!asset)continue;
      verts=[];objParts(asset,o);
      if(verts.length)meshes.push({o,data:new Float32Array(verts),transBuffer:null});
    }
    verts=prior;
    chunk={ix,iy,ground,meshes,objects:null,objectBuffer:null,objectCount:0,occlusion:null,used:localFrame};
    chunkCache.set(key,chunk);terrainWork++;
    return chunk;
  }

  function updateBatches(chunk){
    let flags='';
    for(const entry of chunk.meshes){
      const hidden=occluded.has(entry.o.id);
      flags+=hidden?'1':'0';
      if(hidden)transparent.push(entry);
    }
    if(flags===chunk.occlusion)return;
    chunk.occlusion=flags;
    let count=0;
    for(let i=0;i<flags.length;i++)if(flags[i]==='0')count+=chunk.meshes[i].data.length;
    const batch=new Float32Array(count);
    let offset=0;
    for(let i=0;i<flags.length;i++)if(flags[i]==='0'){
      batch.set(chunk.meshes[i].data,offset);
      offset+=chunk.meshes[i].data.length;
    }
    chunk.objectCount=count;
    if(gl){
      if(chunk.objectBuffer)gl.deleteBuffer(chunk.objectBuffer);
      chunk.objectBuffer=count?geometryBuffer(batch):null;
    }else chunk.objects=batch;
  }

  function buildWorld(frustum){
    const style=[quality.shadows,quality.lighting,quality.vegetation,quality.effects].join('/');
    if(chunkWorld!==world||chunkBuckets!==buckets||style!==chunkStyle){
      resetChunks();chunkWorld=world;chunkBuckets=buckets;chunkStyle=style;
    }
    visible.length=transparent.length=0;
    const {center,right,up,w,h}=frustum,n=chunkSize*.5;
    // Conservative projections leave room for raised tiles, roofs and leaning crowns.
    const rangeX=Math.abs(right[0])*w+Math.abs(up[0])*(h+5)+n+5;
    const rangeY=Math.abs(right[1])*w+Math.abs(up[1])*(h+5)+n+5;
    const overheadX=n*(Math.abs(right[0])+Math.abs(right[1]))+4;
    const overheadY=n*(Math.abs(up[0])+Math.abs(up[1]))+5;
    const hi=Math.ceil(HALF/chunkSize)-1,lo=Math.floor(-HALF/chunkSize);
    staticCount=0;visibleObjects=0;
    for(let ix=Math.max(lo,Math.floor((center[0]-rangeX)/chunkSize));ix<=Math.min(hi,Math.floor((center[0]+rangeX)/chunkSize));ix++){
      for(let iy=Math.max(lo,Math.floor((center[1]-rangeY)/chunkSize));iy<=Math.min(hi,Math.floor((center[1]+rangeY)/chunkSize));iy++){
        const dx=ix*chunkSize+n-center[0],dy=iy*chunkSize+n-center[1],dz=2-center[2];
        if(Math.abs(dx*right[0]+dy*right[1])>w+overheadX||
          Math.abs(dx*up[0]+dy*up[1]+dz*up[2])>h+overheadY)continue;
        const chunk=getChunk(ix,iy);
        updateBatches(chunk);visible.push(chunk);
        staticCount+=(chunk.ground.count+chunk.objectCount)/6;
        visibleObjects+=chunk.meshes.length;
      }
    }
    if(chunkCache.size>maxChunks){
      for(const [key,chunk] of chunkCache){
        if(chunk.used>=localFrame-1)continue;
        freeChunk(chunk);chunkCache.delete(key);
        if(chunkCache.size<=maxChunks)break;
      }
    }
    camTransObjects=transparent;
  }

  function stream(buffer,data){
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    let staging=scratchArrays.get(buffer);
    if(!staging||staging.length<data.length){
      staging=new Float32Array(2**Math.ceil(Math.log2(Math.max(1024,data.length))));
      scratchArrays.set(buffer,staging);
    }
    staging.set(data);
    if(gpuCapacity.get(buffer)!==staging.byteLength){
      gl.bufferData(gl.ARRAY_BUFFER,staging.byteLength,gl.DYNAMIC_DRAW);
      gpuCapacity.set(buffer,staging.byteLength);
    }
    gl.bufferSubData(gl.ARRAY_BUFFER,0,staging.subarray(0,data.length));
  }

  function drawTransparent(eye){
    if(!transparent.length)return;
    transparent.sort((a,b)=>(a.o.x-b.o.x)*eye[0]+(a.o.y-b.o.y)*eye[1]);
    gl.uniform1f(U('objectAlpha'),CAM_ALPHA);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.enable(gl.CULL_FACE);
    for(const item of transparent){
      if(!item.transBuffer)item.transBuffer=geometryBuffer(item.data);
      drawBuffer(item.transBuffer,item.data.length/6);
    }
    gl.disable(gl.CULL_FACE);gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1f(U('objectAlpha'),1);
  }

  const lobbyImage=new Image();
  lobbyImage.src='assets/eclipse-courtyard.jpg';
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
    c2.drawImage(lobbyImage,(width-w)/2,(height-h)*.20,w,h);
    lobbyOverlay.putImageData(frameImage,0,0);
    c2.drawImage(lobbyOverlay.canvas,0,0);
  }

  function paintLobbyGL(){
    if(fileBackdrop||!lobbyImage.complete||!lobbyImage.naturalWidth)return;
    if(!lobbyBackground){
      const vertex=gl.createShader(gl.VERTEX_SHADER),fragment=gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(vertex,'attribute vec2 point; varying vec2 uv; uniform vec2 crop; void main(){gl_Position=vec4(point,0.,1.);uv=vec2(.5,.20)+(vec2(point.x,-point.y)*.5+vec2(0.,.30))*crop;}');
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

  function drawCanvasScene(center,eye,right,up,lobbyStage,studyStage){
    const width=cv.width,height=cv.height,pixelCount=width*height;
    if(!depthPix||depthPix.length!==pixelCount||frameImage.width!==width){
      depthPix=new Float32Array(pixelCount);frameImage=c2.createImageData(width,height);
    }
    const pixels=new Uint32Array(frameImage.data.buffer);
    const pack=(r,g,b)=>(255<<24)|(Math.round(cl(b,0,1)*255)<<16)|(Math.round(cl(g,0,1)*255)<<8)|Math.round(cl(r,0,1)*255);
    const [bgR,bgG,bgB]=color(renderAtm.bg);
    const withBackdrop=lobbyStage&&lobbyImage.naturalWidth;
    pixels.fill(withBackdrop?0:pack(bgR,bgG,bgB));depthPix.fill(-1e10);
    const scale=height/span,halfWidth=width/2,halfHeight=height/2,far=span*.9;
    const [rx,ry,rz]=right,[ux,uy,uz]=up,[ex,ey,ez]=eye;
    const [cx,cy,cz]=center,[gr,gg,gb]=renderAtm.grade,[fr,fg,fb]=renderAtm.fog;
    const eclipsed=eclipseActive(),near=eclipsed?eclipseNear():0;
    let painted=0;
    function raster(data,ground=false){
      for(let i=0;i<data.length;i+=18){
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
          for(let x=left;x<=rightEdge;x++,pixel++,u+=du,v+=dv,depth+=dz){
            if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001&&depth>depthPix[pixel]){
              depthPix[pixel]=depth;pixels[pixel]=packed;
            }
          }
        }
        painted++;
      }
    }
    if(!lobbyStage&&!studyStage)for(const chunk of visible){
      raster(chunk.ground.data,true);
      if(chunk.objectCount)raster(chunk.objects);
    }
    raster(verts);
    if(withBackdrop)paintLobbyCanvas(width,height);
    else c2.putImageData(frameImage,0,0);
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
    const lobbyStage=phaseBR==='lobby',studyStage=phaseBR==='greatsword-stage';
    renderAtm=atmosphere();
    if(studyStage)renderAtm={...renderAtm,bg:'#171c23',fog:[.09,.11,.15],grade:[1.04,1.02,1.08],haze:.06};
    const {eye,right,up}=camera(),center=meteorCameraCenter(),ratio=cv.width/Math.max(1,cv.height);
    viewFrustum={center,right,up,w:span*ratio/2,h:span/2};
    const pixelScale=cv.height/span,halfWidth=cv.width/2,halfHeight=cv.height/2;
    projection=(x,y,z)=>{
      const dx=x-center[0],dy=y-center[1],dz=z-center[2];
      return [halfWidth+(dx*right[0]+dy*right[1]+dz*right[2])*pixelScale,
        halfHeight-(dx*up[0]+dy*up[1]+dz*up[2])*pixelScale,dx*eye[0]+dy*eye[1]+dz*eye[2]];
    };
    if(!lobbyStage&&!studyStage)buildWorld(viewFrustum);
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
      if(!lobbyStage&&!studyStage)for(const chunk of visible)if(chunk.ground.count)drawBuffer(chunk.ground.buffer,chunk.ground.count/6);
      gl.uniform1f(U('ecGround'),0);
      if(!lobbyStage&&!studyStage)for(const chunk of visible)if(chunk.objectCount)drawBuffer(chunk.objectBuffer,chunk.objectCount/6);
    }
    verts=dynamic;verts.length=0;gfBeginFrame();
    if(lobbyStage)drawLobbyPedestal();
    if(studyStage)drawStudyFloor();
    if(!heroOut)drawCharacter(hero.x,hero.y,hero.a);
    for(const o of world.objects)if(phaseBR==='match'&&o.asset==='npc'&&Math.hypot(o.x-hero.x,o.y-hero.y)<12&&inRenderView(o.x,o.y,1)){
      drawCharacter(o.x,o.y,.5,true);
    }
    if(!lobbyStage)drawEncounters();
    drawCombat();
    if(gl){
      if(verts.length){stream(buf,verts);drawBuffer(buf,verts.length/6);}
      drawTransparent(eye);drawMeteorGL(center,eye,right,up);drawFeelGL(center,eye,right,up);drawEclipseGL(center,eye,right,up);
    }else drawCanvasScene(center,eye,right,up,lobbyStage,studyStage);
    dirty=false;
  }

  function shouldDraw(now){
    localFrame++;
    const period=quality.fps?1000/quality.fps:0;
    if(period&&now+1<nextDraw)return false;
    nextDraw=period?now+period-.65:now;
    return true;
  }

  function shouldUpdateLabels(now){
    if(now-lastLabel<(quality.fps===30?62:43))return false;
    lastLabel=now;return true;
  }

  function beginFrame(now){
    frameDraws=frameTriangles=frameParticles=0;
    particleUsed=0;terrainWork=0;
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
    const cost=now-start;
    lastDrawAt=detail.now;
    if(prefs.preset==='auto')adapt(frame,cost,now);
    if(!diagnosticsOpen)return;
    if(frame>0){
      remember(detail.frames,frame);detail.frameCount++;
      if(frame>50)detail.over50++;
    }
    remember(detail.renderTimes,cost);
    Object.assign(detail,{draws:frameDraws,triangles:frameTriangles,particles:frameParticles,objects:visibleObjects,
      chunkBuilds:detail.chunkBuilds+terrainWork,width:cv.width,height:cv.height,last:frame,cpuDraw:cost,cpuUpdate:frameUpdate});
  }

  let originalDraw=null;
  function setDiagnostics(enabled){
    if(diagnosticsOpen===enabled)return;
    diagnosticsOpen=enabled;
    if(enabled){
      detail.frames.length=detail.renderTimes.length=detail.updates.length=0;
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
    const elapsed=detail.frames.reduce((sum,value)=>sum+value,0);
    return {...detail,frames:undefined,renderTimes:undefined,updates:undefined,
      fps:detail.last?1000/detail.last:null,averageFps:elapsed?n*1000/elapsed:null,p95:p(.95),p99:p(.99),
      memory:performance.memory?.usedJSHeapSize??null,profile:prefs.preset,activeLevel:autoLevel,
      caches:chunkCache.size,faces:staticCount/3};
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
    get software(){return soft||knownSoftware;},
    shouldDraw,shouldUpdateLabels,beginFrame,endFrame,drawScene,resizeCanvas,stream,takeParticles,addParticle,
    beginUpdate(){return diagnosticsOpen?performance.now():0;},
    endUpdate(start){if(start){frameUpdate=performance.now()-start;remember(detail.updates,frameUpdate);}},
    setDiagnostics,snapshot
  };

  gfLight=lightParticle;
  apply();
  if(gl){
    // Compile the optional materials while the lobby is idle.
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

