(function(root,factory){
  const catalog=factory(typeof module==='object'&&module.exports?require('./premium-catalog'):root.EmberPremiumCatalog);
  if(typeof module==='object'&&module.exports)module.exports=catalog;
  else root.EmberIdentity=catalog;
})(globalThis,function(premium){
  'use strict';
  premium??={skins:[],backs:[],dances:[]};

  const skins=[
    ['eclipse-samurai','Samurai do Eclipse','m','Épica','Kabuto crescente e placas lamelares','plate','#26313f','#d6ad73','#343842','#23252d','#584458'],
    ['crimson-hunter','Caçador Carmesim','m','Rara','Máscara de couro, gola e aljava diagonal','ranger','#6b303b','#ed9e88','#3c3038','#281e27','#52282d'],
    ['forgotten-king','Rei Esquecido','m','Lendária','Coroa quebrada, peitoral antigo e cetim desbotado','plate','#3c4547','#e1cd92','#4b4242','#292f32','#55516a'],
    ['celestial-warrior','Guerreiro Celestial','m','Épica','Elmo solar e ombreiras de aço branco','plate','#3b6177','#ffe6ab','#3a465d','#293037','#496d88'],
    ['spectral-ronin','Ronin Espectral','m','Rara','Chapéu largo, lenço e faixa de viagem','ranger','#2e4650','#a9d7d9','#39434e','#222e3a','#526474'],
    ['infernal-prince','Príncipe Infernal','m','Lendária','Diadema bifurcado e manto carmesim','shadow','#532c38','#ffc17a','#54272b','#342229','#923749'],
    ['shadow-empress','Imperatriz das Sombras','f','Lendária','Coroa em leque, véu e saia de obsidiana','shadow','#322743','#d7a3ff','#3d3454','#211d2e','#553358'],
    ['lunar-huntress','Caçadora Lunar','f','Rara','Capuz recortado, trança e ombreira de lua','ranger','#36506c','#c9e8fa','#394460','#283044','#52688c'],
    ['ash-queen','Rainha das Cinzas','f','Lendária','Grinalda vulcânica e saia de lâminas fendidas','plate','#4c3836','#ffc07e','#544043','#312229','#8e4a3a'],
    ['celestial-guardian','Guardiã Celestial','f','Épica','Auréola, placas em asas e túnica marfim','plate','#e1dbcb','#bf9454','#657178','#343e4e','#60778c'],
    ['spectral-assassin','Assassina Espectral','f','Rara','Máscara translúcida, capuz baixo e lenços partidos','shadow','#345351','#b5ffe4','#354846','#222c35','#48736c'],
    ['chaos-sorceress','Feiticeira do Caos','f','Épica','Chapéu inclinado, gola alta e orbes arcanos','mage','#513962','#ffa3be','#423750','#262033','#743b70']
  ].map(([id,name,body,rarity,desc,kind,main,accent,leg,boot,cloak])=>({
    id,name,body,rarity,desc,kind,main,accent,leg,boot,cloak,
    price:{Rara:360,'Épica':175,'Lendária':270}[rarity],coin:rarity==='Rara'?'embers':'crystals'
  }));
  const evolution=[
    ['aurora-vanguard','Vanguarda da Alvorada','m','Épica','Peitoral de porcelana, crista solar e ombreira em degraus','plate','#424c59','#f2ca87','#393e4e','#262b39','#c0a07e'],
    ['astral-duelist','Duelista Astral','f','Épica','Diadema orbital, trança lateral e grevas esmaltadas','plate','#394260','#ddc7a2','#444669','#252b43','#7773a1'],
    ['cinder-margrave','Margrave da Fornalha','m','Lendária','Máscara de forja, anéis de ferro e ombreira de escória','plate','#493234','#f3a965','#423333','#201d28','#864738'],
    ['ember-warmaster','Mestra das Brasas','f','Lendária','Capacete de chifres curtos, cabelo assimétrico e placas fendidas','plate','#5a292b','#ffae72','#492d36','#2f2337','#823849'],
    ['jade-swordsman','Espadachim de Jade','m','Rara','Cabelo preso, casaco transpassado e talismãs de jade','ranger','#36534e','#a6d8ab','#434641','#2b3939','#627c61'],
    ['veil-assassin','Assassina do Véu','f','Épica','Máscara de meia-face, tranças duplas e lâminas de ombro','shadow','#302e46','#c7aedf','#37334f','#1c202b','#695f85']
  ].map(([id,name,body,rarity,desc,kind,main,accent,leg,boot,cloak])=>({
    id,name,body,rarity,desc,kind,main,accent,leg,boot,cloak,evolution:true
  }));
  skins.push(...evolution,...premium.skins.map(s=>({...s,evolution:true})));
  const backs=[
    ['angel','Asas angelicais','Lendárias','Penas sobrepostas com bordas de marfim','#f6e7cf','#a8a9ba'],
    ['demon','Asas demoníacas','Épicas','Membranas recortadas e dedos de obsidiana','#a54d63','#463044'],
    ['dragon','Asas dracônicas','Épicas','Placas de escamas e pontas arqueadas','#7fbc9e','#365951'],
    ['crystal','Asas cristalinas','Lendárias','Prismas facetados em leque','#a5cfeb','#6273a6'],
    ['spectral','Asas espectrais','Épicas','Fitas de névoa com pontas desfiadas','#bea6db','#544c78'],
    ['royal','Capa real','Lendária','Bainha dourada e brasão bordado','#874252','#e4bd75'],
    ['shadow','Capa sombria','Épica','Tecido escuro em duas pontas','#323443','#746d98'],
    ['traveler','Capa de aventureiro','Rara','Lona de viagem curta com remendos','#676347','#af9872']
  ].map(([id,name,rarity,desc,main,accent])=>({id,name,rarity,desc,main,accent}));
  backs.push(...premium.backs);
  const dances=premium.dances;
  const byId=new Map(skins.map(skin=>[skin.id,skin]));
  const backById=new Map(backs.map(item=>[item.id,item]));
  const back=value=>value==='none'||backById.has(value)?value:'signature';
  const body=(value,skin)=>byId.get(skin)?.body||(value==='f'?'f':'m');
  return Object.freeze({skins,evolution,backs,dances,backById,back,byId,body});
});
