(function launchShell(){
 'use strict';
 const selectIds=['menuLanguage','settingsLanguage'];
 function syncLanguage(){
  for(const id of selectIds)document.getElementById(id).value=EmberI18n.language;
 }
 for(const id of selectIds){
  const menu=document.getElementById(id);
  menu.addEventListener('change',()=>EmberI18n.switchTo(menu.value));
 }
 window.addEventListener('emberland-language',()=>{
  syncLanguage();
  cosWallet();updateHud();updateCombatHud();
 });
 syncLanguage();

 const status=$('bootStatus');
 if(typeof worldReady!=="undefined"&&worldReady&&globalThis.EmberPresentation)status.hidden=true;
 else status.textContent=EmberI18n.t('Não foi possível carregar o jogo. Recarregue a página.');
})();
