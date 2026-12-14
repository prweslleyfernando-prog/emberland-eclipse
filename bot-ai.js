'use strict';

(function(root, build) {
  const policy = build();
  if (typeof module === 'object' && module.exports) module.exports = policy;
  else root.EmberBotAI = policy;
})(globalThis, function() {
  const tiers = [
    {id:'beginner', reaction:[.53,.94], scan:[.36,.53], pause:[.35,.72], sight:9, error:1.36, lead:.06, skill:.17, combo:.24, dodge:.19, retreat:.40, leash:15, chase:7, memory:1.35},
    {id:'intermediate', reaction:[.34,.65], scan:[.28,.44], pause:[.23,.49], sight:11, error:.96, lead:.12, skill:.34, combo:.51, dodge:.36, retreat:.34, leash:19, chase:9, memory:1.8},
    {id:'experienced', reaction:[.24,.46], scan:[.24,.37], pause:[.15,.34], sight:13, error:.66, lead:.20, skill:.53, combo:.73, dodge:.56, retreat:.32, leash:22, chase:11, memory:2.35},
    {id:'veteran', reaction:[.20,.38], scan:[.21,.34], pause:[.12,.27], sight:14, error:.48, lead:.25, skill:.64, combo:.85, dodge:.67, retreat:.33, leash:24, chase:12, memory:2.65}
  ];
  const personalities = [
    {id:'aggressive', risk:.13, pursuit:1.28, loot:-3, vulnerable:1, edge:1.5},
    {id:'cautious', risk:-.10, pursuit:.82, loot:1, vulnerable:3, edge:3},
    {id:'explorer', risk:-.04, pursuit:.69, loot:5, vulnerable:.7, edge:2.8},
    {id:'opportunist', risk:.02, pursuit:.93, loot:2, vulnerable:6, edge:2},
    {id:'survivor', risk:-.14, pursuit:.67, loot:2, vulnerable:2, edge:4}
  ];
  const presets = {
    easy:[.76,.24,0,0], normal:[.62,.32,.06,0], mixed:[.50,.35,.12,.03], hard:[.15,.43,.34,.08]
  };
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const between = ([min,max], random) => min + (max-min)*random();
  const reaction = (mind,random) => between(mind.tier.reaction,random);
  const pause = (mind,random) => between(mind.tier.pause,random);
  const soloPreset = familiarity => familiarity < 2 ? 'easy' : familiarity < 5 ? 'normal' : 'mixed';

  function profile(tier, personality, random = Math.random) {
    return {
      tier:tiers.find(p=>p.id===tier) || tiers[Math.floor(random()*3)],
      personality:personalities.find(p=>p.id===personality) || personalities[Math.floor(random()*personalities.length)]
    };
  }

  // A random offset keeps small lobbies representative without reserving a veteran slot.
  function roster(count, preset = 'mixed', random = Math.random) {
    const weights = presets[preset] || presets.mixed, offset = random(), result = [];
    for (let i=0;i<count;i++) {
      let quantile = (i+offset)/count;
      let tier=0;
      while (tier<weights.length-1 && quantile>=weights[tier]) quantile-=weights[tier++];
      result.push(profile(tiers[tier].id,null,random));
    }
    for (let i=result.length-1;i>0;i--) {
      const j=Math.floor(random()*(i+1));
      [result[i],result[j]]=[result[j],result[i]];
    }
    return result;
  }

  function mind(data,now,random = Math.random) {
    return {...data, nextScan:now+random()*.6, nextLoot:now+random()*.8, nextAttack:now,
      safeAt:now, turnAt:now, side:random()<.5?-1:1, push:.30+random()*.57};
  }

  // The only tactical coordinates are snapshots made during a successful visual scan.
  function observe(m,p,now,visit,visible,health,random = Math.random) {
    if (now<m.nextScan) return false;
    m.nextScan=now+between(m.tier.scan,random);
    const memory=m.memory;
    if (memory && (now>m.chaseUntil || distance(p,m.chaseOrigin)>m.tier.leash*m.personality.pursuit)) {
      m.abandoned=memory.actor;
      m.abandonUntil=now+2.8;
      m.memory=null;
    }
    let seen=null, best=Infinity;
    const sight=p.weapon?m.tier.sight:5;
    visit(actor=>{
      if (actor===p || actor===m.abandoned && now<m.abandonUntil) return;
      const d=distance(p,actor);
      if (d>sight || !visible(actor,d)) return;
      const ratio=health(actor);
      const opportunity=m.personality.vulnerable+m.tier.lead*5;
      const cost=d-(1-ratio)*opportunity-(actor===m.memory?.actor?1.1:0);
      if (cost<best || cost===best && random()<.5) {
        best=cost;
        seen={actor, x:actor.x, y:actor.y, health:ratio, at:now, vx:0, vy:0};
      }
    });
    if (seen) {
      if (seen.actor===m.memory?.actor) {
        const elapsed=now-m.memory.at;
        if (elapsed>0) {
          seen.vx=(seen.x-m.memory.x)/elapsed;
          seen.vy=(seen.y-m.memory.y)/elapsed;
          if (Math.hypot(seen.vx,seen.vy)>7) seen.vx=seen.vy=0;
        }
      } else {
        m.chaseOrigin={x:p.x,y:p.y};
        m.chaseUntil=now+m.tier.chase*m.personality.pursuit;
      }
      if (seen.actor!==m.seen?.actor) {
        m.reactAt=now+reaction(m,random);
        m.nextAttack=Math.max(m.nextAttack,m.reactAt);
      }
      m.safeAt=now+1.05+reaction(m,random);
      m.memory=seen;
    } else if (m.memory && (now-m.memory.at>m.tier.memory || distance(p,m.memory)<.8)) m.memory=null;
    m.seen=seen;
    return true;
  }

  function aim(m,p,target,range,scatter,random = Math.random) {
    const d=distance(p,target)||.001, fx=(target.x-p.x)/d, fy=(target.y-p.y)/d;
    const deviation=m.tier.error*(.86+d*.14)*scatter;
    const lateral=(random()*2-1)*deviation, depth=(random()-.5)*deviation;
    const lead=Math.min(m.tier.lead,d*.027);
    const dx=target.x-p.x+target.vx*lead-fy*lateral+fx*depth;
    const dy=target.y-p.y+target.vy*lead+fx*lateral+fy*depth;
    const scale=Math.min(1,range/(Math.hypot(dx,dy)||1));
    return [p.x+dx*scale,p.y+dy*scale];
  }

  function retreat(m,p,now,random = Math.random) {
    if (m.retreatUntil>now) return m.retreatFrom;
    m.retreatFrom=null;
    const enemy=m.seen;
    const health=p.hp/p.max;
    const threshold=m.tier.retreat-m.personality.risk;
    if (!enemy || now<m.reactAt || now<m.regroupAt || health>=threshold ||
        distance(p,enemy)>8 || health>enemy.health+.08 && health>.24) {
      m.retreatAt=null;
      return null;
    }
    m.retreatAt??=now+reaction(m,random);
    if (now<m.retreatAt) return null;
    m.retreatAt=null;
    m.retreatUntil=now+2.0+random()*1.6;
    m.regroupAt=m.retreatUntil+2.5+random()*2;
    m.retreatFrom=enemy;
    m.safeAt=Math.max(m.safeAt,now+1.25);
    return enemy;
  }

  function notice(m,packet,now,random = Math.random) {
    if (!packet) {m.hazard=null;return;}
    if (m.hazard?.packet===packet) return;
    m.hazard={packet, x:packet.x, y:packet.y, radius:packet.radius,
      at:now+reaction(m,random), dodge:random()<m.tier.dodge, attempted:false};
  }

  function defense(m,retreating,now,random = Math.random) {
    if (now<(m.defenseAt||0)) return false;
    m.defenseAt=now+1.2+random();
    return !retreating || random()<m.tier.dodge;
  }

  function chooseSkill(m,p,skills,d,mana,ready,clock,random = Math.random) {
    if (!skills.length || random()>=m.tier.skill) return -1;
    let selected=-1, best=-Infinity;
    const wounded=p.hp<p.max*.55;
    for (let i=0;i<skills.length;i++) {
      const s=skills[i];
      if (ready[i]>clock || s.cost>mana) continue;
      let priority=1;
      if (s.shape==='veil') {
        if (!wounded || d>5) continue;
        priority=3;
      } else if (s.mode==='self') {
        if (!s.power || d>=s.radius*.94) continue;
        priority=2;
      } else {
        if (d>=s.range*.94) continue;
        if (s.shape==='backtrap' && d>3.2) continue;
        if (s.shape==='blink' && d<3.1) continue;
        if (s.shape==='backtrap' || s.shape==='parry' || s.leech && wounded) priority=3;
        else if (s.pull && d>4 || s.shape==='leap' && d>3 || s.freeze) priority=2;
      }
      const score=priority+random()*m.tier.error*2;
      if (score>best) {best=score;selected=i;}
    }
    return selected;
  }

  function recover(m,until,basic,comboUntil,random = Math.random) {
    m.nextAttack=until+pause(m,random);
    if (basic && random()>m.tier.combo) m.nextAttack=Math.max(m.nextAttack,comboUntil+.04);
  }

  function movement(m,w,offsetX,offsetY,now,random = Math.random) {
    if (now>=m.turnAt) {
      m.turnAt=now+.8+random()*1.55;
      m.spacingError=(random()-.5)*m.tier.error;
      if (random()<.68) m.side=-m.side;
    }
    const d=Math.hypot(offsetX,offsetY)||1;
    const ranged=w.ranged??!!w.shot;
    const preferred=ranged?w.range*(.66+.08*m.push+.16*m.spacingError):
      Math.min(1.46,w.range*.79)+.65*m.spacingError;
    const forward=Math.min(1,Math.max(-.85,(d-preferred)/(ranged?2.2:1.23)));
    const strafe=m.side*(ranged?.71:.57)*(1-.62*Math.max(0,forward));
    return [(offsetX*forward-offsetY*strafe)/d,(offsetY*forward+offsetX*strafe)/d];
  }

  function lootScore(m,p,item,d,upgrades) {
    if (item.type==='chest') return d-(p.weapon?2:9)-m.personality.loot;
    if (!upgrades) return Infinity;
    if (!p.weapon&&item.item.kind==='weapon') return d-12;
    return d-4-m.personality.loot*.5;
  }

  function contests(m,p,loot,now) {
    return (loot?.type==='chest'||loot?.type==='ancestral') && !loot.used && distance(p,loot)<2.1 && p.hp>.48*p.max &&
      (!m.seen || distance(p,m.seen)>4.2+m.personality.risk*5) &&
      (p.hold || m.personality.loot>0 || !p.weapon) && now>=m.nextAttack-.85;
  }

  function returnToZone(m,p,zone) {
    // Leave room for combat even when the final circle is smaller than the safety margin.
    const margin=Math.min(zone.r*.30,m.personality.edge);
    return distance(p,zone)>zone.r-margin;
  }

  return {tiers,personalities,presets,profile,roster,mind,soloPreset,observe,aim,notice,retreat,defense,chooseSkill,recover,movement,lootScore,contests,returnToZone};
});
