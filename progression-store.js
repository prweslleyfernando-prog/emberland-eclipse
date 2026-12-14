'use strict';

const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const R=require('./progression-rules');

const migrations=['progression-schema.sql','social-schema.sql','social-blocks-schema.sql'];
const socialStore=require('./social-store');
const empty=()=>({...Object.fromEntries(R.counters.map(key=>[key,0])),best:null,weapons:{}});
function merge(target,row){
 for(const key of R.counters)target[key]+=row[key]||0;
 if(row.best!=null)target.best=target.best===null?row.best:Math.min(target.best,row.best);
 const weapons=typeof row.weapons==='string'?JSON.parse(row.weapons):row.weapons;
 for(const [id,count] of Object.entries(weapons||{})){
  const entry=target.weapons[id]??={uses:0,hits:0};
  entry.uses+=count.uses;entry.hits+=count.hits;
 }
 return target;
}

function createStore({file,development,choices,cleanAppearance,competitive=false}){
 if(file!==':memory:')fs.mkdirSync(path.dirname(path.resolve(file)),{recursive:true,mode:0o700});
 const db=new DatabaseSync(file);
 db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=2000; PRAGMA journal_mode=WAL;');
 const transaction=fn=>{
  db.exec('BEGIN IMMEDIATE');
  try{const result=fn();db.exec('COMMIT');return result;}
  catch(error){db.exec('ROLLBACK');throw error;}
 };
 transaction(()=>{
  const {user_version:version}=db.prepare('PRAGMA user_version').get();
  if(version>migrations.length)throw Error('Unsupported progression database version');
  migrations.slice(version).forEach((file,i)=>{
   db.exec(fs.readFileSync(path.join(__dirname,file),'utf8'));
   db.exec('PRAGMA user_version='+String(version+i+1));
  });
 });
 const prepared=new Map();
 function query(sql){
  if(!prepared.has(sql))prepared.set(sql,db.prepare(sql));
  return prepared.get(sql);
 }
 function createAccount(username,email,hash){
  return transaction(()=>{
   const id=randomUUID();
   if(!query('INSERT INTO accounts VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING').run(id,username,email,hash,Date.now()).changes)return null;
   query('INSERT INTO profiles VALUES (?,?,NULL,NULL)').run(id,username);
   query('INSERT INTO experience (account_id) VALUES (?)').run(id);
   query('INSERT INTO cosmetic_equipment VALUES (?,?)').run(id,JSON.stringify(R.appearance));
   for(const slot of Object.keys(choices))grant(id,slot,R.appearance[slot],'starter');
   if(choices.back.includes('none'))grant(id,'back','none','starter');
   return id;
  });
 }
 function credentials(login){
  return query('SELECT id,password_hash FROM accounts WHERE username=? OR email=?').get(login,login);
 }
 function saveSession(digest,id,expires){
  query('DELETE FROM sessions WHERE expires_at<=?').run(Date.now());
  query('INSERT INTO sessions VALUES (?,?,?)').run(digest,id,expires);
  query('DELETE FROM sessions WHERE account_id=? AND digest NOT IN (SELECT digest FROM sessions WHERE account_id=? ORDER BY expires_at DESC,rowid DESC LIMIT 8)').run(id,id);
 }
 function session(digest){return query('SELECT account_id FROM sessions WHERE digest=? AND expires_at>?').get(digest,Date.now())?.account_id;}
 function deleteSession(digest){query('DELETE FROM sessions WHERE digest=?').run(digest);}
 function grant(id,slot,item,source){
  query('INSERT INTO cosmetic_entitlements VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING').run(id,slot,item,source,Date.now());
 }
 function wardrobe(id){
  const owned=query('SELECT slot,item,source FROM cosmetic_entitlements WHERE account_id=? ORDER BY slot,item').all(id);
  const allowed=Object.fromEntries(Object.entries(choices).map(([slot,items])=>[slot,development?items:items.filter(item=>owned.some(r=>r.slot===slot&&r.item===item))]));
  const saved=JSON.parse(query('SELECT appearance FROM cosmetic_equipment WHERE account_id=?').get(id).appearance);
  const appearance=normalizeEquipment(saved,allowed);
  return {owned,allowed,appearance,development};
 }
 function normalizeEquipment(raw,allowed){
  const safe=cleanAppearance(raw),appearance={...R.appearance};
  for(const slot of Object.keys(choices))if(allowed[slot].includes(safe[slot]))appearance[slot]=safe[slot];
  for(const key of ['body','skinTone','cloth','hair'])appearance[key]=safe[key];
  if(appearance.skin!==safe.skin)appearance.body=raw.body==='f'?'f':'m';
  return appearance;
 }
 function equip(id,request){
  const closet=wardrobe(id),appearance=normalizeEquipment({...closet.appearance,...request},closet.allowed);
  for(const key of Object.keys(R.appearance))if(Object.hasOwn(request,key)&&request[key]!==appearance[key]&&key!=='body')return null;
  query('UPDATE cosmetic_equipment SET appearance=? WHERE account_id=?').run(JSON.stringify(appearance),id);
  return appearance;
 }
 function records(id){
  return query('SELECT * FROM statistics WHERE account_id=? ORDER BY mode,category').all(id);
 }
 function unlocks(id){
  const rows=query('SELECT achievement,progress,unlocked_at FROM achievements WHERE account_id=?').all(id);
  return R.achievements.map(item=>{
   const row=rows.find(r=>r.achievement===item.id);
   return {id:item.id,progress:row?.progress||0,unlockedAt:row?.unlocked_at??null};
  });
 }
 function editProfile(id,{name,title,emblem}){
  const earned=unlocks(id).filter(row=>row.unlockedAt!==null);
  const valid=(kind,value)=>value===null||R.achievements.some(a=>a.id===value&&a.reward===kind&&earned.some(e=>e.id===value));
  if(!valid('title',title)||!valid('emblem',emblem))return false;
  query('UPDATE profiles SET display_name=?,title=?,emblem=? WHERE account_id=?').run(name,title,emblem,id);
  return true;
 }
 function appearanceFor(id){
  const row=query('SELECT display_name FROM profiles WHERE account_id=?').get(id);
  return row?{name:row.display_name,...wardrobe(id).appearance}:null;
 }
 function publicProfile(id){
  const row=query('SELECT p.display_name AS name,p.title,p.emblem,e.xp FROM profiles p JOIN experience e ON e.account_id=p.account_id WHERE p.account_id=?').get(id);
  return row?{id,name:row.name,title:row.title,emblem:row.emblem,level:R.level(row.xp).level}:null;
 }
 function leaderboard(mode,id){
  const sql=`WITH places AS (
   SELECT c.account_id AS accountId,p.display_name AS name,c.rating,c.played,
    RANK() OVER(ORDER BY c.rating DESC) AS place
   FROM competitive c JOIN profiles p ON p.account_id=c.account_id
   WHERE c.mode=? AND c.season=?
  )`;
  const safe=row=>row&&({name:row.name,rating:row.rating,played:row.played,place:row.place,division:R.division(row.rating),own:row.accountId===id});
  const leaders=query(sql+' SELECT * FROM places ORDER BY place,accountId LIMIT ?').all(mode,R.season,R.options.boardLimit).map(safe);
  const self=id?safe(query(sql+' SELECT * FROM places WHERE accountId=?').get(mode,R.season,id)):null;
  return {season:R.season,enabled:competitive,mode,leaders,self:self||null};
 }
 function profile(id){
  const own=query(`SELECT a.username,p.display_name AS name,p.title,p.emblem,e.xp
   FROM accounts a JOIN profiles p ON p.account_id=a.id JOIN experience e ON e.account_id=a.id WHERE a.id=?`).get(id);
  if(!own)return null;
  const history=query(`SELECT m.mode,m.kind,m.played_with_bots AS bots,m.competitive,m.completed_at AS completedAt,
   r.rank,r.field,r.won,r.kills,r.deaths,r.survival,r.damage,r.healing,r.revives,r.guardians,r.events,r.weapons,r.xp,r.rating_delta AS ratingDelta
   FROM match_results r JOIN matches m ON m.id=r.match_id WHERE r.account_id=?
   ORDER BY m.completed_at DESC,m.id DESC LIMIT 30`).all(id).map(row=>({...row,weapons:JSON.parse(row.weapons)}));
  const stats=records(id).map(row=>({mode:row.mode,category:row.category,...merge(empty(),row)}));
  const ratings=query('SELECT mode,rating,played FROM competitive WHERE account_id=? AND season=?').all(id,R.season)
   .map(row=>({...row,division:R.division(row.rating)}));
  return {...own,...R.level(own.xp),...wardrobe(id),achievements:unlocks(id),stats,history,ratings};
 }
 function updateStats(id,mode,category,row){
  const previous=query('SELECT * FROM statistics WHERE account_id=? AND mode=? AND category=?').get(id,mode,category);
  const next=merge(previous?merge(empty(),previous):empty(),{...row,played:1,wins:row.won?1:0,best:row.rank});
  query(`INSERT OR REPLACE INTO statistics VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
   .run(id,mode,category,...R.counters.map(key=>next[key]),next.best,JSON.stringify(next.weapons));
 }
 function updateAchievements(id,now){
  const stats=records(id),newly=[];
  for(const a of R.achievements){
   const combined=stats.filter(row=>!a.mode||row.mode===a.mode).reduce(merge,empty());
   const count=a.key==='mastery'?Object.values(combined.weapons).filter(w=>w.hits>0).length:combined[a.key];
   const progress=Math.min(a.goal,Math.floor(count||0));
   if(!progress)continue;
   const previous=query('SELECT unlocked_at FROM achievements WHERE account_id=? AND achievement=?').get(id,a.id);
   const unlocked=previous?.unlocked_at??(progress>=a.goal?now:null);
   query('INSERT OR REPLACE INTO achievements VALUES (?,?,?,?)').run(id,a.id,progress,unlocked);
   if(unlocked!==null&&previous?.unlocked_at==null)newly.push(a.id);
  }
  return newly;
 }
 function recordMatch(round){
  const receipts=new Map();
  const eligible=competitive&&round.eligible;
  const category=eligible?'competitive':round.bots?'bots':round.kind==='custom'?'custom':'public';
  return transaction(()=>{
   if(!query('INSERT INTO matches VALUES (?,?,?,?,?,?) ON CONFLICT DO NOTHING')
    .run(round.id,round.mode,round.kind,+round.bots,+eligible,round.at).changes)return receipts;
   for(const id of new Set(round.attendees||round.results.map(row=>row.accountId))){
    query('INSERT INTO match_attendees VALUES (?,?)').run(round.id,id);
   }
   const ratings=new Map(eligible?round.results.map(row=>[
    row.accountId,query('SELECT rating FROM competitive WHERE season=? AND mode=? AND account_id=?').get(R.season,round.mode,row.accountId)?.rating??R.startingRating
   ]):[]);
   for(const row of round.results){
    const xp=R.xpFor(row),ours=ratings.get(row.accountId);
    let ratingDelta=null;
    if(eligible){
     const rivals=round.results.filter(other=>row.team!==other.team);
     const expected=rivals.reduce((sum,r)=>sum+1/(1+10**((ratings.get(r.accountId)-ours)/400)),0)/rivals.length;
     ratingDelta=Math.max(-ours,R.ratingDelta(row,expected));
     query(`INSERT INTO competitive VALUES (?,?,?,?,1)
      ON CONFLICT(season,mode,account_id) DO UPDATE SET rating=excluded.rating,played=played+1`)
      .run(R.season,round.mode,row.accountId,ours+ratingDelta);
    }
    query('INSERT INTO match_results VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
     .run(round.id,row.accountId,row.rank,row.field,+row.won,row.deaths,row.kills,row.survival,row.damage,
      row.healing,row.revives,row.guardians,row.events,JSON.stringify(row.weapons),xp,ratingDelta);
    query('UPDATE experience SET xp=xp+? WHERE account_id=?').run(xp,row.accountId);
    updateStats(row.accountId,round.mode,category,row);
    receipts.set(row.accountId,{xp,ratingDelta,unlocked:updateAchievements(row.accountId,round.at)});
   }
   return receipts;
  });
 }
 return {createAccount,credentials,saveSession,session,deleteSession,profile,wardrobe,equip,editProfile,appearanceFor,publicProfile,leaderboard,recordMatch,social:socialStore(query),close:()=>db.close()};
}

module.exports={createStore};

