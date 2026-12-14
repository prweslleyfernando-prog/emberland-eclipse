(function mobileHUD(){
  'use strict';

  const storageKey='emberland-touch-layout-v2';
  const minScale=.75,maxScale=1.45,minOpacity=.38;
  const actions=$('touchActions'),mini=$('mini');
  const art={
    attack:'<path d="m5 19 5-5m4-4 5-5 1-2-2 1-5 5M4 14l6 6m-2-8 4 4m-2-4 4 2 1-4-4 1Z"/>',
    dodge:'<path d="m14 3-4 7h6l-6 11 2-8H6l8-10ZM3 7h4m-5 9h5"/>',
    emotes:'<path d="M20 11a8 8 0 1 1-4-7m-8 9c2 2 4 2 6 0m-6-3h.1m5.8 0h.1m5-8 1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3Z"/>',
    potion:'<path d="M9 3h6v3H9zm1 3v4l-5 6a3 3 0 0 0 2 5h10a3 3 0 0 0 2-5l-5-6V6m-7 9h10m-6 1v4m-2-2h4"/>',
    chest:'<path d="M3 11V8a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v3M3 11h18v9H3zm7-1h4v5h-4zM6 6v4m12-4v4"/>',
    portal:'<path d="M4 21V4h12v17M2 21h16m-6-9h10m-4-4 4 4-4 4"/>',
     loot:'<path d="m12 3 6 5v7l-6 6-6-6V8zm-6 5 6 4 6-4m-6 4v9m-9-8v5m-2-2 2 2 2-2"/>'
  };
  const icon=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+art[name]+'</svg>';
  const controls=new Map();
  const defaultNames={stick:'Joystick',s0:'Habilidade 1',s1:'Habilidade 2',s2:'Habilidade 3',s3:'Habilidade 4',
    attack:'Ataque',potion:'Poção',emotes:'Emotes',dodge:'Esquiva',loot:'Interação contextual',blessing:'Dádiva ativa'};
  const knownKeys=Object.keys(defaultNames);
  stick.dataset.control='stick';controls.set('stick',stick);
  for(const button of touchBtns){
    const name=button.dataset.act;
    controls.set(name,button);button.dataset.control=name;button.type='button';
    if(art[name])button.querySelector('.touchIcon').innerHTML=icon(name);
  }
  mini.setAttribute('role','button');mini.tabIndex=0;mini.setAttribute('aria-label','Abrir mapa');

  function cleanLayout(input){
    const layout={};
    for(const name of knownKeys){
      const entry=input?.[name];
      if(!entry)continue;
      const fields={};
      if(Number.isFinite(entry.x)&&Number.isFinite(entry.y)){
        fields.x=cl(entry.x,.02,.98);fields.y=cl(entry.y,.02,.98);
      }
      if(Number.isFinite(entry.scale))fields.scale=cl(entry.scale,minScale,maxScale);
      if(Number.isFinite(entry.opacity))fields.opacity=cl(entry.opacity,minOpacity,1);
      layout[name]=fields;
    }
    return layout;
  }
  let saved={};
  try{saved=cleanLayout(JSON.parse(localStorage.getItem(storageKey)||'{}'));}catch{}
  function save(){
    try{localStorage.setItem(storageKey,JSON.stringify(saved));}catch{}
  }

  function setControl(node,entry={}){
    const {x,y,scale,opacity}=entry,properties=node.style;
    const defaults={'--custom-x':Number.isFinite(x)?x*100+'%':null,'--custom-y':Number.isFinite(y)?y*100+'%':null,
      '--custom-scale':scale,'--custom-opacity':opacity};
    for(const [key,value] of Object.entries(defaults)){
      if(value==null)properties.removeProperty(key);
      else properties.setProperty(key,String(value));
    }
  }
  function setLayout(nodes,layout){
    for(const [name,node] of nodes)setControl(node,layout[name]);
  }
  setLayout(controls,saved);

  function gameplay(){
    return touchMode&&(phaseBR==='match'||phaseBR==='warmup')&&!rotationInputBlocked();
  }

  const refreshBase=touchRefresh;
  let lastRefresh=-Infinity,lastInteraction=null,visualLoadout=[];
  touchRefresh=function(force=false){
    const now=performance.now();
    document.body.classList.toggle('touch-gameplay',gameplay());
    if(!force&&now-lastRefresh<64)return;
    lastRefresh=now;
    const wasHidden=mobile.hidden;
    refreshBase();
    if(touchMode&&!mobile.hidden){
      const skills=currentClass().skills;
      for(let slot=0;slot<4;slot++){
        const button=controls.get('s'+slot),skill=skills[slot],left=cooldowns[slot]||0,known=skill.style!=='locked';
        const poor=known&&left<=.05&&resource<skill.cost;
        const cooling=known&&left>.05;
        button.classList.toggle('noMana',poor);button.classList.toggle('cooling',cooling);
        if(cooling)button.style.setProperty('--cooling',cl(left/Math.max(.05,skill.cd),0,1)+'turn');
        button.setAttribute('aria-disabled',String(!known||cooling||poor));
        const label=skill.name+(cooling?' · recarga '+Math.ceil(left)+' s':poor?' · falta mana':'');
        if(visualLoadout[slot]!==label){button.setAttribute('aria-label',label);visualLoadout[slot]=label;}
      }
    }
    const interact=controls.get('loot'),available=gameplay()&&phaseBR==='match'&&!mobile.hidden;
    const door=available?EmberExpanseClient.portalHint():null,cache=available&&!door?nearbyLoot():null;
    interact.hidden=!door&&!cache;
    const kind=door?'portal':cache?.type==='chest'?'chest':cache?'loot':null;
    const appeared=kind!==null&&lastInteraction===null;
    if(kind!==lastInteraction){
      lastInteraction=kind;
      if(kind)interact.querySelector('.touchIcon').innerHTML=icon(kind);
    }
    if(door||cache){
      const label=door?EmberExpanseClient.portalLabel(door):cache.type==='chest'?'Segure para abrir':'Coletar';
      interact.setAttribute('aria-label',label);
      interact.querySelector('.touchName').textContent=label;
    }
    if(wasHidden&&!mobile.hidden||appeared)fitSavedLayout();
  };
  const applyDevice=deviceApply;
  deviceApply=function(){applyDevice();touchRefresh(true);layoutVisibility();fitSavedLayout();};

  function canMap(){
    return phaseBR==='match'||phaseBR==='spectate';
  }
  mini.addEventListener('click',event=>{
    if(!canMap()||gameInputBlocked())return;
    event.preventDefault();touchRelease();openMap();
  });
  mini.addEventListener('keydown',event=>{
    if((event.key==='Enter'||event.key===' ')&&canMap()){event.preventDefault();mini.click();}
  });

  let cameraPointer=null,previousTap=0;
  function stopCamera(event){
    if(cameraPointer?.id!==event.pointerId)return;
    globalThis.EmberFocus?.touch(event);
    if(event.type==='pointerup'&&!cameraPointer.moved){
      const now=performance.now();
      if(now-previousTap<290){camReset();previousTap=0;}else previousTap=now;
    }
    cameraPointer=null;
  }
  window.addEventListener('pointerdown',event=>{
    if(event.target!==cv||event.pointerType!=='touch'||!touchAllowed()||cameraPointer)return;
    if(globalThis.EmberTeamUI?.allyPointer(event)){event.preventDefault();event.stopImmediatePropagation();return;}
    globalThis.EmberTeamUI?.touchLoot(event);
    cameraPointer={id:event.pointerId,x:event.clientX,y:event.clientY,originX:event.clientX,originY:event.clientY,moved:false};
    globalThis.EmberFocus?.touch(event);
    try{cv.setPointerCapture(event.pointerId);}catch{}
    camPointer=null;
    event.preventDefault();event.stopImmediatePropagation();
  },{capture:true,passive:false});
  window.addEventListener('pointermove',event=>{
    const pointer=cameraPointer;
    if(pointer?.id!==event.pointerId)return;
    globalThis.EmberTeamUI?.touchLoot(event);
    globalThis.EmberFocus?.touch(event);
    if(!touchAllowed()){cameraPointer=null;return;}
    if(pointer.moved||Math.hypot(event.clientX-pointer.originX,event.clientY-pointer.originY)>6){
      pointer.moved=true;
      camGoal-=cl(event.clientX-pointer.x,-65,65)*.010;
      dirty=true;
    }
    pointer.x=event.clientX;pointer.y=event.clientY;
    event.preventDefault();event.stopImmediatePropagation();
  },{capture:true,passive:false});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,event=>{globalThis.EmberTeamUI?.touchLoot(event);stopCamera(event);},true);

  function blockGesture(event){
    if(gameplay()&&(event.target===cv||event.target===mini||event.target instanceof Node&&mobile.contains(event.target)))event.preventDefault();
  }
  for(const name of ['contextmenu','selectstart','dragstart','dblclick']){
    window.addEventListener(name,blockGesture,{capture:true,passive:false});
  }
  function releaseInput(){
    cameraPointer=null;previousTap=0;touchRelease();
  }
  window.addEventListener('pagehide',releaseInput);
  window.addEventListener('blur',releaseInput);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseInput();});

  const open=document.createElement('button');
  open.type='button';open.id='touchEditorOpen';open.textContent='Personalizar controles';
  ds.querySelector('article').append(open);
  const editor=document.createElement('dialog');
  editor.id='touchEditor';editor.setAttribute('aria-labelledby','touchEditorTitle');
  editor.innerHTML='<div class="touchEditorTools"><h2 id="touchEditorTitle">Personalizar controles</h2>'+
    '<p id="touchEditorStatus" aria-live="polite">Toque em um controle para ajustar.</p>'+
    '<div class="touchEditorRanges"><label>Tamanho <input type="range" id="touchEditSize" min="75" max="145" value="100"></label>'+
    '<label>Opacidade <input type="range" id="touchEditOpacity" min="38" max="100" value="100"></label></div>'+
    '<div class="touchEditorButtons"><button type="button" id="touchEditRestore">Restaurar padrão</button>'+
    '<button type="button" id="touchEditSave">Concluir</button></div></div>'+
    '<div class="touchEditorStage"><div class="touchLayout"></div></div>';
  document.body.append(editor);
  const stage=editor.querySelector('.touchEditorStage'),layoutNode=stage.firstElementChild;
  const editorNodes=new Map(),sizeInput=$('touchEditSize'),opacityInput=$('touchEditOpacity'),status=$('touchEditorStatus');
  let edit={},selected='stick',drag=null;

  function layoutVisibility(){
    open.hidden=!touchMode&&!touchDetected;
  }
  function displayEditor(){
    setLayout(editorNodes,edit);
    for(const [name,node] of editorNodes)node.classList.toggle('selected',name===selected);
    sizeInput.value=Math.round((edit[selected]?.scale??1)*100);
    opacityInput.value=Math.round((edit[selected]?.opacity??1)*100);
    status.textContent=defaultNames[selected]+' · arraste para mover';
  }

  function valid(node,view){
    const r=node.getBoundingClientRect(),cx=(r.left+r.right)/2,cy=(r.top+r.bottom)/2;
    if(r.left<view.left+1||r.right>view.right-1||r.top<view.top+1||r.bottom>view.bottom-1)return false;
    for(const other of editorNodes.values()){
      if(other===node)continue;
      const b=other.getBoundingClientRect();
      if(Math.hypot(cx-(b.left+b.right)/2,cy-(b.top+b.bottom)/2)<(r.width+b.width)/2+2)return false;
    }
    return true;
  }

  function editControl(name,moves,remember=true){
    const node=editorNodes.get(name),old=edit[name]||{},next={...old,...moves};
    setControl(node,next);
    if(!valid(node,stage.getBoundingClientRect())){
      setControl(node,old);status.textContent='Deixe espaço entre os controles.';return false;
    }
    if(remember){edit[name]=next;commit();}
    return true;
  }

  function commit(){saved=cleanLayout(edit);save();setLayout(controls,saved);}

  function showEditor(){
    if(editor.open||rotationInputBlocked())return;
    releaseInput();
    edit=cleanLayout(saved);selected='stick';layoutNode.replaceChildren();editorNodes.clear();
    for(const [name,control] of controls){
      const node=control.cloneNode(true);
      node.removeAttribute('id');node.hidden=false;node.setAttribute('aria-label',defaultNames[name]);
      for(const child of node.querySelectorAll('[id]')){
        if(child.id==='touchKnob')child.classList.add('touchKnob');
        child.removeAttribute('id');
      }
      if(name==='stick'){node.removeAttribute('role');node.tabIndex=0;}
      node.classList.remove('active','locked','cooling','noMana');node.removeAttribute('aria-disabled');
      node.querySelector('.touchCD')?.replaceChildren();
      layoutNode.append(node);editorNodes.set(name,node);
      node.addEventListener('focus',()=>{selected=name;displayEditor();});
    }
    editor.showModal();displayEditor();
  }

  open.addEventListener('click',showEditor);
  stage.addEventListener('pointerdown',event=>{
    const node=event.target.closest('[data-control]');
    if(!node||drag)return;
    event.preventDefault();
    const r=node.getBoundingClientRect();
    selected=node.dataset.control;displayEditor();
    drag={id:event.pointerId,dx:event.clientX-(r.left+r.right)/2,dy:event.clientY-(r.top+r.bottom)/2};
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId)return;
    const view=stage.getBoundingClientRect(),r=editorNodes.get(selected).getBoundingClientRect();
    const within=(value,half,length)=>cl(value,half+2,length-half-2)/length;
    const x=within(event.clientX-view.left-drag.dx,r.width/2,view.width);
    const y=within(event.clientY-view.top-drag.dy,r.height/2,view.height);
    editControl(selected,{x,y});
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(name,event=>{if(drag?.id===event.pointerId)drag=null;});
  sizeInput.addEventListener('input',()=>{if(!editControl(selected,{scale:Number(sizeInput.value)/100}))sizeInput.value=Math.round((edit[selected]?.scale??1)*100);});
  opacityInput.addEventListener('input',()=>{
    edit[selected]={...edit[selected],opacity:Number(opacityInput.value)/100};setControl(editorNodes.get(selected),edit[selected]);commit();
  });
  $('touchEditRestore').addEventListener('click',()=>{edit={};displayEditor();commit();});
  $('touchEditSave').addEventListener('click',()=>{commit();editor.close();});
  editor.addEventListener('close',()=>{drag=null;releaseInput();touchRefresh(true);});

  // A saved layout can outgrow the safe area when the landscape aspect ratio changes.
  function fitSavedLayout(){
    if(mobile.hidden||!Object.keys(saved).length)return;
    const nodes=[...controls.values()].filter(node=>!node.hidden);
    const view=mobile.getBoundingClientRect();
    setLayout(controls,saved);
    const boxes=nodes.map(node=>node.getBoundingClientRect());
    for(let i=0;i<boxes.length;i++){
      const a=boxes[i];
      const outside=a.left<view.left||a.right>view.right||a.top<view.top||a.bottom>view.bottom;
      const overlap=boxes.slice(0,i).some(b=>
        Math.hypot((a.left+a.right-b.left-b.right)/2,(a.top+a.bottom-b.top-b.bottom)/2)<(a.width+b.width)/2);
      if(outside||overlap){setLayout(controls,{});return;}
    }
  }
  let resizeAt=0;
  window.addEventListener('resize',()=>{
    clearTimeout(resizeAt);
    resizeAt=setTimeout(fitSavedLayout,100);
  });
  touchRefresh(true);layoutVisibility();
})();

