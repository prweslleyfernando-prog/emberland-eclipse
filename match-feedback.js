(function(){
 'use strict';
 const E=EmberMatchEvents;
 const copy={
  ancestral:['Baú Ancestral','Ancestral Chest','Cofre Ancestral'],
  guardian:['Guardião do Eclipse','Eclipse Guardian','Guardián del Eclipse'],
  sanctuary:['Segure para restaurar vida','Hold to restore health','Mantén para recuperar salud'],
  open:['Segure para abrir o Baú Ancestral','Hold to open the Ancestral Chest','Mantén para abrir el Cofre Ancestral'],
  incoming:['Chega em','Arrives in','Llega en'],
  active:['Disponível','Active','Activo'],
  heal:['Vida restaurada','Health restored','Salud restaurada'],
  first:['Primeira eliminação','First elimination','Primera eliminación'],
  double:['Eliminação dupla','Double elimination','Eliminación doble'],
  triple:['Eliminação tripla','Triple elimination','Triple eliminación'],
  chain:['Eliminações em sequência','Eliminations in a row','Eliminaciones consecutivas'],
  ten:['Dez sobreviventes','Ten survivors left','Diez supervivientes'],
  five:['Cinco sobreviventes','Five survivors left','Cinco supervivientes'],
  duel:['Duelo final','Final duel','Duelo final'],
  duelTeams:['Confronto final de equipes','Final team showdown','Duelo final de equipos'],
  tenTeams:['Dez equipes restantes','Ten teams left','Diez equipos restantes'],
  fiveTeams:['Cinco equipes restantes','Five teams left','Cinco equipos restantes'],
  victory:['Vitória Royale','Victory Royale','Victoria Royale'],
  cathedral:['Catedral do Eclipse','Eclipse Cathedral','Catedral del Eclipse'],
  bastion:['Fortaleza das Cinzas','Ash Bastion','Fortaleza de las Cenizas'],
  bridge:['Ponte dos Condenados','Bridge of the Forsaken','Puente de los Condenados'],
  temple:['Templo do Sol Partido','Temple of the Broken Sun','Templo del Sol Partido'],
  cemetery:['Cemitério dos Reis','Kings’ Rest','Cementerio de los Reyes'],
  grove:['Bosque dos Esquecidos','Grove of the Forgotten','Bosque de los Olvidados']
 };
 function label(key){
  const lang=EmberI18n.lang||document.documentElement.lang;
  return copy[key]?.[lang?.startsWith('pt')?0:lang?.startsWith('es')?2:1]||key;
 }
 const banner=document.createElement('div'),eventLine=document.createElement('div');
 banner.className='match-bulletin';eventLine.className='match-objective';
 banner.hidden=eventLine.hidden=true;banner.setAttribute('role','status');eventLine.setAttribute('role','status');
 $('overlay').append(banner,eventLine);
 const css=document.createElement('style');
 css.textContent='.match-bulletin,.match-objective{position:fixed;left:50%;transform:translateX(-50%);text-align:center;pointer-events:none;z-index:12;max-width:74vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.match-bulletin{top:clamp(70px,16vh,130px);padding:5px 15px;border-block:1px solid #ae865a;background:#171b24eb;color:#ffdda4;font:700 clamp(17px,3.2vw,25px)/1.12 Barlow Condensed,system-ui;animation:emberBulletin .18s ease-out}.match-objective{top:clamp(44px,9vh,65px);border-left:2px solid #d8aa79;background:#191a23ed;color:#f3dfbf;padding:4px 8px;font:600 clamp(10px,1.65vw,12px)/1.15 Inter,system-ui}.match-objective[data-tone=guardian]{border-color:#ba97da}.match-critical #hpbar{outline:1px solid #f2946c}.match-critical #hp{color:#ffceb0}.match-bulletin[hidden],.match-objective[hidden]{display:none}@keyframes emberBulletin{from{opacity:0;translate:0 -4px}to{opacity:1;translate:0 0}}@media(prefers-reduced-motion:reduce){.match-bulletin{animation:none}}';
 document.head.append(css);
 let active=null,previous=null,lastKill=-Infinity,chain=0,first=false,won=false,timer=0,pending='',lastState='',low=false,lastSound=0;
 let duelAt=null,teamMatch=false;
 const slots={first:[294,392,494],double:[330,440,587],triple:[392,523,659],chain:[392,523,659,784],
  ten:[247,330],five:[220,311,370],duel:[110,147,196],victory:[262,392,523,784],
  guardian:[118,156,205],ancestral:[330,494,587],heal:[392,523,698]};
 function cue(name,gain=.048){
  const chord=slots[name];
  if(chord)for(let i=0;i<chord.length;i++)toneS(chord[i],chord[i]*.99,i? .25:.37,gain,i?'sine':'triangle',i*.07);
 }
 function speak(s){
  if(!banner.hidden){pending=s;return;}
  banner.textContent=s;banner.hidden=false;clearTimeout(timer);
  timer=setTimeout(()=>{banner.hidden=true;const queued=pending;pending='';if(queued)speak(queued);},1550);
 }
 function kill(time){
  chain=time-lastKill<=E.rules.streakWindow?chain+1:1;
  lastKill=time;
  if(!first){first=true;speak(label('first'));cue('first');return;}
  const key=chain===2?'double':chain===3?'triple':chain>3?'chain':null;
  if(key){speak(chain>3?chain+' · '+label(key):label(key));cue(key);}
 }
 function population(count,forPlayer,teams=false){
  teamMatch=teams;
  const before=previous;
  previous=count;
  let key=null;
  if(count===2&&(before===null||before>2))key='duel';
  else if(count>2&&count<=5&&before>5)key='five';
  else if(count>5&&count<=10&&before>10)key='ten';
  if(key==='duel')duelAt=performance.now();
  if(key&&forPlayer){speak(label(teams?key+'Teams':key));cue(key);}
 }
 function victory(){
  if(won)return;
  won=true;pending='';banner.hidden=true;speak(label('victory'));cue('victory',.061);
 }
 function event(e){
  if(e.status==='end'){
   if(active?.id===e.id)active=null;
   return;
  }
  active=e;
  if(e.status==='warning')cue(e.kind,.041);
 }
 function refresh(){
  const playing=phaseBR==='match'||phaseBR==='spectate';
  if(!playing){eventLine.hidden=true;document.body.classList.remove('match-critical');return;}
  const critical=phaseBR==='match'&&stats.hp>0&&stats.hp/stats.max<=.24;
  if(critical!==low){
   low=critical;document.body.classList.toggle('match-critical',critical);
   if(critical)toneS(83,64,.36,.070,'triangle');
  }
  eventLine.hidden=!active&&previous!==2;
  if(eventLine.hidden)return;
  const next=active&&previous!==2?(label(active.kind)+' · '+label(active.site)+' · '+(active.status==='warning'?
   label('incoming')+' '+Math.max(0,Math.ceil(active.at-matchTime))+'s':label('active'))):label(teamMatch?'duelTeams':'duel');
  if(next!==lastState){eventLine.textContent=next;eventLine.dataset.tone=previous===2?'guardian':active?.kind||'guardian';lastState=next;}
 }
 function markers(canvas){
  if(!active||!brPlaying24())return;
  const [x,y]=worldToMap(active.x,active.y,canvas),ctx=canvas.getContext('2d'),mini=canvas.id==='mini',r=mini?4:7;
  if(mini&&Math.hypot(x-canvas.width/2,y-canvas.height/2)>canvas.width/2-5)return;
  ctx.save();ctx.translate(x,y);ctx.fillStyle='#211c29';ctx.strokeStyle=active.kind==='guardian'?'#d8adf4':'#ffcf81';ctx.lineWidth=mini?1.4:2;
  ctx.beginPath();ctx.moveTo(0,-r);ctx.lineTo(r,0);ctx.lineTo(0,r);ctx.lineTo(-r,0);ctx.closePath();ctx.fill();ctx.stroke();
  if(!mini){
   ctx.font='600 11px Inter,system-ui';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#222031';ctx.fillStyle='#fff0d2';
   const str=label(active.kind)+' · '+(active.status==='warning'?Math.max(0,Math.ceil(active.at-matchTime))+'s':label('active'));
   ctx.strokeText(str,0,-12);ctx.fillText(str,0,-12);
  }
  ctx.restore();
 }
 function impact({family,style,amount,armor=false,crit=false,kind='hit'}){
  if(phaseBR!=='match'&&!brPlaying24())return;
  const now=performance.now();if(now-lastSound<72)return;lastSound=now;
  if(kind==='parry'||kind==='block'){
   toneS(kind==='parry'?1360:560,kind==='parry'?920:330,.17,.07,'triangle');
   noiseS(.08,.033,1750,720);return;
  }
  if(kind==='interrupt'||kind==='dodge'){
   noiseS(.095,.025,kind==='dodge'?760:1200,330);return;
  }
  if(armor){toneS(515,306,.11,.041,'triangle');}
  const band={sword:1320,great:420,axe:280,dual:1680,mace:510,bow:960,fire:240,arcane:1280,scythe:690}[family]||500;
  const heavy=['great','axe','mace'].includes(family)||style==='heavy'||amount>=27;
  noiseS(heavy?.16:.085,heavy?.062:.04,band,band*.33);
  if(heavy)toneS(111,58,.14,.063,'triangle');
  if(crit)toneS(1470,980,.15,.048);
 }
 function reset(){
  active=null;previous=null;lastKill=-Infinity;chain=0;first=false;won=false;duelAt=null;
  low=false;pending='';lastState='';lastSound=0;clearTimeout(timer);banner.hidden=eventLine.hidden=true;
  document.body.classList.remove('match-critical');
 }
 window.EmberMatchFeedback=Object.freeze({label,kill,population,victory,event,refresh,markers,impact,cue,reset,
  get active(){return active;},
  duelStrength:()=>duelAt===null||previous!==2?0:Math.min(1,(performance.now()-duelAt)/1700)
 });
})();
