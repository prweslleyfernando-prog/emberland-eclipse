(function(root,factory){
  const catalog=factory();
  if(typeof module==='object'&&module.exports)module.exports=catalog;
  else root.EmberIdentity=catalog;
})(globalThis,function(){
  'use strict';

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
  const byId=new Map(skins.map(skin=>[skin.id,skin]));
  const body=(value,skin)=>byId.get(skin)?.body||(value==='f'?'f':'m');
  return Object.freeze({skins,byId,body});
});
