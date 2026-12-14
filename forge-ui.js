(function(){
 'use strict';
 const F=EmberForge;
 const N=EmberTeamsClient;
 const tr=EmberI18n.t;
 const read=id=>$(id);
 const make=(tag,id,text)=>{const node=document.createElement(tag);if(id)node.id=id;if(text)node.textContent=text;return node;};
 const balance=make('span','forgeBalance');balance.hidden=true;
 const crystal=make('i',null,'◆'),quantity=make('b',null,'0'),gain=make('span','forgeGain');balance.append(crystal,quantity,gain);
 balance.title='Essência Ancestral';balance.setAttribute('aria-label','Essência Ancestral');
 read('viPlayer').append(balance);
 const tier=make('small','forgeLootTier');tier.hidden=true;
 const badge=make('small','forgeLootPotential');badge.hidden=true;read('lootBadge').append(tier,badge);
 const open=make('button','forgeOpen','Forja Ancestral');open.type='button';open.hidden=true;
 read('overlay').append(open);
 const panel=make('aside','forgePanel');panel.hidden=true;panel.setAttribute('aria-labelledby','forgeTitle');
 panel.innerHTML='<header><h2 id="forgeTitle">Forja Ancestral</h2><button id="forgeClose" type="button" aria-label="Fechar">×</button></header>'+
  '<nav id="forgeSlots" aria-label="Espaço de equipamento"></nav><div id="forgeWeapon"></div><div id="forgeAttributes"></div><p id="forgeStatus" role="status"></p>'+
  '<progress id="forgeProgress" max="1" value="0" aria-label="Canalização" hidden></progress><button type="button" id="forgeApply"></button>';
 read('overlay').append(panel);
 let selected='weapon';
 const slots=F.slots.map(slot=>{
  const button=make('button',null,EmberEquipment.labels[slot]);button.type='button';
  button.onclick=()=>{selected=slot;lastKey='';refresh();};read('forgeSlots').append(button);return [slot,button];
 });
 const worn=slot=>EmberEquipmentUI.get(slot);
 let site=null,seq=0,lastKey='',pendingUntil=0,gainTimer;
 const empty=F.create();
 const online=()=>!!EmberOnline.active;
 const state=()=>online()?N.own?.forge||empty:hero.forge||empty;
 const clock=()=>online()?N.tick/EmberNet.HZ:t;
 const near=()=>F.sites.find(s=>distBR(s,hero)<=F.config.radius&&rivalLineClear(hero.x,hero.y,s.x,s.y));
 const allowed=()=>phaseBR==='match'&&!paused&&!gameInputBlocked()&&!hero.netDown&&!heroOut&&!isVisibleControl(ds)&&$('mapModal').hidden;
 const ready=()=>allowed()&&!action&&!channel&&!mechDash&&!mechStunned()&&heroMoveInput().strength<.055;
 function close(){
  if(!site)return false;
  if(online()&&(state().job||pendingUntil>performance.now()))N.send({type:'forge',down:false});
  else if(hero.forge)hero.forge.job=null;
  pendingUntil=0;site=null;panel.hidden=true;document.body.classList.remove('forgePanelOpen');lastKey='';return true;
 }
 function openAt(s){
  if(!s||!allowed())return false;
  EmberEquipmentUI.close();
  site=s;aim=null;aimPoint=null;updateCombatHud();
  panel.hidden=false;document.body.classList.add('forgePanelOpen');lastKey='';refresh();return true;
 }
 open.onclick=()=>openAt(near());
 read('forgeClose').onclick=close;
 function start(){
  if(!site||near()?.id!==site.id||!ready())return;
  if(online()){
   if(N.send({type:'forge',down:true,site:site.id,slot:selected,seq:++seq}))pendingUntil=performance.now()+700;
  }else if(F.start(hero.forge,worn(selected),site.id,clock()))pendingUntil=0;
  refresh();
 }
 read('forgeApply').onclick=start;
 function name(row){return row?itemName(row):'Equipe uma peça';}
 const fmt=n=>EmberI18n.number(Math.round(n*10)/10);
 const statsFor=item=>EmberEquipmentUI.attributes(item);
 function refresh(){
  const live=allowed(),nearby=live?near():null,s=state();
  balance.hidden=phaseBR!=='match';const qty=String(s.essence);
  if(quantity.textContent!==qty)quantity.textContent=qty;
  open.hidden=!nearby||!!site;
  if(site&&(!live||nearby?.id!==site.id||heroMoveInput().strength>.055||action||channel||mechDash)){close();return;}
  if(!site)return;
  if(s.job)pendingUntil=0;
  const now=clock(),job=s.job,progress=read('forgeProgress');
  progress.hidden=!job;
  if(job)progress.value=cl(1-(job.until-now)/F.config.seconds,0,1);
  const item=worn(selected),offer=F.offer(s,item),invested=F.investment(s,selected);
  const waiting=pendingUntil>performance.now(),can=ready();
  const key=[site.id,selected,item?.forgeId,item?.enhance,item?.damageUnits,invested?.personal,s.essence,invested?.bound,!!job,waiting,can].join('/');
  if(key===lastKey)return;lastKey=key;
  for(const [slot,tab] of slots){tab.disabled=!!job||waiting;tab.setAttribute('aria-pressed',String(slot===selected));}
  read('forgeTitle').textContent=site.name;
  read('forgeWeapon').textContent=item?tr(name(item))+' · '+tr(F.rarities[item.rank])+' +'+F.effective(item):'Equipe uma peça';
  panel.style.setProperty('--forge-rarity',item?F.colors[item.rank]:'#d7b283');
  const output=read('forgeAttributes');output.replaceChildren();
  output.append(make('span',null,fmt(s.essence)+' '+tr('essências disponíveis')));
  if(item){
   output.append(make('span',null,tr('Natural')+' +'+F.tier(item.natural)+' · '+tr('Pessoal vinculado')+' +'+F.tier(item.enhance)+' / +'+(invested?.personal??0)+' · '+tr('Efetivo')+' +'+F.effective(item)),
    make('span',null,statsFor(item)));
  }
  if(offer){
   const next={...item,enhance:offer.next};
   output.append(make('strong',null,tr('Após forjar')+' +'+F.effective(next)+' · '+statsFor(next)));
  }
  const status=read('forgeStatus');
  status.textContent=job?'Canalizando…':waiting?'Confirmando…':!item?'':!offer?'Investimento no máximo.':
   !can?'Pare de se mover para forjar.':item.natural>=offer.next?'O nível natural ainda é igual ou superior.':'';
  const b=read('forgeApply');b.hidden=!offer;
  b.textContent=offer?.kind==='transfer'?tr('Vincular investimento')+' · '+tr('Grátis'):
   tr('Aprimorar')+' +'+(offer?.next||0)+' · '+(offer?.cost||0)+' '+tr('essências');
  b.disabled=!offer||s.essence<offer.cost||!!job||waiting||!can;
 }
 function earned(n){
  gain.textContent='+'+n;gain.classList.add('show');
  clearTimeout(gainTimer);gainTimer=setTimeout(()=>{gain.classList.remove('show');gain.textContent='';},1600);
 }
 function event(e){
  if(e.type==='forgeEarned'){earned(e.amount);return;}
  if(e.type==='forgeRejected'){pendingUntil=0;lastKey='';showToast('Forja indisponível.');return;}
  globalThis.EmberForgeArt?.finish(e);
  if(e.actor===N.id||!online()){
   pendingUntil=0;lastKey='';showToast(e.transfer?'Investimento vinculado.':'Equipamento aprimorado.');
  }
 }
 const oldReset=resetAudience;
 resetAudience=function(){close();hero.forge=F.create();selected='weapon';seq=0;gain.textContent='';return oldReset();};
 const oldLoot=startLootInteraction;
 startLootInteraction=function(source){
  if(site)return;
  const s=near(),loot=nearbyLoot();
  if(allowed()&&s&&canInteractLoot()&&(!loot||loot.type!=='revive'&&distBR(s,hero)<distBR(loot,hero))&&openAt(s))return;
  oldLoot(source);
 };
 const previousPlay=playTick;
 playTick=function(dt){
  previousPlay(dt);
  if(!online()&&hero.forge?.job){
   const f=F.sites.find(s=>s.id===hero.forge.job.site),transfer=hero.forge.job.kind==='transfer';
   const slot=hero.forge.job.slot;
   const result=F.finish(hero.forge,worn(slot),clock(),ready()&&near()?.id===f.id);
   if(result){EmberEquipmentUI.set(slot,result);event({type:'forged',x:f.x,y:f.y,rank:result.rank,level:F.effective(result),transfer});}
  }
  refresh();
 };
 const oldMap=drawMapTo;
 drawMapTo=function(canvas){
  oldMap(canvas);
  if(!['match','spectate'].includes(phaseBR))return;
  const ctx=canvas.getContext('2d');ctx.save();ctx.strokeStyle='#f8d497';ctx.fillStyle='#432d44';ctx.lineWidth=1.4;
  for(const f of F.sites){
   const [x,y]=worldToMap(f.x,f.y,canvas);
   if(canvas.id==='mini'&&Math.hypot(x-canvas.width/2,y-canvas.height/2)>canvas.width*.48)continue;
   ctx.fillRect(x-3,y-3,6,6);ctx.strokeRect(x-3,y-3,6,6);
   if(canvas.id==='atlasMap'){ctx.fillStyle='#fff0d5';ctx.font='bold 10px Inter,system-ui';ctx.fillText(tr(f.name),x+8,y+3);ctx.fillStyle='#432d44';}
  }
  ctx.restore();
 };
 function soloEarn(actor,kind,object){
  if(online()||phaseBR!=='match'||!actor.forge||(actor===hero?heroOut:actor.dead))return;
  if(kind==='altar'){
   const paid=object.forgeAltarClaims??=new Set();
   if(paid.has(actor))return;
   paid.add(actor);
  }else{
   if(actor!==hero||object.forgePaid)return;
   object.forgePaid=true;
  }
  const n=F.amount(kind,Math.random);actor.forge.essence+=n;if(actor===hero)earned(n);
 }
 function potential(item){
  tier.hidden=!item;badge.hidden=true;
  if(!item)return;
  const current=worn(item.kind),spec=EmberEquipment.spec(item);
  tier.textContent=tr(EmberEquipment.labels[item.kind])+' · '+tr(F.rarities[item.rank])+' +'+F.effective(item);
  const p=F.investment(state(),item.kind)?.personal||0;
  const lines=[];
  if(item.kind!=='weapon'){
   lines.push(statsFor(item));
   if(current&&spec?.trait!==EmberEquipment.spec(current)?.trait)lines.push(tr('Equipado')+' · '+statsFor(current));
  }
  if(p>F.effective(item))lines.push(tr('Na forja')+' +'+p+' · '+statsFor({...item,enhance:p}));
  badge.hidden=!lines.length;
  badge.textContent=lines.join(' · ');
 }
 window.EmberForgeUI=Object.freeze({close,event,potential,soloEarn});
})();

