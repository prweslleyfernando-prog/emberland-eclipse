(function(){
 'use strict';
 const paint={
  steel:['#2c313d','#737e90','#c1c6cf','#fbecd5'],
  gold:['#553d2e','#986643','#ddaa67','#ffe3a7'],
  flame:['#65302d','#bf5334','#f1974c','#ffdc83'],
  ice:['#3a486c','#6573a7','#94bade','#def2fb'],
  void:['#382e50','#665478','#ab89bc','#e8c9f7'],
  ivory:['#524635','#968166','#c8b590','#f7dfb1']
 };
 const shaft=(n=0)=>'<path d="M'+(27-n)+' 36h'+(10+n*2)+'v18l-4 4h-2l-4-4z" fill="#362c35"/><path d="M29 41h6m-6 4h6m-6 4h6m-6 4h6" stroke="#94654e" stroke-width="2"/>';
 const sword=(large)=>shaft(large?1:0)
  +(large?'<path d="M32 3l9 11-2 22-7 6-7-6-2-22z" fill="M"/><path d="M32 4v36l-7-5-2-20z" fill="L"/>':
    '<path d="M32 4l5 9v23l-5 4-5-4V13z" fill="M"/><path d="M32 5v34l-5-3V13z" fill="L"/>')
  +'<path d="M32 10v23" stroke="H" stroke-width="1.6"/><path d="M20 36l7 3 5-2 5 2 7-3-3 5-9 3-9-3z" fill="#bd8b54"/><path d="M28 54l4 2 4-2v4l-4 3-4-3z" fill="#d0a06b"/>';
 const dagger='<path d="M32 5l5 8-2 20-3 4-4-4-1-20z" fill="M"/><path d="M32 6v28l-4-2-1-19z" fill="L"/><path d="M25 34h14l-3 5h-8z" fill="#c08d55"/><path d="M29 39h6l-1 14-2 3-2-3z" fill="#593c38"/>';
 const blade={sword:[18,'steel',sword(false)],great:[25,'ice',sword(true)],
  axe:[27,'steel',shaft(2)+'<path d="M26 10l6-5 19 3 6 12-4 14-20-4-8-8z" fill="M"/><path d="M52 8l5 12-4 14-6-3 4-11-3-12z" fill="H"/><path d="M27 12l5-5 7 2v20l-6 1-8-8z" fill="D"/><path d="M28 26h9v12h-9z" fill="#af805a"/>'],
  dual:[0,'steel','<g transform="translate(-2 4) rotate(-26 32 32)">'+dagger+'</g><g transform="translate(2 4) rotate(26 32 32)">'+dagger+'</g>'],
  mace:[18,'gold','<path d="M12 34l8-5 17 4-3 15-10 10-11-10z" fill="D" stroke="M" stroke-width="2"/><path d="M17 37l5-4 9 3-1 10-7 7-6-7z" fill="#4e5868"/><path d="M22 37v12m-5-6h10" stroke="L" stroke-width="1.6"/><path d="M35 12h6v43h-6z" fill="#79524a"/><path d="M32 7l6-3 7 3 3 11-3 8-7 2-7-2-3-8z" fill="M"/><path d="M38 7l-2 18-5-3 1-11zM46 9l2 9-3 8-2-3 1-11z" fill="L"/>'],
  fire:[18,'flame',shaft()+'<path d="M29 15h6v31h-6z" fill="#734b3a"/><path d="M22 12l4-8 2 12 4-2 5-12 5 9-2 13-8 7-9-7z" fill="D" stroke="M" stroke-width="1.5"/><path d="M33 9l5 9-4 7-7-6z" fill="L"/><path d="M33 11v11l4-4z" fill="H"/><path d="M25 27l7 4 7-5v6l-7 4-7-3z" fill="#c78d58"/>'],
  arcane:[30,'ice','<path d="M28 23l7-1-1 31-3 6-3-5z" fill="#392f49"/><path d="M28 28l7-2v4l-7 3zm0 8l7-2v3l-7 3z" fill="#b29a6e"/><path d="M29 19l-2-6 5-10 8 5 2 9-7 7z" fill="M"/><path d="M32 4l-2 12 5 7 4-15z" fill="L"/><path d="M33 6l-1 10 5-6z" fill="H"/>'],
  light:[18,'gold','<path d="M29 26h6v33h-6z" fill="D"/><path d="M32 28v27" stroke="L" stroke-width="1.4"/><path d="M31 5 46 16 32 33 18 16z" fill="none" stroke="M" stroke-width="4"/><path d="M32 10l6 8-6 9-6-9z" fill="H" stroke="L" stroke-width="1.5"/><path d="m18 15-3-4m30 4 4-4M28 49h8" fill="none" stroke="H" stroke-width="1.3"/>'],
  bow:[-14,'ivory','<path d="M20 5l10 6 9 8 8 13-8 13-9 8-10 6 4-10 10-8 6-9-6-9-10-8z" fill="D" stroke="M" stroke-width="1.4"/><path d="M22 6l10 7 11 13m-20 32l12-9 8-11" fill="none" stroke="L" stroke-width="1.6"/><path d="M21 8l9 24-9 24" fill="none" stroke="#e2ccb6" stroke-width="1.4"/><path d="M21 32h33l-6-4 8 4-8 4" fill="none" stroke="#cad4db" stroke-width="1.6"/>'],
  scythe:[21,'void','<path d="M28 14h6l-1 44-3 4-3-4z" fill="#554259"/><path d="M28 37l5-2m-6 8l6-2m-6 9l6-2" stroke="#ad8e88" stroke-width="1.6"/><path d="M30 13Q42 2 58 10l4 9Q51 13 40 22l-10 2-5-5z" fill="M" stroke="D"/><path d="M31 13Q46 2 58 10l4 8Q48 8 39 17z" fill="L"/><path d="M28 13l4 4-2 8-5-5z" fill="H"/>']
 };
 const svg=new Map();
 function icon(family){
  if(svg.has(family))return svg.get(family);
  const art=blade[family];
  if(!art)return '';
  const [angle,material,body]=art,colors=paint[material];
  const fill=body.replace(/"[DMLH]"/g,key=>'"'+colors['DMLH'.indexOf(key[1])]+'"');
  const result='<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false"><g stroke-linejoin="round" stroke-linecap="round" transform="rotate('+angle+' 32 32)">'+fill+'</g></svg>';
  svg.set(family,result);return result;
 }
 function family(id){return id===heavyAxe?'axe':COMBAT.weapons[id]?.family;}
 function forId(id){return icon(family(id));}
 window.EmberWeaponIcons=Object.freeze({icon,forId,family});
})();
