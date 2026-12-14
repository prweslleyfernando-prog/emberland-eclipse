(function internationalization(){
 'use strict';

 const key='emberland-language-v1';
 const languages={en:'en',pt:'pt-BR',es:'es'};
 let locale='en';
 try{
  const saved=localStorage.getItem(key);
  if(Object.hasOwn(languages,saved))locale=saved;
 }catch{}
 document.documentElement.lang=languages[locale];
 const normalize=value=>value.trim().replace(/\s+/gu,' ').normalize('NFC');
 const exact=new Map(),patterns=[];
 const escape=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 for(const record of globalThis.EmberMessages.split('\n')){
  if(!record||record.startsWith('#'))continue;
  const [pt,en,es]=record.split('|');
  const messages={pt,en,es};
  const source=normalize(pt);
  const variables=Array.from(source.matchAll(/\{(\d+)\}/g),match=>Number(match[1]));
  if(variables.length){
   const matcher=new RegExp('^'+source.split(/\{\d+\}/).map(escape).join('(.+?)')+'$','iu');
   patterns.push({matcher,variables,messages});
  }else exact.set(source.toLowerCase(),messages);
 }

 const numbered=()=>new Intl.NumberFormat(languages[locale],{maximumFractionDigits:2});
 let numberFormat=numbered();
 const cache=new Map();
 function t(value){
  if(locale==='pt'||typeof value!=='string'||!/\p{L}/u.test(value))return value;
  if(cache.has(value))return cache.get(value);
  const translated=translate(value);
  if(cache.size>=1500)cache.clear();
  cache.set(value,translated);
  return translated;
 }
 function translate(value){
  const source=normalize(value),text=exact.get(source.toLowerCase())?.[locale];
  const upper=source===source.toUpperCase()&&/[\p{Lu}]/u.test(source);
  if(text)return upper?text.toLocaleUpperCase(languages[locale]):text;
  for(const entry of patterns){
   const match=entry.matcher.exec(source);
   if(!match)continue;
   const args=new Map(entry.variables.map((id,index)=>[id,match[index+1]]));
   return entry.messages[locale].replace(/\{(\d+)\}/g,(_,id)=>t(args.get(Number(id))));
  }
  if(value.includes('\n'))return value.split('\n').map(part=>t(part)).join('\n');
  if(source.includes(' | '))return source.split(' | ').map(part=>t(part)).join(' | ');
  if(source.includes(' · '))return source.split(' · ').map(part=>t(part)).join(' · ');
  return value;
 }
 const sourceText=new WeakMap(),sourceAttributes=new WeakMap();
 const attrs=['title','aria-label','placeholder','alt'];
 const opaque='script,style,canvas,svg,#labels,[data-i18n-ignore]';
 function write(node,src,current,set){
  if(current!==src?.output)src={original:current};
  const translated=t(src.original);
  const space=src.original.match(/^(\s*)([\s\S]*?)(\s*)$/);
  const output=translated===src.original||!space?translated:space[1]+translated+space[3];
  if(current!==output)set(node,output);
  src.output=output;
  return src;
 }
 function apply(node,onlyAttr){
  if(node.nodeType===Node.TEXT_NODE){
   if(node.parentElement?.closest(opaque)||!node.data.trim())return;
   sourceText.set(node,write(node,sourceText.get(node),node.data,(target,value)=>{target.data=value;}));
   return;
  }
  if(node.nodeType!==Node.ELEMENT_NODE||node.closest(opaque))return;
  let saved=sourceAttributes.get(node);
  for(const attr of onlyAttr?[onlyAttr]:attrs){
   const value=node.getAttribute(attr);
   if(value===null||!value.trim())continue;
   if(!saved){saved=new Map();sourceAttributes.set(node,saved);}
   saved.set(attr,write(node,saved.get(attr),value,(target,output)=>target.setAttribute(attr,output)));
  }
  if(!onlyAttr)for(const child of node.childNodes)apply(child);
 }
 function switchTo(value,{persist=true}={}){
  if(!Object.hasOwn(languages,value)||value===locale)return;
  locale=value;
  numberFormat=numbered();cache.clear();
  document.documentElement.lang=languages[locale];
  if(persist)try{localStorage.setItem(key,locale);}catch{}
  apply(document.body);
  window.dispatchEvent(new Event('emberland-language'));
 }
 function initialize(){
  apply(document.body);
  const observer=new MutationObserver(edits=>{
   for(const edit of edits){
    if(edit.type==='childList')for(const node of edit.addedNodes)apply(node);
    else apply(edit.target,edit.attributeName);
   }
  });
  observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});
 }
 document.addEventListener('DOMContentLoaded',initialize,{once:true});
 globalThis.EmberI18n={t,switchTo,apply,number:value=>numberFormat.format(value),get language(){return locale;}};
})();
