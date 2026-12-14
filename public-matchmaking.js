'use strict';

const S=require('./online-shared');

function createPublicQueue({launch,waitTicks=S.WAIT_TICKS}){
 const waiting=new Set(),accounts=new Set();
 function enqueue(entry){
  if(!entry.members.length||entry.members.length>entry.mode||waiting.has(entry)||
     entry.members.some(m=>m.account&&accounts.has(m.account)))return false;
  waiting.add(entry);
  for(const m of entry.members)if(m.account)accounts.add(m.account);
  return true;
 }
 function remove(entry){
  if(!waiting.delete(entry))return false;
  for(const m of entry.members)if(m.account)accounts.delete(m.account);
  return true;
 }
 function take(mode,firstTeam){
  const bins=Array.from({length:S.ROOM_SIZE/mode-firstTeam+1},()=>[]);
  for(const entry of waiting){
   if(entry.mode!==mode)continue;
   const bin=bins.find(team=>team.length+entry.members.length<=mode);
   if(!bin)continue;
   bin.push(...entry.members);remove(entry);
  }
  return bins.flatMap((members,index)=>members.map(member=>({...member,team:firstTeam+index})));
 }
 function step(tick){
  for(const mode of [1,2,3]){
   const options=[...waiting].filter(entry=>entry.mode===mode);
   if(!options.length)continue;
   // Reserve room for larger groups before assigning the remaining seats to solo entrants.
   const candidates=options.slice().sort((a,b)=>b.members.length-a.members.length||a.at-b.at);
   const teams=Array.from({length:S.ROOM_SIZE/mode},()=>[]);
   const selected=[];
   // The longest-waiting group always gets a place in its own batch.
   const first=options[0];
   for(const entry of [first,...candidates.filter(x=>x!==first)]){
    const bin=teams.find(team=>team.length+entry.members.length<=mode);
    if(!bin)continue;
    bin.push(...entry.members);selected.push(entry);
   }
   if(tick-first.at<waitTicks&&teams.some(team=>team.length<mode))continue;
   for(const entry of selected)remove(entry);
   const members=teams.flatMap((team,index)=>team.map(member=>({...member,team:mode>1?index+1:null})));
   launch(mode,members,tick);
  }
 }
 return {enqueue,remove,take,step,hasAccount:id=>accounts.has(id)};
}

module.exports={createPublicQueue};

