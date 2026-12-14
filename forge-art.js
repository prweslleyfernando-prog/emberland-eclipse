(function(){
 'use strict';

 const F=EmberForge,runes='#d6a47e',stone='#383643',steel='#57596d';
 const models=new Map(),bursts=[];
 const detail=()=>EmberPresentation?.quality.effects??1;
 function mesh(site,z){
  let result=models.get(site.id);
  if(result?.z===z)return result.mesh;
  const start=verts.length,{x,y}=site;
  const at=(a,b,c)=>[x+a,y+b,z+c];
  box(at(0,0,.13),[1.35,1.02,.26],stone);
  box(at(0,0,.31),[1.05,.75,.20],'#535064');
  box(at(0,0,.44),[.88,.62,.09],'#84738b');
  box(at(0,0,.58),[.53,.38,.23],'#272837');
  box(at(0,0,.78),[.81,.46,.19],steel);
  box(at(0,0,.88),[.86,.48,.045],'#9b98a9');
  tip(at(.38,0,.81),at(.88,0,.85),.22,steel);
  tip(at(-.38,0,.79),at(-.69,0,.77),.18,'#747186');
  for(const sign of [-1,1]){
   const y=sign*.405;
   for(const x of [-.28,0,.28]){
    segment(at(x-.048,y,.27),at(x,y,.34),.017,.018,runes);
    segment(at(x,y,.34),at(x+.048,y,.27),.017,.018,runes);
   }
   box(at(sign*.62,-.43,.16),[.22,.22,.31],'#22232d');
   box(at(sign*.62,-.43,.32),[.20,.19,.045],'#754e43');
  }
  const vertices=verts.slice(start);verts.length=start;
  models.set(site.id,{z,mesh:vertices});
  return vertices;
 }
 function siteModel(site,light=true){
  const {x,y}=site,z=heightAt(x,y);
  for(const value of mesh(site,z))verts.push(value);
  if(!light)return;
  const pulse=.23+.10*Math.sin(t*3.3+x);
  gfLight([x,y-.42,z+.48],.33,'#ee9e68',pulse);
  if(detail()>.65)gfRisingMotes(x,y-.4,z+.38,'#eab37f',x+y,3,.45,.62,.54);
 }
 const oldDraw=drawEncounters;
 drawEncounters=function(){
  oldDraw();if(!['match','spectate','victory'].includes(phaseBR))return;
  for(const site of F.sites)if(inRenderView(site.x,site.y,1.4,1.1))siteModel(site);
  for(let i=bursts.length-1;i>=0;i--){
   const b=bursts[i],age=t-b.at;
   if(age>1.15||age<0){bursts.splice(i,1);continue;}
   const fade=1-age/1.15,z=heightAt(b.x,b.y),col=F.colors[b.rank];
   ring(b.x,b.y,.55+age*1.78,col,.08*fade+.03,.065);
   for(let j=0;j<(detail()>.65?7:3);j++){
    const a=j*2.399+age*.41,r=.14+age*(.44+j*.062);
    const x=b.x+Math.cos(a)*r,y=b.y+Math.sin(a)*r;
    gfLight([x,y,z+.8+Math.sin(age*2.65)*(.53+j*.14)],.12+.13*fade,col,.66*fade);
   }
  }
 };
 function finish(e){
  if(!inRenderView(e.x,e.y,2,2))return;
  if(bursts.length>=5)bursts.shift();
  bursts.push({x:e.x,y:e.y,rank:e.rank,at:t});
  if(distBR(e,arenaViewer())<13){
   noiseS(.16,.105,3900,900,'bandpass');
   chordS([247,370,494,740],.053);
  }
 }
 function blade(actor,w,a,R,L,d,fw,up,side,axeEdge,leftDir){
  const item=actor===hero?equipped:actor.weapon;
  if(!item)return;
  const family=w.family;
  const length=family==='light'?.95:family==='staff'?1.09:family==='mace'?.72:w.heavy?1.29:w.short?.55:.94;
  let end=add(R,d,length),origin=add(R,d,length*.15);
  if(family==='bow'){
   end=add(add(L,up,.54),fw,-.17);origin=add(add(L,up,.08),fw,.02);
   if(F.effective(item)>0)enchant(item,L,add(add(L,up,-.54),fw,-.17),null,'',true);
  }else if(family==='axe'){
   const edge=axeEdge||norm(sub(side,mul(d,dot(side,d))));
   end=add(add(R,d,.83),edge,.28);origin=add(add(R,d,.55),edge,.15);
  }else if(family==='scythe'){
   const lateral=norm(sub(fw,mul(d,dot(fw,d))));
   const edge=len(lateral)>.1?lateral:norm(sub(side,mul(d,dot(side,d))));
   end=add(add(R,d,.61),edge,1.12);origin=add(add(R,d,.90),edge,.37);
  }
  const active=a&&a.kind!=='dive'&&a.time>a.release*.6&&a.time<a.dur*.88;
  const label=actor===hero?'forgeHero':'forge-'+actor.id;
  enchant(item,origin,end,active?a:null,label);
  if(w.dual&&F.effective(item)>0){
   const other=leftDir||norm(add(mul(d,-.4),fw,.8));
   enchant(item,add(L,other,.13),add(L,other,.56),null,label+'L',true);
  }
 }
 function enchant(item,origin,tip,a=null,key='',secondary=false){
  if(!item)return;
  const lv=F.effective(item),col=F.colors[F.tier(item.rank)],high=detail()>.65;
  const pulse=.64+.36*Math.sin(t*(lv>=4?6.1:3.5)+origin[0]*1.7);
  gfLight(tip,.085+lv*.031,col,.15+lv*.055*pulse);
  if(lv===0){
   if(item.rank>0){const tipMark=mix(origin,tip,.90);segment(tipMark,mix(origin,tip,.98),.014,.015,col);}
   return;
  }
  gfLight(mix(origin,tip,.68),.10+lv*.043,col,.13+lv*.044);
  if(lv>=2&&!secondary)gfRisingMotes(...tip,col,origin[0]+origin[1],high?lv:1,.12+lv*.025,.36+lv*.086,.56);
  if(lv>=3){
   const along=norm(sub(tip,origin)),side=norm(cross(along,Math.abs(along[2])>.9?X:Z));
   for(const ratio of (high&&!secondary?[.42,.58,.74]:[.65])){
    const p=mix(origin,tip,ratio),left=add(p,side,-.043),right=add(p,side,.043),crest=add(p,along,.052);
    segment(left,crest,.018,.019,col);segment(crest,right,.018,.019,col);
   }
   if(a&&!secondary)gfSample(key,a,mix(origin,tip,.68),tip,col);
  }
  if(lv>=4&&!secondary)gfLight(tip,.25+lv*.012,col,.19+.14*pulse);
  if(lv===5&&!secondary){
   const axis=norm(sub(tip,origin)),side=norm(cross(axis,Math.abs(axis[2])>.9?X:Z)),across=cross(side,axis);
   for(let i=0;i<(high?3:2);i++){
    const angle=i*TAU/(high?3:2)+t*4;
    const p=add(add(tip,side,Math.cos(angle)*.17),across,Math.sin(angle)*.17);
    const a0=add(p,axis,-.063),a1=add(p,axis,.063);
    tipFacet(a0,a1,col);
   }
  }
 }
 function tipFacet(a,b,col){
  const side=norm(cross(sub(b,a),Math.abs(norm(sub(b,a))[2])>.9?X:Z));
  const center=mix(a,b,.5),l=add(center,side,.033),r=add(center,side,-.033);
  tri(a,l,b,col);tri(a,b,r,col);tri(a,b,l,col);tri(a,r,b,col);
 }
 window.EmberForgeArt=Object.freeze({blade,enchant,siteModel,finish});
 if(window!==parent&&new URLSearchParams(location.search).has('forge-stage')){
  try{if(parent.location.pathname.endsWith('/forge-lab.html')){
   const script=document.createElement('script');script.src='forge-lab-stage.js?v=0.8.4-equipment';document.body.append(script);
  }}catch{}
 }
})();

