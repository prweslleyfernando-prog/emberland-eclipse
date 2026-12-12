(function launchTutorial(){
 'use strict';

 const makeTrainingGround=setupWarmup;
 const key='emberland-tutorial-v1';
 let preference={seen:false,offer:true};
 try{
  const saved=JSON.parse(localStorage.getItem(key)||'null');
  if(saved)preference={seen:saved.seen===true,offer:saved.offer!==false};
 }catch{}
 function save(){
  try{localStorage.setItem(key,JSON.stringify(preference));}catch{}
 }
 const panel=document.createElement('aside');
 panel.id='trainingPanel';panel.hidden=true;
 panel.innerHTML='<div class="trainingTop"><small id="trainingProgress" role="status"></small><button id="trainingSkip" type="button">Pular tutorial</button></div><h2 id="trainingTitle"></h2><p id="trainingHint"></p><button id="trainingFinish" type="button" class="gold" hidden>Concluir tutorial</button>';
 document.body.append(panel);
 const lessons=[
  ['Movimente-se','Use WASD para andar pela arena.','Arraste o joystick para andar pela arena.'],
  ['Equipe uma arma','Vá até o item marcado. Pressione F perto dele ou passe por cima para equipar.','Vá até o item marcado. Toque em Interagir ou passe por cima para equipar.'],
  ['Ataque o alvo','Mire no alvo e clique para atacar.','Arraste o botão de ataque na direção do alvo.'],
  ['Use uma habilidade','Pressione 1, 2 ou 3 para selecionar uma habilidade. Mire e clique para usar.','Toque em uma habilidade. Se ela pedir mira, arraste e solte.'],
  ['Pratique a esquiva','Pressione Espaço para esquivar.','Toque no botão de esquiva.'],
  ['Recupere a vida','Pressione R para beber a poção.','Toque no botão de poção. Você pode continuar se movendo.'],
  ['Volte para a zona segura','O Eclipse encolhe e causa dano do lado de fora. Entre no círculo marcado.'],
  ['Seja o último sobrevivente','Em uma partida, encontre equipamento, acompanhe o Eclipse e sobreviva aos outros jogadores.']
 ];
 let run=null;
 function renderLesson(){
  if(!run)return;
  const [title,desktop,touch]=lessons[run.index];
  $('trainingProgress').textContent='Etapa '+(run.index+1)+' de '+lessons.length;
  $('trainingTitle').textContent=run.index===1&&equipped?'Equipe uma armadura':title;
  $('trainingHint').textContent=touchMode&&touch?touch:desktop;
  $('trainingFinish').hidden=run.index!==lessons.length-1;
  EmberI18n.apply(panel);
 }
 function refreshOffer(){
  const button=$('tutorialOffer');
  if(button)button.hidden=!preference.offer||preference.seen;
  const option=$('tutorialOpt');
  if(option)option.checked=preference.offer&&!preference.seen;
 }
 function accessiblePoint(distance,heading){
  // Prefer the prepared clearing, even if the player walked toward its edge.
  for(const turn of [0,.8,-.8,1.6,-1.6,2.4,-2.4,Math.PI]){
   const angle=heading+turn,x=hero.x+Math.sin(angle)*distance,y=hero.y+Math.cos(angle)*distance;
   if(Math.hypot(x,y)<9.7&&canTraverse(x,y,.45))return {x,y};
  }
  return {x:0,y:0};
 }
 function placeGear(item,distance){
  const point=accessiblePoint(distance,hero.a);
  run.marker=addCache(point.x,point.y,'drop',item);
 }
 function setLesson(index){
  run.index=index;run.elapsed=0;run.marker=null;run.mode=touchMode;
  if(index===1)placeGear({kind:'weapon',id:wand,rank:0},2.4);
  if(index===2){
   const {x,y}=accessiblePoint(3,hero.a);
   const hp=360;
   run.target={x,y,hp,max:hp,level:1,a:0,kind:'training',id:'tutorial-target',name:'Alvo de treino'};
   enemiesLive.push(run.target);
  }
  if(index===3)resource=combatRules.maxMana;
  if(index===5){
   stats.hp=Math.min(stats.hp,57);stats.pots=1;hero.nextPotion=0;
  }
  if(index===6){
   run.target.dead=true;
   matchTime=ECLIPSE_GRACE;
   const point=accessiblePoint(3.35,hero.a);
   zone={...point,r:4.2};
   run.marker=point;
  }
  renderLesson();updateHud();
 }
 function start(){
  if(phaseBR!=='lobby'||globalThis.EmberOnline?.active||globalThis.EmberOnline?.waiting)return;
  ds.hidden=true;
  makeTrainingGround();
  if(phaseBR!=='warmup')return;
  resetAudience();resetRivalEffects();gfReset();
  heroOut=false;matchEnded=false;protect=0;picked=eliminations=0;matchTime=0;zoneIndex=0;eventSpawned=false;
  zone={x:0,y:0,r:BR_ZONE_START};stats.pots=0;stats.max=stats.hp=combatRules.maxHealth;
  hero.nextPotion=0;hero.skillMotion=null;hero.hop=0;hero.rootedUntil=0;
  wait.hidden=waitFooter.hidden=true;
  toastTimer=0;$('toast').classList.remove('show');
  $('overlay').hidden=false;$('brEnd').hidden=true;$('mapModal').hidden=true;
  phaseBR='match';paused=false;loadSkills();
  run={index:0,elapsed:0,x:hero.x,y:hero.y,walked:0,hudAt:0,marker:null,target:null,mode:touchMode};
  document.body.classList.add('in-training');
  panel.hidden=false;
  setLesson(0);
  focusGameplay();
  if(navigator.userActivation?.isActive!==false)requestTouchLandscape();
  audioUnlock();
 }
 function exit(complete){
  if(!run)return;
  preference.seen=true;save();
  lobby();
  if(complete)showToast('Treinamento concluído');
 }
 $('trainingSkip').onclick=()=>exit(false);
 $('trainingFinish').onclick=()=>exit(true);

 const drawPracticeEnemy=drawEnemy;
 drawEnemy=function(actor){
  if(!run||actor!==run.target)return drawPracticeEnemy(actor);
  const {x,y}=actor,z=heightAt(x,y);
  box([x,y,z+.58],[.13,.13,1.17],'#5a493a');
  box([x,y,z+1.05],[.68,.58,.58],'#a99563');
  box([x,y,z+1.05],[.30,.61,.30],'#dd9f62');
  box([x,y,z+.15],[.51,.51,.29],'#5b514d');
  ring(x,y,.67,'#e6b86e',.055,.05);
 };
 const drawPracticeObjects=drawEncounters;
 drawEncounters=function(){
  drawPracticeObjects();
  if(!run?.marker)return;
  const {x,y}=run.marker,z=heightAt(x,y);
  if(run.index===1){
   ring(x,y,.78,'#e8b879',.08,.07);
   tip([x,y,z+1.73+Math.sin(t*5)*.08],[x,y,z+1.46+Math.sin(t*5)*.08],.16,'#e8b879');
  }else if(run.index===6){
   ring(x,y,zone.r,'#82bba9',.08,.09);
   ring(x,y,.42,'#9ee1cc',.055,.055);
  }
 };
 function install(){
  const previouslyDamage=damageEnemy;
  damageEnemy=function(target,amount,source){
   return previouslyDamage(target,run&&target===run.target?Math.min(amount,target.hp-1):amount,source);
  };
  const matchTick=encounterTick;
  encounterTick=function(dt){
   if(!run)return matchTick(dt);
   run.elapsed+=dt;
   run.hudAt+=dt;
   if(run.mode!==touchMode){run.mode=touchMode;renderLesson();}
   tickLootFlights(dt);tickArenaAttacks(dt);
   if(toastTimer>0&&(toastTimer-=dt)<=0)$('toast').classList.remove('show');
   if(run.hudAt>.20){run.hudAt=0;updateHud();}
   const i=run.index;
   if(i===0){
    run.walked+=Math.hypot(hero.x-run.x,hero.y-run.y);
    run.x=hero.x;run.y=hero.y;
    if(run.walked>=1.8)setLesson(1);
   }else if(i===1){
    if(equipped&&!run.armorOffered){run.armorOffered=true;placeGear({kind:'armor',id:1,rank:0},2.1);renderLesson();}
    else if(equipped&&armor)setLesson(2);
   }else if(i===2){
    if(run.target.hp<run.target.max)setLesson(3);
   }else if(i===3){
    if(action?.skill&&action.fired)setLesson(4);
   }else if(i===4){
    if(action?.kind==='dive')setLesson(5);
   }else if(i===5){
    if(stats.pots===0&&stats.hp>57)setLesson(6);
   }else if(i===6){
    zone.r=cl(4.2-run.elapsed*1.7,1.55,4.2);
    const distance=distBR(hero,zone);
    if(distance>zone.r&&run.elapsed>.65)stats.hp=Math.max(25,stats.hp-dt*4.5);
    if(distance<1.45&&run.elapsed>.35)setLesson(7);
   }
  };
  const returnToLobby=lobby;
  lobby=function(){
   run=null;panel.hidden=true;document.body.classList.remove('in-training');
   returnToLobby();refreshOffer();
  };
  $('tutorialOffer')?.addEventListener('click',start);
  $('tutorialReplay')?.addEventListener('click',start);
  $('tutorialOpt')?.addEventListener('change',event=>{preference.offer=event.target.checked;if(preference.offer)preference.seen=false;save();refreshOffer();});
  window.addEventListener('emberland-language',renderLesson);
  refreshOffer();
 }
 document.addEventListener('DOMContentLoaded',install,{once:true});
})();
