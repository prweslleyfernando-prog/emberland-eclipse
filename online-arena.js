'use strict';

const S=require('./online-shared');
const C=require('./combat-balance');
const AI=require('./bot-ai');
const Identity=require('./identity-catalog');
const DATA=require('./online-arena-data.json');
Object.assign(DATA.weapons,C.weapons);
DATA.armor=C.armor;
DATA.profile.skins.push(...Identity.skins.map(s=>s.id));
DATA.rarityStep=C.rules.rarityStep;
const {HZ,STEP,clamp}=S;
const GEOMETRY=S.collider(DATA.walls,DATA.half);
const SANCTUARY=S.sanctuaryCollider();
const TRAINING_WEAPON=DATA.pool[0];
const NAMES=['Aldren','Vesper','Kael','Mira','Brann','Sylva','Dorian','Nyx','Rowan','Tarin','Ivara','Rurik','Elowen','Soren','Maelis','Corvin','Selene','Draven','Lyra','Thorne','Cassia','Varik','Noctis'];
const NEUTRAL={name:'Sobrevivente',skin:'base',trail:'none',dance:'victory'};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const living=a=>!a.dead;
const ticks=s=>Math.round(s*HZ);
const compact=n=>Math.round(n*1000)/1000;
const lootCell=(x,y)=>x+','+y;
const LOOT_CELL_SIZE=12;
const pick=(values,random)=>values[Math.floor(random()*values.length)];
const armorDef=C.defense;
const weaponValue=i=>i?C.weaponDamageUnits(i)/1000/basicCycle(DATA.weapons[i.id]):0;
const basicCycle=w=>w.moves?w.moves.reduce((sum,_,i)=>sum+S.basicTicks(w,i)[1],0)/w.moves.length:S.basicTicks(w,0)[1];
const nowLive=(a,room)=>a&&a.ghost<=room.tick;

function cleanProfile(profile={}){
  if(!profile||typeof profile!=='object')profile={};
  const safe=(key,choices,fallback)=>choices.includes(profile[key])?profile[key]:fallback;
  const name=C.nickname(profile.name);
  const skin=safe('skin',DATA.profile.skins,'base');
  return {
    name:name||NEUTRAL.name,skin,body:Identity.body(profile.body,skin),back:Identity.back(profile.back),
    trail:safe('trail',DATA.profile.trails,'none'), dance:safe('dance',DATA.profile.dances,'victory'),
    skinTone:safe('skinTone',DATA.profile.skinTone,'#c79d74'),
    hair:safe('hair',DATA.profile.hair,'#514033'), cloth:safe('cloth',DATA.profile.cloth,'#88785b')
  };
}

function actor(id,profile,bot=false){
  return {
    id,profile,bot,x:0,y:0,a:0,hp:C.rules.maxHealth,max:C.rules.maxHealth,mp:C.rules.maxMana,pots:0,nextPotion:0,weapon:null,armor:null,helmet:null,
    kills:0,rank:0,dead:false,ghost:0,slow:0,root:0,silence:0,evade:0,parry:0,fort:0,veil:0,
    cd:[0,0,0,0],combo:-1,comboAt:0,ack:0,lastSequence:0,lastRequest:0,action:null,
    input:{x:0,y:0},inputs:[],lastInput:0,hold:null,lastLootRequest:0,motion:null,
    emote:null,emoji:null,watch:null,nextEmoji:0,nextEmote:0,think:0
  };
}

class Arena {
  constructor({random=Math.random}={}){
    this.random=random;
    this.tick=0;this.players=new Map();this.mobs=[];
    this.weaponDamageUsed=new Set();this.loot=new Map();this.lootCells=new Map();this.lootVersion=0;this.nextLoot=1;
    this.attacks=[];this.nextAttack=1;this.nextAction=1;this.events=[];this.history=[];
    this.stage='waiting';this.geometry=SANCTUARY;this.winner=null;this.finishTick=0;
    this.center=[(random()-.5)*48,(random()-.5)*48];
    this.zone=S.zoneAt(DATA.zone,0,this.center);
  }

  join(id,profile){
    if(this.stage!=='waiting'||this.players.size>=S.ROOM_SIZE||this.players.has(id))return null;
    const p=actor(id,cleanProfile(profile));
    const occupied=new Set([...this.players.values()].map(other=>other.sanctuaryPlace));
    let place=0;
    while(occupied.has(place))place++;
    const angle=place*Math.PI/6;
    const radius=place<12?3.25:6.55;
    p.sanctuaryPlace=place;p.x=Math.sin(angle)*radius;p.y=Math.cos(angle)*radius;
    p.a=Math.atan2(-p.x,-p.y);
    p.weapon={kind:'weapon',id:TRAINING_WEAPON,rank:0};
    p.lastInput=this.tick;
    this.players.set(id,p);return p;
  }

  start({fillBots=true}={}){
    if(this.stage!=='waiting'||!this.players.size)return;
    this.soloPractice=!fillBots&&this.players.size===1;
    this.tick=0;this.geometry=GEOMETRY;this.attacks=[];this.nextAttack=1;this.events=[];this.history=[];
    this.zone=S.zoneAt(DATA.zone,0,this.center);
    for(const p of this.players.values()){
      const {lastSequence,lastRequest,lastLootRequest}=p;
      Object.assign(p,actor(p.id,p.profile),{lastSequence,lastRequest,lastLootRequest,ack:lastSequence,hop:0,roll:0,rollAt:0});
    }
    for(let i=0;fillBots&&this.players.size<S.ROOM_SIZE;i++){
      const p=actor('b'+i,cleanProfile({name:NAMES[i],skin:i%7===0?'obsidian':'base',trail:i%9===0?'eclipse':'none'}),true);
      this.players.set(p.id,p);
    }
    const points=DATA.spawns.slice();
    for(let i=points.length-1;i>0;i--){
      const j=Math.floor(this.random()*(i+1));[points[i],points[j]]=[points[j],points[i]];
    }
    const profiles=AI.roster([...this.players.values()].filter(p=>p.bot).length,'mixed',this.random);
    let i=0;
    for(const p of this.players.values()){
      [p.x,p.y]=points[i++];p.home=[p.x,p.y];p.ghost=ticks(5);
      p.a=Math.atan2(-p.x,-p.y);p.side=i%2?1:-1;
      if(p.bot){p.mind=AI.mind(profiles.pop(),0,this.random);}
    }
    for(const [x,y,type,template,site] of DATA.loot){
      let item={...template};
      if(item.kind==='weapon'){
        let id=pick(DATA.pool,this.random);
        if(id===DATA.great&&this.random()<.5)id=DATA.heavyAxe;
        item.id=id;
      }
      if(item.kind==='armor')item.id=Math.floor(this.random()*DATA.armor.length);
      const loot=this.addLoot(x,y,type,item,{site});
      if(loot.id%7===0){const d=GEOMETRY.path(x,y,1,0,1.4,.22);this.addLoot(x+d,y,'drop',C.helmetLoot(this.random));}
    }
    this.mobs=DATA.mobs.map(([x,y,kind,name,hp,level,elite,giant],i)=>(
      {id:'m'+i,x,y,a:0,home:[x,y],kind,name,hp,max:hp,level,elite,giant,dead:false,slow:0,root:0,nextBite:0}
    ));
    this.stage='match';
  }

  input(p,message){
    if(this.stage==='finished'||p.dead||!Number.isSafeInteger(message.seq)||message.seq<=p.lastSequence||
      typeof message.x!=='number'||typeof message.y!=='number'||!Number.isFinite(message.x)||!Number.isFinite(message.y))return;
    const [x,y]=S.direction(message.x,message.y);
    p.lastSequence=message.seq;
    if(p.inputs.length>=6)p.inputs.shift();
    p.inputs.push({seq:message.seq,x,y});
  }

  command(p,message){
    if(message.type==='watch'&&this.stage!=='waiting'){
      const q=this.players.get(message.id);
      if(p.dead&&q&&!q.dead){p.watch=q.id;p.spectating=true;}
      return;
    }
    if(this.stage==='finished'||p.dead)return;
    if(this.stage==='waiting'&&!['attack','dodge','emote'].includes(message.type))return;
    if(message.type==='attack'){
      const seq=message.seq;
      if(!Number.isSafeInteger(seq)||seq<=p.lastRequest)return;
      p.lastRequest=seq;
      if(!this.cast(p,message.slot,message,seq))this.emit('rejected',{actor:p.id,sequence:seq});
    }else if(message.type==='loot'){
      const {id,attempt,down}=message;
      if(!Number.isSafeInteger(id)||!Number.isSafeInteger(attempt)||attempt<1)return;
      if(down===false){
        if(p.hold?.id===id&&p.hold.attempt===attempt)p.hold=null;
        return;
      }
      if(down!==true||attempt<=p.lastLootRequest)return;
      p.lastLootRequest=attempt;
      if(!this.interact(p,this.loot.get(id),attempt))this.emit('lootRejected',{actor:p.id,id,attempt});
    }else if(message.type==='potion')this.potion(p);
    else if(message.type==='dodge'){
      if(!p.motion&&p.root<=this.tick&&(p.rollAt||0)<=this.tick){
        if(p.action&&!p.action.fired)p.action=null;
        p.rollAt=this.tick+ticks(1.15);
        this.motion(p,Math.sin(p.a),Math.cos(p.a),2.50,ticks(.50),.20);
        p.evade=this.tick+ticks(.21);p.roll=this.tick+ticks(.50);
      }
    }else if(message.type==='emote')this.emote(p,message.kind,message.id);
  }

  cast(p,slot,aim,sequence=0){
    if(p.dead||p.root>this.tick||!Number.isInteger(slot)||slot< -1||slot>3||p.motion&&slot!==3)return false;
    if(p.action&&slot!==3)return false;
    if(!Number.isFinite(aim.dx)||!Number.isFinite(aim.dy))return false;
    const wid=p.weapon?.id??DATA.bare,weapon=DATA.weapons[wid];
    const armorId=p.armor?.id;
    const skill=slot<0?null:slot===3?DATA.armor[armorId]?.skill:weapon.skills[slot];
    if(slot>=0&&(!skill||p.cd[slot]>this.tick||p.mp<skill.cost||p.silence>this.tick))return false;
    const range=skill?.range??weapon.range;
    let [dx,dy]=S.direction(aim.dx,aim.dy,1);
    const length=Math.hypot(dx,dy);
    if(length>.01){dx/=length;dy/=length;}
    else{dx=Math.sin(p.a);dy=Math.cos(p.a);}
    let tx=p.x+dx*range,ty=p.y+dy*range;
    if(skill?.mode==='ground'){
      if(!Number.isFinite(aim.tx)||!Number.isFinite(aim.ty)||Math.abs(aim.tx)>=DATA.half||Math.abs(aim.ty)>=DATA.half)return false;
      const gx=aim.tx-p.x,gy=aim.ty-p.y,d=Math.hypot(gx,gy);
      if(d>range+.85)return false;
      const limit=d>range?range/d:1;tx=p.x+gx*limit;ty=p.y+gy*limit;
      if(d>.02){dx=gx/d;dy=gy/d;}
    }
    if(['blink','arcaneTeleport','agileDash'].includes(skill?.style)){
      if(skill.mode!=='ground'&&Number.isFinite(aim.tx)&&Number.isFinite(aim.ty)){
        const actual=Math.min(range,distance(p,{x:aim.tx,y:aim.ty}));
        tx=p.x+dx*actual;ty=p.y+dy*actual;
      }
      if(!this.geometry.can(tx,ty,.27))return false;
    }
    if(slot===3){p.motion=null;p.hop=0;}
    if(skill){p.cd[slot]=this.tick+ticks(skill.cd);p.mp-=skill.cost;}
    else{
      p.combo=this.tick<=p.comboAt?(p.combo+1)%(weapon.moves?.length??1):0;
    }
    const [wind,duration]=skill?S.castTicks(skill):S.basicTicks(weapon,p.combo);
    if(!skill)p.comboAt=this.tick+duration+ticks(.65);
    const angle=Math.atan2(dx,dy);
    p.a=angle;p.veil=0;p.emote=null;
    if(p.hold?.attempt)this.emit('lootRejected',{actor:p.id,id:p.hold.id,attempt:p.hold.attempt});
    p.hold=null;
    p.action={
      id:this.nextAction++,slot,wid,armorId,sequence,skill,index:p.combo,start:this.tick,fire:this.tick+wind,end:this.tick+duration,
      angle,dx,dy,tx,ty,speed:skill?(['stream','meteorRain'].includes(skill.shape)?0:.45):weapon.shot?.[0]==='longArrow'?.55:.56,
      stream:skill?.shape==='stream',moveAfter:skill?.moveAfter,powerScale:C.power(wid,p.weapon?.rank,1),fired:false,
      rewind:Number.isInteger(aim.viewTick)?clamp(this.tick-aim.viewTick,0,S.BUFFER_TICKS+1):0
    };
    return true;
  }

  emit(type,event){
    this.events.push({type,tick:this.tick,...event});
  }

  emote(p,kind,id){
    if(kind==='dance'&&DATA.profile.dances.includes(id)&&!p.action&&!p.motion&&p.nextEmote<=this.tick){
      p.emote={id,start:this.tick,end:this.tick+ticks(4)};p.nextEmote=this.tick+ticks(1.2);
    }else if(kind==='emoji'&&DATA.profile.emojis.includes(id)&&p.nextEmoji<=this.tick){
      p.emoji={id,start:this.tick,end:this.tick+ticks(2.4)};p.nextEmoji=this.tick+ticks(p.bot?7:1.5);
    }
  }

  motion(p,dx,dy,d,duration,arc=0){
    d=this.geometry.path(p.x,p.y,dx,dy,d,.23);
    p.motion={x:p.x,y:p.y,dx,dy,d,start:this.tick,duration,arc};
  }

  queue(e){
    if(this.attacks.length<190)this.attacks.push({id:this.nextAttack++,start:this.tick,at:this.tick,...e});
  }

  release(p,a){
    a.fired=true;a.speed=a.skill?.shape==='stream'?0:.68;
    const weapon=DATA.weapons[a.wid],s=a.skill;
    const tint=s?.tint||weapon.color,style=s?.style||weapon.shot?.[0]||'basic';
    const power=s?s.power*a.powerScale:C.weaponDamageUnits(p.weapon,a.wid)/1000*(weapon.moves?.[a.index]?.[3]||1);
    if(!s&&!weapon.shot){
      const advance=this.geometry.path(p.x,p.y,a.dx,a.dy,weapon.heavy?.21:.14,.23);
      S.slide(p,a.dx*advance,a.dy*advance,this.geometry);
    }
    const cast={healing:s?.leechCap??Infinity,triggered:false};
    if(s?.shape==='parry'){
      cast.until=this.tick+ticks(.60);cast.angle=a.angle;p.counterGuard=a.counter=cast;
    }
    for(const plan of S.attackPackets(weapon,s,a,p,this.geometry,DATA.colors)){
      const {delay,lifetime,...packet}=plan;
      this.queue({...packet,owner:p.id,wid:a.wid,actionId:a.id,sequence:a.sequence,at:this.tick+ticks(delay),
        power,pull:s?.pull,freeze:s?.freeze,silence:s?.silence,leech:s?.leech,execute:s?.execute,
        breach:s?.breach,slow:s?.slow,push:s?.push,cast,
        ...(packet.type==='shot'?{seen:new Set()}:{}),
        ...(lifetime?{expires:this.tick+ticks(lifetime)}:{}),
        rewind:!s&&packet.type==='cone'?a.rewind:0});
    }
    const range=s?.range;
    switch(s?.shape||s?.style){
      case 'arcaneTeleport':
      case 'blink':
        if(this.geometry.can(a.tx,a.ty,.27)){
          this.emit('blink',{actor:p.id,actionId:a.id,sequence:a.sequence,x:p.x,y:p.y,tx:a.tx,ty:a.ty,tint});
          p.x=a.tx;p.y=a.ty;p.teleport=this.tick;
          if(s.style==='arcaneTeleport')p.evade=this.tick+ticks(.22);
        }
        break;
      case 'agileDash':this.motion(p,a.dx,a.dy,Math.hypot(a.tx-p.x,a.ty-p.y),ticks(.22),.04);p.evade=this.tick+ticks(.40);break;
      case 'fortify':p.fort=this.tick+ticks(C.rules.fortSeconds);break;
      case 'thrust':{
        const path=this.geometry.path(p.x,p.y,a.dx,a.dy,range,.23);
        this.motion(p,a.dx,a.dy,path,ticks(.20),.06);
        break;
      }
      case 'leap':{
        const d=Math.hypot(a.tx-p.x,a.ty-p.y);
        const [dx,dy]=d>.01?[(a.tx-p.x)/d,(a.ty-p.y)/d]:[a.dx,a.dy];
        this.motion(p,dx,dy,d,ticks(.37),.94);
        break;
      }
      case 'stepSweep':
      case 'shadowStep':this.motion(p,a.dx,a.dy,Math.min(range,distance(p,{x:a.tx,y:a.ty})),ticks(.22),.04);break;
      case 'rollingSpin':this.motion(p,a.dx,a.dy,range,ticks(.34),.18);break;
      case 'parry':p.parry=this.tick+ticks(.6);break;
      case 'veil':p.veil=this.tick+ticks(3);break;
      case 'backtrap':this.motion(p,-a.dx,-a.dy,range,ticks(.32),.73);break;
    }
    this.emit('attack',{actor:p.id,actionId:a.id,sequence:a.sequence,style,wid:a.wid,slot:a.slot,x:p.x,y:p.y});
  }

  damage(target,n,source,style,wid){
    if(this.stage==='waiting'||target.dead||n<=0)return 0;
    const storm=style==='eclipse';
    const p=this.players.has(target.id);
    if(!storm&&p&&(!nowLive(target,this)||target.evade>this.tick))return 0;
    if(!storm&&p){
      const guard=S.guardDamage(target,source,target.action,this.tick);
      if(guard<1)this.combatFeedback(target,guard===0?'parry':'block',source);
      n*=guard;
      if(!n)return 0;
      n*=C.mitigation(target.armor,target.weapon?.id,target.fort>this.tick,target.breach>this.tick,target.helmet);
    }
    const took=Math.min(target.hp,n);
    target.hp=Math.max(0,target.hp-n);target.slow=Math.max(target.slow||0,this.tick+ticks(1.2));target.veil=0;
    if(!storm)this.emit('hit',{actor:target.id,source:source?.id,x:target.x,y:target.y,style,amount:compact(took)});
    if(target.hp<=0)this.eliminate(target,source,style,wid);
    return took;
  }

  eliminate(target,source,style,wid){
    if(target.dead)return;
    target.dead=true;target.action=null;target.motion=null;target.hold=null;
    if(this.players.has(target.id)){
      target.rank=1+Array.from(this.players.values()).filter(living).length;
      target.watch=source&&this.players.has(source.id)&&living(source)?source.id:null;
      if(target.weapon)this.addLoot(target.x,target.y,'drop',target.weapon);
      if(target.armor)this.addLoot(target.x+.40,target.y,'drop',target.armor);
      if(target.helmet)this.addLoot(target.x-.40,target.y,'drop',target.helmet);
      if(source&&this.players.has(source.id)){source.kills++;if(source.bot)this.emote(source,'emoji',pick(['gg','skull'],this.random));}
      this.emit('elimination',{actor:target.id,source:source?.id,sourceName:style==='eclipse'?'Eclipse':source?.profile?.name||source?.name,targetName:target.profile.name,cause:style,family:C.weapons[wid]?.family,rank:target.rank});
    }else if(this.random()<.50){
      this.addLoot(target.x,target.y,'drop',{kind:'weapon',id:pick(DATA.pool,this.random),rank:target.giant?3:0});
    }
  }

  combatFeedback(target,kind,source,amount){
    this.emit('combatFeedback',{actor:target.id,source:source?.id,x:target.x,y:target.y,kind,amount});
  }

  hit(attack,target){
    if(this.stage==='waiting'){
      this.emit('practiceHit',{actor:target.id,x:target.x,y:target.y,tint:attack.tint});
      return;
    }
    const owner=this.players.get(attack.owner);
    const power=attack.power*(attack.execute&&target.hp/target.max<.30?attack.execute:1);
    const dealt=this.damage(target,power,owner,attack.style,attack.wid);
    if(!dealt)return;
    const heal=S.healFromHit(attack,dealt);
    if(heal&&owner&&!owner.dead){
      const before=owner.hp;
      owner.hp=Math.min(owner.max,owner.hp+heal);
      if(owner.hp>before)this.combatFeedback(owner,'leech',owner,owner.hp-before);
    }
    if(target.dead)return;
    if(attack.breach){target.breach=this.tick+ticks(attack.breach);this.combatFeedback(target,'breach',owner);}
    if(attack.slow){target.slow=Math.max(target.slow||0,this.tick+ticks(attack.slow));this.combatFeedback(target,'slow',owner);}
    if(!(attack.freeze||attack.silence||attack.pull||attack.push)||target.controlUntil>this.tick)return;
    target.controlUntil=this.tick+ticks(S.controlGrace);
    if(attack.freeze){this.combatFeedback(target,'root',owner);target.root=Math.max(target.root,this.tick+ticks(attack.freeze));target.motion=null;target.hop=0;}
    if(attack.silence){
      this.combatFeedback(target,'silence',owner);
      target.silence=this.tick+ticks(attack.silence);
      if(target.action?.skill&&!target.action.fired)target.action=null;
    }
    if(attack.push&&owner){
      const d=distance(owner,target);
      if(d>.01)S.slide(target,(target.x-owner.x)/d*attack.push,(target.y-owner.y)/d*attack.push,this.geometry);
    }
    if(attack.pull&&owner){
      const d=distance(owner,target),advance=Math.min(attack.pull,Math.max(0,d-1.1));
      if(advance>0){
        S.slide(target,(owner.x-target.x)/d*advance,(owner.y-target.y)/d*advance,this.geometry);
        this.emit('pull',{actor:target.id,x:target.x,y:target.y,tx:owner.x,ty:owner.y});
      }
    }
  }

  candidates(owner){
    return [...this.players.values(),...this.mobs].filter(a=>a.id!==owner&&!a.dead&&(a.ghost===undefined||nowLive(a,this)));
  }

  spatial(e,p){
    const dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy),extra=p.giant?.37:0;
    if(e.type==='area'||e.type==='trap'){
      if(d>e.radius+extra)return false;
      return !e.follow&&!this.players.get(e.owner)?.bot||d<.01||this.geometry.path(e.x,e.y,dx/d,dy/d,d,.075)>=d;
    }
    if(d>e.range+extra)return false;
    if(d<.01)return true;
    const sx=Math.sin(e.angle),sy=Math.cos(e.angle),along=dx*sx+dy*sy;
    const inside=e.type==='cone'?along>=d*Math.cos(e.arc):along>=0&&Math.abs(dx*sy-dy*sx)<=e.radius+extra;
    return inside&&this.geometry.path(e.x,e.y,dx/d,dy/d,d,.075)>=d;
  }

  projectile(e,candidates){
    const stride=Math.min(e.distance,e.speed*STEP);
    const d=this.geometry.path(e.x,e.y,e.dx,e.dy,stride,.075),blocked=d<stride-.001;
    const closest=[];
    for(const target of candidates){
      if(e.seen.has(target.id)||target.evade>this.tick)continue;
      const vx=target.x-e.x,vy=target.y-e.y,along=vx*e.dx+vy*e.dy;
      const radius=e.radius+(target.giant?.34:0),off=vx*e.dy-vy*e.dx,rest=radius**2-off**2;
      if(rest<0)continue;
      const delta=Math.sqrt(rest),entry=Math.max(0,along-delta);
      if(along+delta>=0&&entry<=d&&(!blocked||along<=d))closest.push({target,entry});
    }
    closest.sort((a,b)=>a.entry-b.entry);
    for(const {target,entry} of closest){
      e.seen.add(target.id);this.hit(e,target);
      this.emit('impact',{actor:e.owner,wid:e.wid,actionId:e.actionId,sequence:e.sequence,index:e.index,
        x:e.x+e.dx*entry,y:e.y+e.dy*entry,r:e.radius,shape:'shot',angle:e.angle,style:e.style,tint:e.tint});
      if(!e.pierce){
        this.emit('shotEnd',{actor:e.owner,actionId:e.actionId,sequence:e.sequence,index:e.index,
          x:e.x+e.dx*entry,y:e.y+e.dy*entry});
        return false;
      }
    }
    e.x+=e.dx*d;e.y+=e.dy*d;e.distance-=d;
    const active=!blocked&&e.distance>.001;
    if(!active)this.emit('shotEnd',{actor:e.owner,actionId:e.actionId,sequence:e.sequence,index:e.index,x:e.x,y:e.y});
    return active;
  }

  updateAttacks(){
    for(const e of this.attacks){
      const owner=this.players.get(e.owner);
      if(e.follow&&owner){e.x=owner.x;e.y=owner.y;}
    }
    this.attacks=this.attacks.filter(e=>{
      if(e.type!=='shot'&&e.at>this.tick)return true;
      if(e.style==='parry'&&(!e.cast.triggered||this.players.get(e.owner)?.dead))return false;
      const candidates=this.candidates(e.owner);
      if(e.type==='shot')return this.projectile(e,candidates);
      if(e.type==='trap'&&e.expires<=this.tick)return false;
      const positions=e.rewind?this.history.find(h=>h.tick===this.tick-e.rewind)?.positions:null;
      let hit=false;
      for(const p of candidates){
        if(!this.spatial(e,positions?.get(p.id)||p))continue;
        this.hit(e,p);hit=true;
      }
      if(e.type==='trap'&&!hit)return true;
      this.emit('impact',{actor:e.owner,wid:e.wid,actionId:e.actionId,sequence:e.sequence,index:e.index,
        x:e.x,y:e.y,r:e.range||e.radius,shape:e.type,angle:e.angle,arc:e.arc,cross:e.cross,
        radius:e.radius,tint:e.tint,style:e.style});
      return false;
    });
  }

  addLoot(x,y,type,item,extra={}){
    const cache={id:this.nextLoot++,x,y,type,item:{...C.rollHelmet(C.rollWeapon(item,this.weaponDamageUsed,this.random),this.random)},...extra};
    this.loot.set(cache.id,cache);
    const key=lootCell(Math.floor(x/LOOT_CELL_SIZE),Math.floor(y/LOOT_CELL_SIZE));
    if(!this.lootCells.has(key))this.lootCells.set(key,new Set());
    this.lootCells.get(key).add(cache);
    this.lootVersion++;
    return cache;
  }

  removeLoot(cache){
    if(!this.loot.delete(cache.id))return;
    const key=lootCell(Math.floor(cache.x/LOOT_CELL_SIZE),Math.floor(cache.y/LOOT_CELL_SIZE));
    const bucket=this.lootCells.get(key);
    if(bucket){
      bucket.delete(cache);
      if(!bucket.size)this.lootCells.delete(key);
    }
    this.lootVersion++;
  }

  nearLoot({x,y},radius){
    const found=[];
    for(let i=Math.floor((x-radius)/LOOT_CELL_SIZE);i<=Math.floor((x+radius)/LOOT_CELL_SIZE);i++){
      for(let j=Math.floor((y-radius)/LOOT_CELL_SIZE);j<=Math.floor((y+radius)/LOOT_CELL_SIZE);j++){
        for(const cache of this.lootCells.get(lootCell(i,j))||[]){
          if(this.loot.has(cache.id)&&!cache.used&&!(cache.land>this.tick)&&
            (cache.x-x)**2+(cache.y-y)**2<=radius*radius)found.push(cache);
        }
      }
    }
    // Preserve the original insertion order, including ties in bot scores.
    return found.sort((a,b)=>a.id-b.id);
  }

  interact(p,c,attempt=0){
    if(!c||c.used||c.land>this.tick||distance(c,p)>2.30||p.action||p.motion||p.root>this.tick)return false;
    if(c.type!=='chest')return this.collect(p,c,false,attempt);
    if(p.hold?.id!==c.id||p.hold.attempt!==attempt)p.hold={id:c.id,start:this.tick,attempt};
    return true;
  }

  collect(p,c,automatic,attempt=0){
    if(c.type==='chest'||c.used||!this.loot.has(c.id)||c.land>this.tick)return false;
    const item=c.item;
    if(item.kind==='weapon'||item.kind==='armor'||item.kind==='helmet'){
      const old=p[item.kind];
      if(automatic&&old||p.action||p.motion)return;
      if(p.bot&&old&&(item.kind==='weapon'?weaponValue(item)<=weaponValue(old):item.kind==='helmet'?C.helmetDefense(item)<=C.helmetDefense(old):armorDef(item)<=armorDef(old)))return;
      if(old)this.addLoot(p.x+.48,p.y,'drop',old,{land:this.tick+ticks(.25)});
      p[item.kind]={...item};if(item.kind!=='helmet')p.combo=-1;
    }else if(item.kind==='potion'){
      if(p.pots>=(p.bot?2:6))return;p.pots++;
    }
    c.used=this.tick||1;this.removeLoot(c);
    this.emit('collect',{actor:p.id,id:c.id,attempt,item});
    return true;
  }

  dropHelmet(p){
    if(this.stage!=='match'||p.dead||!p.helmet||p.action||p.motion)return false;
    const offset=this.geometry.path(p.x,p.y,1,0,.72,.22);
    this.addLoot(p.x+offset,p.y,'drop',p.helmet,{land:this.tick+ticks(.8)});
    p.helmet=null;
    return true;
  }

  open(p,c){
    if(c.used)return;
    const attempt=p.hold?.attempt||0;
    c.used=this.tick;this.lootVersion++;p.hold=null;
    const phase=this.random()*Math.PI*2;
    const content=[c.item,{kind:'fragment',rank:0,amount:6+4*c.item.rank},{kind:'potion',rank:0}];
    if(this.random()<.30)content.push(C.helmetLoot(this.random));
    content.forEach((item,i)=>{
      const angle=phase+i*Math.PI*2/3,dx=Math.cos(angle),dy=Math.sin(angle);
      const d=GEOMETRY.path(c.x,c.y,dx,dy,1.25+i*.36,.14);
      this.addLoot(c.x+dx*d,c.y+dy*d,'drop',item,{origin:[c.x,c.y],flightStart:this.tick,land:this.tick+ticks(.56+d*.045)});
    });
    this.emit('chest',{actor:p.id,x:c.x,y:c.y,id:c.id,attempt});
    if(p.bot&&c.item.rank>=2)this.emote(p,'emoji',c.item.rank===4?'crown':'fire');
  }

  updateLoot(p){
    if(p.hold){
      const c=this.loot.get(p.hold.id);
      if(!c||c.used||distance(c,p)>2.30||p.action||p.motion||p.root>this.tick){
        if(p.hold.attempt)this.emit('lootRejected',{actor:p.id,id:p.hold.id,attempt:p.hold.attempt});
        p.hold=null;
      }
      else if(this.tick-p.hold.start>=ticks(.8))this.open(p,c);
    }
    for(const c of this.nearLoot(p,.76))if(c.type==='drop')this.collect(p,c,true);
  }

  potion(p){
    if(!p.pots||p.hp>=p.max||p.dead||p.nextPotion>this.tick)return;
    p.nextPotion=this.tick+ticks(C.rules.potionSeconds);
    p.pots--;p.hp=Math.min(p.max,p.hp+C.rules.heal);this.emit('potion',{actor:p.id,x:p.x,y:p.y});
  }

  steerBot(p,dx,dy){
    const [x,y]=S.direction(dx,dy),position=p.detour&&p.detour.end>this.tick?p.detour:{x,y};
    p.input.x=S.lerp(p.input.x,position.x,.48);p.input.y=S.lerp(p.input.y,position.y,.48);
    if(Math.hypot(x,y)<.03)p.stuck=0;
    return position;
  }

  botStep(p){
    const m=p.mind, random=this.random, now=this.tick/HZ;
    const clear=(point,d=distance(p,point))=>d<.10||this.geometry.path(p.x,p.y,(point.x-p.x)/d,(point.y-p.y)/d,d,.075)>=d;
    const scanned=now>=m.nextScan&&AI.observe(m,p,now,visit=>{
      for(const other of this.players.values())visit(other);
      for(const mob of this.mobs)if(mob.prey===p)visit(mob);
    },(other,d)=>!other.dead&&!(other.ghost>this.tick)&&(!(other.veil>this.tick)||d<2.4)&&clear(other,d),
    other=>other.hp/other.max,random);
    if(scanned){
      const threat=this.attacks.find(e=>e.owner!==p.id&&e.type==='area'&&distance(e,p)<e.radius+.66&&clear(e));
      AI.notice(m,threat,now,random);
    }
    if(now>=m.nextLoot&&(!m.seen||!p.weapon||m.personality.loot>0)){
      m.nextLoot=now+.78+random()*.65;
      let best=Infinity;m.loot=null;
      for(const c of this.nearLoot(p,23)){
        const d=distance(c,p);
        if(distance(c,this.zone)>this.zone.r)continue;
        const i=c.item;
        const better=i.kind==='weapon'&&weaponValue(i)>weaponValue(p.weapon)||
          i.kind==='armor'&&armorDef(i)>armorDef(p.armor)||i.kind==='helmet'&&C.helmetDefense(i)>C.helmetDefense(p.helmet)||i.kind==='potion'&&p.pots<2;
        const score=AI.lootScore(m,p,c,d,better);
        if(score<best&&clear(c,d)){best=score;m.loot=c;}
      }
    }
    const target=now>=m.reactAt?m.seen:null, retreat=AI.retreat(m,p,now,random);
    const h=m.hazard;
    const hazard=h&&h.at<=now&&h.dodge&&this.attacks.includes(h.packet)&&distance(h,p)<h.radius+.66?h:null;
    const escape=hazard||retreat;
    if(now>=45&&AI.returnToZone(m,p,this.zone))
      return this.steerBot(p,this.zone.x-p.x,this.zone.y-p.y);
    if(!p.action&&!p.motion&&now>=m.safeAt&&p.hp<.58*p.max&&!target)this.potion(p);
    if(escape){
      let dx=p.x-escape.x,dy=p.y-escape.y;
      if(Math.hypot(dx,dy)<.05){dx=-Math.sin(p.a);dy=-Math.cos(p.a);}
      if(p.armor&&(!hazard||!h.attempted)&&AI.defense(m,!hazard,now,random)){
        if(hazard)h.attempted=true;
        const angle=Math.atan2(dx,dy)+(random()-.5)*m.tier.error*.7;
        const range=DATA.armor[p.armor.id].skill.range;
        const x=Math.sin(angle),y=Math.cos(angle);
        this.cast(p,3,{dx:x,dy:y,tx:p.x+x*range,ty:p.y+y*range});
      }
      if(!p.escape)p.escape={x:p.x,y:p.y};
      return this.steerBot(p,dx,dy);
    }
    if(p.escape){
      if(distance(p,p.escape)>3&&p.hp<p.max*.55&&random()<.4)this.emote(p,'emoji','laugh');
      p.escape=null;
    }
    const goal=m.loot&&!m.loot.used?m.loot:null;
    if(AI.contests(m,p,goal,now)){
      this.interact(p,goal);
      return this.steerBot(p,0,0);
    }
    if(target){
      const w=DATA.weapons[p.weapon?.id??DATA.bare],d=distance(p,target);
      if(!p.action&&!p.motion&&now>=m.nextAttack){
        const slot=p.silence>this.tick?-1:AI.chooseSkill(m,p,w.skills,d,p.mp,p.cd,this.tick,random);
        const skill=w.skills[slot];
        if((skill||d<w.range+.12)&&clear(target,d)){
          const [tx,ty]=AI.aim(m,p,target,skill?.range||w.range,skill||w.shot?1:.85,random);
          if((skill?.mode!=='ground'||clear({x:tx,y:ty}))&&this.cast(p,slot,{dx:tx-p.x,dy:ty-p.y,tx,ty}))
            AI.recover(m,p.action.end/HZ,slot<0,p.comboAt/HZ,random);
          else m.nextAttack=now+.22;
        }else m.nextAttack=now+.19+random()*.26;
      }
      return this.steerBot(p,...AI.movement(m,w,target.x-p.x,target.y-p.y,now,random));
    }
    if(m.memory&&!m.seen)return this.steerBot(p,m.memory.x-p.x,m.memory.y-p.y);
    if(goal){
      if(distance(p,goal)<1.75){this.interact(p,goal);return this.steerBot(p,0,0);}
      return this.steerBot(p,goal.x-p.x,goal.y-p.y);
    }
    if(!p.roam||this.tick>=p.roam.until||distance(p,p.roam)<1){
      const a=random()*Math.PI*2,d=12+random()*20;
      const anchor=now>=45&&distance(p,this.zone)>this.zone.r*.75?this.zone:p;
      p.roam={x:clamp(anchor.x+Math.sin(a)*d,-104,104),y:clamp(anchor.y+Math.cos(a)*d,-104,104),until:this.tick+ticks(5+random()*4)};
    }
    return this.steerBot(p,p.roam.x-p.x,p.roam.y-p.y);
  }

  updatePlayer(p,practice=false){
    if(p.dead)return;
    p.mp=Math.min(C.rules.maxMana,p.mp+STEP*C.rules.manaRegen);
    if(p.bot)this.botStep(p);
    else{
      const input=p.inputs.pop();
      if(input){
        p.inputs.length=0;
        p.input=input;p.ack=input.seq;p.lastInput=this.tick;
      }
      if(this.tick-p.lastInput>10)p.input={x:0,y:0};
    }
    const x=p.x,y=p.y;
    S.walk(p,p.input,this.geometry,this.tick);
    const d=Math.hypot(p.x-x,p.y-y);
    if(d>.012&&p.emote)p.emote=null;
    if(p.bot&&Math.hypot(p.input.x,p.input.y)>.4&&!p.motion&&p.root<=this.tick){
      p.stuck=d<.035?(p.stuck||0)+1:0;
      if(p.stuck>=7){
        const a=Math.atan2(p.input.x,p.input.y);
        const options=[1.4,-1.4,2.1,-2.1].map(offset=>{
          const x=Math.sin(a+offset),y=Math.cos(a+offset);
          return {x,y,run:GEOMETRY.path(p.x,p.y,x,y,1.5,.22)};
        }).sort((u,v)=>v.run-u.run);
        p.detour={...options[0],end:this.tick+16};p.stuck=0;
      }
    }
    if(p.action&&!p.action.fired&&this.tick>=p.action.fire&&p.root<=this.tick)this.release(p,p.action);
    if(p.action&&this.tick>=p.action.end)p.action=null;
    if(practice)return;
    this.updateLoot(p);
    if(this.tick>=ticks(45)&&distance(p,this.zone)>this.zone.r)this.damage(p,STEP*(3+this.tick/HZ/90),null,'eclipse');
  }

  updateMob(m){
    if(m.dead)return;
    const [x,y]=m.home,home={x,y},radius=m.giant?9.5:m.kind==='Lobo glacial'?8:6.7;
    if(m.prey&&(m.prey.dead||m.prey.veil>this.tick&&distance(m.prey,m)>2||distance(m.prey,m)>radius+3||
      distance(m.prey,home)>18)){m.prey=null;m.returning=true;m.bite=null;}
    if(m.returning){
      m.hp=Math.min(m.max,m.hp+m.max*.19*STEP);
      if(distance(m,home)<.35)m.returning=false;
      else if(m.root<=this.tick)this.moveMob(m,home,3.4);
      return;
    }
    if(!m.prey&&this.tick>=(m.think||0)){
      m.think=this.tick+5;
      m.prey=[...this.players.values()].reduce((best,p)=>!p.dead&&p.veil<=this.tick&&
        distance(p,m)<(best?distance(best,m):radius)&&distance(p,home)<18?p:best,null);
    }
    if(!m.prey)return;
    if(m.bite){
      if(this.tick<m.bite.at)return;
      const cone={type:'cone',x:m.x,y:m.y,angle:m.bite.angle,arc:.75,range:m.giant?2.4:1.88};
      if(m.root<=this.tick)for(const p of this.players.values())if(!p.dead&&this.spatial(cone,p))this.damage(p,m.giant?22:6+m.level,m,'basic');
      m.bite=null;m.nextBite=this.tick+ticks(1.17);
    }else if(distance(m,m.prey)>1.38){if(m.root<=this.tick)this.moveMob(m,m.prey,4.15);}
    else if(this.tick>=m.nextBite&&m.root<=this.tick){
      m.a=Math.atan2(m.prey.x-m.x,m.prey.y-m.y);m.bite={angle:m.a,at:this.tick+ticks(.23)};
    }
  }

  moveMob(m,target,speed){
    const dx=target.x-m.x,dy=target.y-m.y,d=Math.hypot(dx,dy)||1,k=Math.min(1,STEP*speed/d);
    m.a=Math.atan2(dx,dy);S.slide(m,dx*k,dy*k,GEOMETRY,m.giant?.35:.22);
  }

  stepWarmup(){
    this.tick++;
    for(const p of this.players.values())this.updatePlayer(p,true);
    this.updateAttacks();
  }

  step(){
    if(this.stage!=='match')return;
    this.tick++;
    this.zone=S.zoneAt(DATA.zone,this.tick,this.center);
    this.history.push({tick:this.tick,positions:new Map([...this.players.values()].map(p=>[p.id,{x:p.x,y:p.y,giant:false}]))});
    if(this.history.length>8)this.history.shift();
    for(const p of this.players.values())this.updatePlayer(p);
    for(const m of this.mobs)this.updateMob(m);
    this.updateAttacks();
    if(this.tick===ticks(220)){
      const [x,y]=DATA.spawns.find(([x,y])=>GEOMETRY.can(x,y,.4)&&Math.hypot(x-this.zone.x,y-this.zone.y)<this.zone.r*.9)||[0,12];
      this.mobs.push({id:'boss',x,y,a:0,home:[x,y],kind:'Guardião',name:'Colosso do Eclipse',hp:320,max:320,
        elite:true,giant:true,dead:false,level:6,slow:0,root:0,nextBite:0});
      this.emit('boss',{x,y});
    }
    const alive=[...this.players.values()].filter(living);
    if(!alive.length||alive.length===1&&!this.soloPractice){
      this.stage='finished';this.winner=alive[0]?.id||null;this.finishTick=this.tick;
      const winner=alive[0];
      if(winner){winner.rank=1;winner.emote={id:winner.profile.dance,start:this.tick,end:this.tick+ticks(8)};}
      this.emit('finished',{winner:this.winner});
    }
    for(const p of this.players.values()){
      if(p.dead&&(!p.watch||this.players.get(p.watch)?.dead))p.watch=alive[0]?.id||null;
    }
    for(const c of this.loot.values()){
      if(c.used&&this.tick-c.used>ticks(4))this.removeLoot(c);
    }
  }

  disconnect(p){
    if(this.stage==='waiting'){this.players.delete(p.id);this.attacks=this.attacks.filter(a=>a.owner!==p.id);return;}
    if(this.stage==='match'&&!p.dead){p.hp=0;this.eliminate(p,null,'disconnect');}
    p.watch=null;p.spectating=false;p.inputs.length=0;
  }

  snapshot(includeLoot){
    const players=[...this.players.values()];
    const viewers=new Map();
    for(const a of players)if(a.spectating&&a.watch)viewers.set(a.watch,(viewers.get(a.watch)||0)+1);
    return {
      type:'state',tick:this.tick,stage:this.stage,zone:this.zone,winner:this.winner,events:this.events,
      players:players.map(p=>({
        id:p.id,x:compact(p.x),y:compact(p.y),a:compact(p.a),hp:compact(p.hp),mp:compact(p.mp),pots:p.pots,
        dead:p.dead,rank:p.rank,kills:p.kills,ack:p.ack,w:p.weapon,r:p.armor,h:p.helmet,slow:p.slow,root:p.root,silence:p.silence,
        parry:p.parry,fort:p.fort,breach:p.breach||0,veil:p.veil,evade:p.evade,roll:p.roll||0,hop:p.hop||0,cd:p.cd,hold:p.hold,
        motion:p.motion,teleport:p.teleport||0,emote:p.emote,emoji:p.emoji,watch:p.watch,viewers:viewers.get(p.id)||0,
        ac:p.action?{
          id:p.action.id,stream:p.action.stream,slot:p.action.slot,wid:p.action.wid,armorId:p.action.armorId,sequence:p.action.sequence,index:p.action.index,
          start:p.action.start,fire:p.action.fire,end:p.action.end,angle:p.action.angle,
          tx:p.action.tx,ty:p.action.ty,speed:p.action.speed,moveAfter:p.action.moveAfter,countered:p.action.counter?.triggered
        }:null
      })),
      mobs:this.mobs.map(m=>[m.id,compact(m.x),compact(m.y),compact(m.a),compact(m.hp),m.dead?1:0,m.slow,m.bite?.at||0]),
      shots:this.attacks.map(a=>({id:a.id,type:a.type,x:compact(a.x),y:compact(a.y),dx:a.dx,dy:a.dy,tint:a.tint,style:a.style,
        radius:a.radius,start:a.start,at:a.at,owner:a.owner,sequence:a.sequence,index:a.index,wid:a.wid,
        actionId:a.actionId,speed:a.speed,distance:a.distance})),
      lootVersion:this.lootVersion,
      ...(includeLoot?{loot:[...this.loot.values()]}:{})
    };
  }

  roster(){
    return [...this.players.values()].map(p=>({id:p.id,bot:p.bot,profile:p.profile}));
  }
}

module.exports={Arena,DATA,GEOMETRY,cleanProfile};
