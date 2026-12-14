(function(root,factory){
  const combat=factory();
  if(typeof module==='object'&&module.exports)module.exports=combat;
  else root.EmberCombat=combat;
})(globalThis,function(){
  'use strict';

  // One roster for loot, both simulation modes and attack presentation.
  const weapons={
  "30": {
    "name": "Espadão",
    "profile": "great",
    "ci": 0,
    "damage": 23,
    "range": 2.45,
    "scale": 1,
    "heavy": true,
    "color": "#c4c8c5",
    "quick": false,
    "dual": false,
    "shot": null,
    "moves": [
      [
        "Ascendente",
        0.96,
        0.43,
        1.2,
        2.5,
        0.95
      ],
      [
        "Varredura",
        1.04,
        0.48,
        1.3,
        2.5,
        1.45
      ],
      [
        "Esmagador",
        1.2000000000000002,
        0.65,
        1.38,
        2.4,
        0.72
      ]
    ],
    "skills": [
      {
        "name": "Corte Colossal",
        "mode": "direction",
        "style": "heavy",
        "range": 3.45,
        "radius": 1.02,
        "power": 35,
        "cost": 25,
        "cd": 6.5,
        "wind": 0.49,
        "desc": "Executa um corte amplo com alcance estendido à frente.",
        "shape": "cone",
        "tint": "#ffce9f"
      },
      {
        "name": "Passo de Aço",
        "mode": "ground",
        "style": "steelStep",
        "range": 2.7,
        "radius": 2.45,
        "power": 27,
        "cost": 28,
        "cd": 7.5,
        "wind": 0.37,
        "desc": "Avança até o ponto escolhido e varre a área ao redor.",
        "shape": "stepSweep",
        "tint": "#ff9d6c"
      },
      {
        "name": "Redemoinho de Aço",
        "mode": "self",
        "style": "spin",
        "range": 0,
        "radius": 2.7,
        "power": 11,
        "cost": 32,
        "cd": 10,
        "wind": 0.46,
        "desc": "Traça três cortes circulares de longo alcance.",
        "shape": "spin",
        "tint": "#ffc581"
      }
    ],
    "recovery": 0.1,
    "family": "great"
  },
  "33": {
    "name": "Adagas Duplas",
    "profile": "dual",
    "ci": 5,
    "damage": 15,
    "range": 1.62,
    "scale": 1,
    "color": "#c5cbd1",
    "quick": false,
    "dual": true,
    "shot": null,
    "moves": [
      [
        "Corte em X",
        0.48,
        0.21,
        1,
        1.72,
        0.77
      ],
      [
        "Corte em X reverso",
        0.52,
        0.24,
        1.12,
        1.8,
        0.85
      ]
    ],
    "skills": [
      {
        "name": "Passo Sombrio",
        "mode": "ground",
        "style": "blink",
        "range": 5.2,
        "radius": 0.7,
        "power": 0,
        "cost": 21,
        "cd": 8,
        "wind": 0.26,
        "desc": "Avança velozmente até o ponto escolhido, parando diante de obstáculos.",
        "shape": "shadowStep",
        "tint": "#c4a4ff"
      },
      {
        "name": "Véu das Sombras",
        "mode": "self",
        "style": "stealth",
        "range": 0,
        "radius": 0.9,
        "power": 0,
        "cost": 23,
        "cd": 11,
        "wind": 0.4,
        "desc": "Oculta você por 3 s ou até atacar ou sofrer dano.",
        "shape": "veil",
        "tint": "#9d76e8"
      },
      {
        "name": "Execução Cruzada",
        "mode": "direction",
        "style": "crosscut",
        "range": 2.85,
        "radius": 0.64,
        "power": 16,
        "cost": 28,
        "cd": 8.5,
        "wind": 0.4,
        "desc": "Dois cortes cruzados. Causam 25% a mais contra alvos abaixo de 30% de vida.",
        "shape": "cross",
        "tint": "#ff8fcb",
        "execute": 1.25
      }
    ],
    "recovery": -0.045,
    "family": "dual"
  },
  "35": {
    "name": "Arco Longo",
    "profile": "bow",
    "ci": 2,
    "damage": 20,
    "range": 12,
    "scale": 1,
    "heavy": false,
    "color": "#aa8a58",
    "quick": false,
    "dual": false,
    "shot": [
      "longArrow",
      31,
      0.24
    ],
    "moves": null,
    "skills": [
      {
        "name": "Flecha Perfurante",
        "mode": "direction",
        "style": "pierce",
        "range": 14,
        "radius": 0.27,
        "power": 34,
        "cost": 26,
        "cd": 7,
        "wind": 0.4,
        "desc": "Flecha veloz que atravessa inimigos na sua linha de mira.",
        "shape": "shot",
        "tint": "#c9facc",
        "speed": 31,
        "pierce": true
      },
      {
        "name": "Salto Evasivo com Armadilha",
        "mode": "direction",
        "style": "trap",
        "range": 4.1,
        "radius": 1.1,
        "power": 20,
        "cost": 24,
        "cd": 9,
        "wind": 0.31,
        "desc": "Salta para trás em relação à mira e deixa uma armadilha no ponto de partida.",
        "shape": "backtrap",
        "tint": "#cce5a1",
        "freeze": 0.55
      },
      {
        "name": "Chuva de Flechas",
        "mode": "ground",
        "style": "arrows",
        "range": 11,
        "radius": 2.42,
        "power": 12,
        "cost": 34,
        "cd": 11,
        "wind": 0.73,
        "desc": "Três salvas caem no círculo marcado.",
        "shape": "area",
        "tint": "#f4e2a5",
        "delay": 0.4,
        "pulses": 3,
        "period": 0.37
      }
    ],
    "recovery": 0.085,
    "family": "bow"
  },
  "36": {
    "name": "Varinha Arcana",
    "profile": "staff",
    "ci": 4,
    "damage": 14,
    "range": 9,
    "scale": 1,
    "heavy": false,
    "color": "#ab8bdf",
    "quick": true,
    "dual": false,
    "shot": [
      "arcaneDart",
      22,
      0.24
    ],
    "moves": null,
    "skills": [
      {
        "name": "Raio Arcano",
        "mode": "direction",
        "style": "beam",
        "range": 10,
        "radius": 0.36,
        "power": 10,
        "cost": 26,
        "cd": 6.5,
        "wind": 0.44,
        "desc": "Dispara três pulsos pela linha escolhida.",
        "shape": "stream",
        "tint": "#90deff",
        "pulses": 3,
        "period": 0.24
      },
      {
        "name": "Prisão Glacial",
        "mode": "ground",
        "style": "ice",
        "range": 8.5,
        "radius": 1.72,
        "power": 22,
        "cost": 28,
        "cd": 8.5,
        "wind": 0.55,
        "desc": "Congela por 0,75 s quem estiver dentro do círculo no momento do impacto.",
        "shape": "area",
        "tint": "#b1edff",
        "delay": 0.3,
        "freeze": 0.75
      },
      {
        "name": "Nova Arcana",
        "mode": "self",
        "style": "arcaneNova",
        "range": 0,
        "radius": 2.65,
        "power": 27,
        "cost": 29,
        "cd": 10,
        "wind": 0.49,
        "desc": "Explode ao redor de você e empurra os inimigos atingidos.",
        "shape": "area",
        "tint": "#ba9bff",
        "delay": 0.17,
        "push": 1.35
      }
    ],
    "family": "arcane"
  },
  "39": {
    "name": "Punhos",
    "profile": "dagger",
    "ci": 8,
    "damage": 8,
    "range": 1.25,
    "scale": 1,
    "color": "#b59677",
    "quick": false,
    "dual": false,
    "shot": null,
    "moves": [
      [
        "Corte rápido",
        0.39,
        0.18,
        0.9,
        1.4,
        0.75
      ],
      [
        "Estocada",
        0.4,
        0.18,
        1,
        1.6,
        0.5
      ],
      [
        "Punhalada",
        0.55,
        0.26,
        1.5,
        1.5,
        0.6
      ]
    ],
    "skills": [],
    "family": "fist"
  },
  "40": {
    "name": "Maça e Escudo",
    "profile": "mace",
    "ci": 3,
    "damage": 20,
    "range": 2,
    "scale": 1,
    "heavy": true,
    "color": "#9cb8ce",
    "quick": false,
    "dual": false,
    "shot": null,
    "moves": [
      [
        "Pancada",
        0.78,
        0.44,
        1.05,
        1.8,
        0.7
      ],
      [
        "Revés",
        0.74,
        0.4,
        1.1,
        1.8,
        0.9
      ],
      [
        "Esmagar",
        1,
        0.6,
        1.36,
        1.9,
        0.65
      ]
    ],
    "skills": [
      {
        "name": "Correntes do Eclipse",
        "mode": "direction",
        "style": "chainPull",
        "range": 8,
        "radius": 0.31,
        "power": 19,
        "cost": 21,
        "cd": 7,
        "wind": 0.35,
        "desc": "Dispara uma corrente reta. Puxa o primeiro inimigo atingido.",
        "shape": "shot",
        "tint": "#a5dfff",
        "speed": 22,
        "pull": 3.2
      },
      {
        "name": "Golpe de Escudo",
        "mode": "direction",
        "style": "shieldBash",
        "range": 2.5,
        "radius": 0.68,
        "power": 23,
        "cost": 23,
        "cd": 7,
        "wind": 0.35,
        "desc": "Reduz dano frontal durante a preparação e interrompe conjurações vulneráveis no impacto.",
        "shape": "cone",
        "tint": "#b7e4ff",
        "silence": 0.4,
        "guard": 0.5
      },
      {
        "name": "Impacto Sísmico",
        "mode": "ground",
        "style": "quake",
        "range": 5.2,
        "radius": 2.15,
        "power": 28,
        "cost": 30,
        "cd": 10,
        "wind": 0.66,
        "desc": "Abre uma fissura no círculo marcado e desequilibra os alvos por 0,32 s.",
        "shape": "area",
        "tint": "#ff9a59",
        "delay": 0.31,
        "freeze": 0.32
      }
    ],
    "guard": 0.08,
    "family": "mace"
  },
  "41": {
    "name": "Cajado de Fogo",
    "profile": "staff",
    "ci": 1,
    "damage": 19,
    "range": 9,
    "scale": 1,
    "heavy": false,
    "color": "#ee8651",
    "quick": false,
    "dual": false,
    "shot": [
      "fireball",
      15,
      0.38
    ],
    "moves": null,
    "skills": [
      {
        "name": "Lança-Chamas",
        "mode": "direction",
        "style": "flameStream",
        "range": 6.5,
        "radius": 0.36,
        "power": 8,
        "cost": 27,
        "cd": 6.7,
        "wind": 0.43,
        "desc": "Lança pulsos de fogo no cone escolhido.",
        "shape": "stream",
        "tint": "#ff8a46",
        "pulses": 4,
        "period": 0.21
      },
      {
        "name": "Furacão de Fogo",
        "mode": "ground",
        "style": "tornado",
        "range": 8.5,
        "radius": 1.85,
        "power": 9,
        "cost": 29,
        "cd": 8,
        "wind": 0.7,
        "desc": "Furacão fixo no cursor que queima em quatro pulsos.",
        "shape": "area",
        "tint": "#ff9b49",
        "delay": 0.28,
        "pulses": 4,
        "period": 0.37
      },
      {
        "name": "Chuva de Meteoros",
        "mode": "ground",
        "style": "meteor",
        "range": 10,
        "radius": 2.9,
        "power": 14,
        "cost": 40,
        "cd": 13,
        "wind": 0.9,
        "desc": "Quatro meteoros caem dentro da área marcada. Cada impacto é anunciado no chão.",
        "shape": "meteorRain",
        "tint": "#ff8a66"
      }
    ],
    "recovery": 0.035,
    "family": "fire"
  },
  "42": {
    "name": "Foice Sombria",
    "profile": "scythe",
    "ci": 6,
    "damage": 19,
    "range": 2.48,
    "scale": 1,
    "heavy": false,
    "color": "#bb83f5",
    "quick": false,
    "dual": false,
    "shot": null,
    "moves": [
      [
        "Corte crescente",
        0.65,
        0.32,
        1,
        2.48,
        1.1
      ],
      [
        "Gancho sombrio",
        0.62,
        0.29,
        1.09,
        2.48,
        0.96
      ]
    ],
    "skills": [
      {
        "name": "Corte Ceifador",
        "mode": "direction",
        "style": "reapingCut",
        "range": 8,
        "radius": 0.5,
        "power": 24,
        "cost": 22,
        "cd": 6.2,
        "wind": 0.41,
        "desc": "Dispara um corte reto e recupera 20% do dano causado, até 10 de vida por uso.",
        "shape": "shot",
        "tint": "#d9a2ff",
        "speed": 19,
        "pierce": true,
        "leech": 0.2,
        "leechCap": 10
      },
      {
        "name": "Explosão do Eclipse",
        "mode": "ground",
        "style": "eclipseBurst",
        "range": 8.5,
        "radius": 2.1,
        "power": 31,
        "cost": 31,
        "cd": 9,
        "wind": 0.63,
        "desc": "Detona a área marcada após um aviso e desacelera os alvos atingidos por 2,4 s.",
        "shape": "area",
        "tint": "#bd87ff",
        "delay": 0.43,
        "slow": 2.4
      },
      {
        "name": "Avanço Giratório",
        "mode": "direction",
        "style": "reapingSpin",
        "range": 5,
        "radius": 1.9,
        "power": 14,
        "cost": 30,
        "cd": 9,
        "wind": 0.4,
        "desc": "Avança na direção escolhida girando a foice, com dois cortes no percurso.",
        "shape": "rollingSpin",
        "tint": "#d68dff"
      }
    ],
    "family": "scythe"
  },
  "43": {
    "name": "Espada de Uma Mão",
    "profile": "sword",
    "ci": 0,
    "damage": 19,
    "range": 1.95,
    "scale": 1,
    "color": "#bed4eb",
    "quick": false,
    "dual": false,
    "shot": null,
    "moves": [
      [
        "Corte",
        0.58,
        0.28,
        1,
        1.8,
        1
      ],
      [
        "Revés",
        0.55,
        0.25,
        1.05,
        1.8,
        1.05
      ],
      [
        "Corte descendente",
        0.64,
        0.33,
        1.19,
        2.05,
        0.88
      ]
    ],
    "skills": [
      {
        "name": "Estocada Relâmpago",
        "mode": "direction",
        "style": "charge",
        "range": 5,
        "radius": 0.42,
        "power": 26,
        "cost": 19,
        "cd": 5.4,
        "wind": 0.28,
        "desc": "Avança em linha reta e atinge quem estiver no caminho.",
        "shape": "thrust",
        "tint": "#a5dcff"
      },
      {
        "name": "Lâmina Crescente",
        "mode": "direction",
        "style": "crescent",
        "range": 9,
        "radius": 0.72,
        "power": 24,
        "cost": 21,
        "cd": 6,
        "wind": 0.33,
        "desc": "Dispara uma meia-lua na sua direção de mira.",
        "shape": "shot",
        "tint": "#9df6ff",
        "speed": 15,
        "pierce": true
      },
      {
        "name": "Aparar e Contra-Atacar",
        "mode": "direction",
        "style": "parry",
        "range": 2.6,
        "radius": 0.75,
        "power": 11,
        "cost": 28,
        "cd": 10,
        "wind": 0.28,
        "desc": "Apara ataques frontais por 0,6 s. Se bloquear um ataque, devolve três cortes na direção escolhida.",
        "shape": "parry",
        "tint": "#fff1bc"
      }
    ],
    "family": "sword"
  },
  "44": {
    "name": "Machado de Duas Mãos",
    "profile": "axe",
    "ci": 0,
    "damage": 25,
    "range": 2.35,
    "scale": 1,
    "heavy": true,
    "color": "#c4c8c5",
    "quick": false,
    "dual": false,
    "shot": null,
    "moves": [
      [
        "Machadada",
        0.88,
        0.43,
        1.1,
        1.9,
        0.8
      ],
      [
        "Revés brutal",
        0.86,
        0.38,
        1.15,
        1.9,
        1
      ],
      [
        "Ruptura",
        1.05,
        0.55,
        1.38,
        2,
        0.85
      ]
    ],
    "skills": [
      {
        "name": "Ruptura de Defesa",
        "mode": "direction",
        "style": "heavy",
        "range": 3.1,
        "radius": 1.02,
        "power": 32,
        "cost": 25,
        "cd": 6.5,
        "wind": 0.49,
        "desc": "Golpe frontal que enfraquece a proteção do alvo por 2,8 s.",
        "shape": "cone",
        "tint": "#ffce9f",
        "breach": 2.8
      },
      {
        "name": "Salto Esmagador",
        "mode": "ground",
        "style": "leap",
        "range": 6.6,
        "radius": 2,
        "power": 33,
        "cost": 28,
        "cd": 8.4,
        "wind": 0.65,
        "desc": "Salta até o círculo escolhido e esmaga o chão ao cair.",
        "shape": "leap",
        "tint": "#ff9d6c"
      },
      {
        "name": "Redemoinho Brutal",
        "mode": "self",
        "style": "spin",
        "range": 0,
        "radius": 2.35,
        "power": 13,
        "cost": 32,
        "cd": 10,
        "wind": 0.46,
        "desc": "Avança devagar enquanto desfere três cortes circulares.",
        "shape": "spin",
        "tint": "#ffc581",
        "moveAfter": 0.4
      }
    ],
    "recovery": 0.1,
    "family": "great"
  }
};
  const armor=[
  {
    "def": 0.1,
    "skill": {
      "name": "Teleporte Arcano",
      "mode": "direction",
      "style": "arcaneTeleport",
      "range": 4.5,
      "radius": 0.55,
      "power": 0,
      "cost": 18,
      "cd": 10,
      "wind": 0.14,
      "desc": "Teleporta até 4,5 m na mira; destino precisa estar livre."
    }
  },
  {
    "def": 0.17,
    "skill": {
      "name": "Esquiva Ágil",
      "mode": "direction",
      "style": "agileDash",
      "range": 4,
      "radius": 0.55,
      "power": 0,
      "cost": 18,
      "cd": 9,
      "wind": 0.08,
      "desc": "Dash de até 4 m; invulnerável a ataques por 0,4 s."
    }
  },
  {
    "def": 0.24,
    "skill": {
      "name": "Fortificação",
      "mode": "self",
      "style": "fortify",
      "range": 0,
      "radius": 1,
      "power": 0,
      "cost": 22,
      "cd": 14,
      "wind": 0.22,
      "desc": "Reduz o dano recebido em 45% por 2,7 s."
    }
  }
];
  const team=typeof module==='object'&&module.exports?require('./team-rules'):globalThis.EmberTeams;
  if(team)weapons[team.staffId]=team.staff;
  const forge=typeof module==='object'&&module.exports?require('./forge-rules'):globalThis.EmberForge;
  const equipment=typeof module==='object'&&module.exports?require('./equipment-rules'):globalThis.EmberEquipment;
  const rules={
  "maxHealth": 120,
  "maxMana": 100,
  "manaRegen": 9.4,
  "heal": 45,
  "potionSeconds": 0.55,
  "rarityStep": forge.multipliers[1]-1,
  "armorStep": 0.012,
  "fortSeconds": 2.7,
  "fortFactor": 0.55
};
  const botTiers=[
    {reaction:[.44,.76],pause:[.47,.89],error:.66,skill:.24,sight:11,leash:16,retreat:.42},
    {reaction:[.29,.55],pause:[.32,.60],error:.43,skill:.41,sight:14,leash:20,retreat:.34},
    {reaction:[.18,.36],pause:[.20,.42],error:.24,skill:.57,sight:16,leash:25,retreat:.29}
  ];
  const tierOrder=[0,1,0,2,1,0,1,0,2,1,0,1,0,1,0,2,0,1,0,1];
  const botTier=index=>botTiers[tierOrder[index%tierOrder.length]];
  const interval=(range,rng)=>range[0]+(range[1]-range[0])*rng();
  const power=(id,rank,base,item)=>base*forge.index(rank,forge.effective(item))*(weapons[id]?.scale??1);
  function weaponDamageUnits(item,id=item?.id){
    const common=power(id,0,weapons[id]?.damage??0)*1000;
    const base=item?.damageUnits??Math.round(common*forge.index(item?.rank));
    return Math.round(base+common*(forge.benefit(item,'damage')-forge.index(item?.rank)));
  }
  function rollWeapon(item,used,random=Math.random){
    if(item?.kind!=='weapon'||item.damageUnits!=null)return item;
    const base=weaponDamageUnits({...item,natural:0,enhance:0});
    // Keep the individual damage roll separate from later personal investment.
    const width=Math.floor(base*.014);
    const size=2*width+1;
    const first=Math.min(size-1,Math.floor(random()*size));
    for(let i=0;i<size;i++){
      const damageUnits=base-width+(first+i)%size;
      if(used.has(damageUnits))continue;
      used.add(damageUnits);
      return {...item,damageUnits};
    }
    throw Error('Weapon damage range exhausted');
  }
  const helmets=equipment.helmets;
  function rollHelmet(item,random=Math.random){
    if(item?.kind!=='helmet'||item.protection!=null)return item;
    const spec=helmets[item.id];
    return {...item,protection:spec.min+Math.floor(random()*(spec.max-spec.min+1))};
  }
  function helmetLoot(random=Math.random){return rollHelmet(equipment.roll('helmet',random),random);}
  const helmetDefense=equipment.guard;
  const defense=item=>item&&armor[item.id]?equipment.armor(item,armor[item.id].def,rules.armorStep):0;
  const mitigation=(item,weaponId,fortified,breached=false,helmet=null)=>{
    const remaining=(1-defense(item))*(1-helmetDefense(helmet))*(1-(weapons[weaponId]?.guard??0))*(fortified?rules.fortFactor:1);
    return Math.max(1-equipment.caps.reduction,breached?remaining+(1-remaining)*.40:remaining);
  };
  function nickname(value){
    if(typeof value!=='string')return '';
    return Array.from(value.normalize('NFKC').replace(/[^\p{L}\p{N}\p{M} ._'-]/gu,'').replace(/ +/g,' ').trim()).slice(0,22).join('').trimEnd();
  }
  return Object.freeze({weapons,armor,rules,botTier,interval,power,weaponDamageUnits,rollWeapon,helmets,helmetLoot,rollHelmet,helmetDefense,defense,mitigation,nickname});
});
