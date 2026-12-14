(function(root,build){
 const items=build();
 if(typeof module==='object'&&module.exports)module.exports=items;
 else root.EmberPremiumCatalog=items;
})(globalThis,function(){
 'use strict';
 const collection='heirs-of-the-eclipse';
 const skins=[
  ['eclipse-knight','Cavaleiro do Eclipse','m','Lendária','Viseira em cunha, placas negras e runas lavradas.','#292533','#b188da','#392e43','#201c2a','#443054','eclipse'],
  ['ash-sovereign','Soberano das Cinzas','m','Lendária','Coroa de basalto, ombreira de forja e fendas em brasa.','#3a292a','#ee8854','#4a3231','#2b2025','#712e25','ash'],
  ['celestial-warden','Guardião Celestial','f','Épica','Máscara de marfim, diadema vazado e peitoral de raios dourados.','#c5c0ae','#eed29d','#6f7680','#55566a','#637991','celestial'],
  ['spectral-lord','Senhor Espectral','m','Épica','Elmo corroído, gola rompida e luz fria sob as placas.','#33494d','#95d6c6','#3e4f53','#243638','#3d5b5d','spectral']
 ].map(([id,name,body,rarity,desc,main,accent,leg,boot,cloak,variant])=>({
  id,name,body,rarity,desc,main,accent,leg,boot,cloak,variant,kind:'plate',
  category:'skin',collection,icon:'helm-'+variant,art:'plate-'+variant
 }));
 const backs=[
  ['heir-celestial-wings','Asas Celestiais','wing','Lendárias','Penas cerimoniais em leque, com frisos de latão.','#deceaa','#a88659','celestial'],
  ['heir-infernal-wings','Asas Infernais','wing','Lendárias','Membranas cor de brasa entre garras de ferro.','#934841','#e3985c','infernal'],
  ['heir-draconic-wings','Asas Dracônicas','wing','Épicas','Escamas em lâminas verdes com nervuras de bronze.','#548477','#ad9c6d','draconic'],
  ['heir-spectral-wings','Asas Espectrais','wing','Épicas','Faixas de éter recortadas, com fragmentos suspensos.','#83c7bc','#4c7a85','spectral'],
  ['heir-royal-mantle','Manto Real','cape','Lendária','Brocado carmesim com brasão de três pontas.','#843b4e','#d7aa69','royal'],
  ['heir-eclipse-mantle','Manto do Eclipse','cape','Épica','Tecido violeta com barra partida e selo do Eclipse.','#4c3c66','#a982c7','eclipse'],
  ['heir-ash-mantle','Manto das Cinzas','cape','Épica','Lona de forja, bainha queimada e costuras de cobre.','#51403c','#d08753','ash']
 ].map(([id,name,category,rarity,desc,main,accent,variant])=>({
  id,name,category,rarity,desc,main,accent,variant,collection,icon:category+'-'+variant,art:category+'-'+variant
 }));
 const dances=[
  ['victory-crown-step','Dança da Vitória · Passo da Coroa','Passos alternados e braços erguidos em triunfo.','victory'],
  ['clumsy-jig','Dança Desajeitada','Um tropeço vira um passo improvisado.','clumsy'],
  ['warrior-challenge','Desafio do Guerreiro','Postura baixa, punhos cruzados e convite ao combate.','challenge'],
  ['royal-bow','Reverência Real','Um passo atrás, saudação ao peito e reverência profunda.','bow'],
  ['villain-laugh','Risada do Vilão','Uma risada contida cresce e toma os ombros.','laugh'],
  ['champion-celebration','Celebração do Campeão','Dois saltos e uma saudação com os punhos no alto.','champion']
 ].map(([id,name,desc,variant])=>({id,name,desc,variant,category:'emote',collection,icon:'gesture-'+variant,art:'gesture-'+variant,duration:4}));
 return Object.freeze({collection,skins:Object.freeze(skins),backs:Object.freeze(backs),dances:Object.freeze(dances)});
});
